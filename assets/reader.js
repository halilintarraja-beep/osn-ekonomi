/* ===== Ruang baca: PDF.js + bookmark ===== */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PDFJS = 'assets/pdfjs/pdf.min.js';
  const WORKER = 'assets/pdfjs/pdf.worker.min.js';

  const BOOKS = {
    mankiw: { title: 'Principles of Economics', short: 'Mankiw', author: 'N. Gregory Mankiw', ed: 'Cengage 2021 · 855 hal.', color: '#3b5bfd', map: BOOK_MAP.mankiw, drive: DRIVE.mankiw, printOff: 37 },
    pindyck: { title: 'Microeconomics', short: 'Pindyck', author: 'Pindyck & Rubinfeld', ed: 'Edisi 9', color: '#f2603a', map: BOOK_MAP.pindyck, drive: DRIVE.pindyck, printOff: 2 },
    lain: { title: 'Buku lain', short: 'PDF lain', author: 'PDF apa saja dari perangkatmu', ed: 'Mis. soal OSN, modul, CORE', color: '#0ea875', map: [], printOff: 0 },
  };
  const COLORS = [['#ffbf2e', 'Kuning'], ['#3b5bfd', 'Biru'], ['#f2603a', 'Koral'], ['#0ea875', 'Hijau'], ['#7c5cff', 'Ungu']];

  /* ---------- state per perangkat ---------- */
  const KEY = 'osnlab.reader.v1';
  const blank = () => ({ cur: 'mankiw', last: {}, bm: [], offset: {}, zoom: 1, night: false, core: {}, tab: 'rak', names: {} });
  let R = blank();
  try { const raw = localStorage.getItem(KEY); if (raw) R = Object.assign(blank(), JSON.parse(raw)); } catch (e) { /* tidak tersedia */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(R)); } catch (e) { /* abaikan */ } };

  /* ---------- IndexedDB untuk file PDF ---------- */
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      try {
        const req = indexedDB.open('osnlab-books', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('files');
        req.onsuccess = () => res(req.result);
        req.onerror = () => rej(req.error);
      } catch (e) { rej(e); }
    });
    return dbp;
  }
  async function idb(mode, fn) {
    const d = await db();
    return new Promise((res, rej) => { const tx = d.transaction('files', mode); const st = tx.objectStore('files'); const r = fn(st); tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); });
  }
  const getFile = (id) => idb('readonly', (st) => st.get(id)).catch(() => null);
  const putFile = (id, blob) => idb('readwrite', (st) => st.put(blob, id));
  const delFile = (id) => idb('readwrite', (st) => st.delete(id));
  let have = {}; // id -> true bila file tersimpan
  async function refreshHave() {
    for (const id of Object.keys(BOOKS)) { try { const f = await idb('readonly', (st) => st.count(id)); have[id] = f > 0; } catch (e) { have[id] = false; } }
  }

  /* ---------- PDF.js ---------- */
  let libP = null;
  function loadLib() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (libP) return libP;
    libP = new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = PDFJS; s.async = true;
      s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = WORKER; res(window.pdfjsLib); };
      s.onerror = () => { libP = null; rej(new Error('Gagal memuat pembaca PDF. Periksa koneksi internet.')); };
      document.head.appendChild(s);
    });
    return libP;
  }

  let doc = null, docId = null, page = 1, task = null, fitW = 1, opening = null;
  const stage = () => $('#r-stage');
  const off = (id = R.cur) => R.offset[id] || 0;

  function chapterAt(id, p) {
    const map = BOOKS[id].map; let cur = null;
    for (const c of map) { if (c[2] + off(id) <= p) cur = c; else break; }
    return cur;
  }

  /* ---------- tampilan ---------- */
  function setTitle() {
    const b = BOOKS[R.cur];
    $('#r-title').innerHTML = `<b>${esc(b.short === 'PDF lain' && R.names.lain ? R.names.lain : b.title)}</b><span>${esc(b.author)}${doc ? ' · ' + doc.numPages + ' halaman' : ''}</span>`;
  }
  function paintBar() {
    const has = !!doc && docId === R.cur;
    $('#r-page').value = has ? page : '';
    $('#r-page').disabled = !has;
    $('#r-total').textContent = has ? '/ ' + doc.numPages : '/ –';
    $('#r-prev').disabled = !has || page <= 1;
    $('#r-next').disabled = !has || page >= doc.numPages;
    ['r-zout', 'r-zin', 'r-fit', 'r-night', 'r-bm'].forEach((i) => ($('#' + i).disabled = !has));
    $('#r-zoom').textContent = Math.round(R.zoom * 100) + '%';
    $('#r-night').setAttribute('aria-pressed', R.night);
    stage().classList.toggle('night', R.night);
    const bm = R.bm.find((x) => x.book === R.cur && x.page === page);
    $('#r-bm').setAttribute('aria-pressed', !!(has && bm));
    $('#r-bm span').textContent = bm ? 'Ditandai' : 'Bookmark';
    const ch = has ? chapterAt(R.cur, page) : null;
    const b = BOOKS[R.cur];
    $('#r-chapter').innerHTML = has ? `${ch ? `<span>Bab ${ch[0]}</span><b>${esc(ch[1])}</b>` : '<span>Halaman depan</span>'}${b.printOff ? `<span>· hal. cetak ${Math.max(1, page - b.printOff - off())}</span>` : ''}<span class="progress" title="Posisi di buku"><i style="width:${(page / doc.numPages * 100).toFixed(1)}%"></i></span>` : '';
    $('#r-bm-count').textContent = R.bm.length || '';
    setTitle();
  }

  function dropZone() {
    const b = BOOKS[R.cur];
    stage().innerHTML = `<div class="drop" id="r-drop">
      <span class="big-ic"><svg><use href="#i-book"/></svg></span>
      <h2>Buka ${esc(b.short === 'PDF lain' ? 'PDF apa saja' : 'PDF ' + b.short)}</h2>
      <p>${R.cur === 'lain' ? 'Pilih PDF dari perangkatmu, misalnya soal OSN atau modul pelatihan.' : `Pilih file <i>${esc(b.title)}</i> (${esc(b.ed)}) dari perangkatmu, atau seret ke sini. Cukup sekali: file disimpan di browser ini untuk kunjungan berikutnya.`}</p>
      <div class="row"><label class="btn primary big"><svg><use href="#i-upload"/></svg>Pilih PDF<input type="file" accept="application/pdf,.pdf" id="r-file" hidden></label>${b.drive ? `<a class="btn big" href="${b.drive}" target="_blank" rel="noopener"><svg><use href="#i-ext"/></svg>Unduh dari Drive-mu</a>` : ''}</div>
      <p class="fine">File tidak diunggah ke mana pun. PDF hanya dibaca dan disimpan di perangkat ini.</p>
    </div>`;
    const inp = $('#r-file');
    inp.addEventListener('change', () => { if (inp.files[0]) takeFile(inp.files[0]); });
  }
  async function takeFile(file) {
    const id = R.cur;
    R.names[id] = file.name.replace(/\.pdf$/i, ''); save();
    try { await putFile(id, file); have[id] = true; } catch (e) { toast('Browser tidak mengizinkan penyimpanan; file dibuka sekali saja.'); }
    await openDoc(id, file);
  }

  function loading(msg) { stage().innerHTML = `<div class="loading"><span class="spinner"></span>${esc(msg)}</div>`; }

  async function openDoc(id, blob) {
    const my = Symbol(); opening = my;
    loading('Membuka buku…');
    try {
      const lib = await loadLib();
      const data = blob ? await blob.arrayBuffer() : null;
      if (!data) { if (opening === my) { doc = null; docId = null; dropZone(); paintBar(); } return; }
      const d = await lib.getDocument({ data }).promise;
      if (opening !== my) return;
      if (doc && doc !== d) doc.destroy();
      doc = d; docId = id;
      page = Math.min(Math.max(1, want[id] || R.last[id] || firstPage(id)), doc.numPages); want[id] = null;
      stage().innerHTML = '<canvas id="r-canvas" aria-label="Halaman buku"></canvas>';
      await computeFit();
      render();
      renderPanel();
    } catch (e) {
      if (opening !== my) return;
      stage().innerHTML = `<div class="drop"><h2>Tidak bisa membuka PDF</h2><p>${esc(e.message || e)}</p><div class="row"><button class="btn" id="r-retry">Pilih file lain</button></div></div>`;
      $('#r-retry').addEventListener('click', async () => { await delFile(id).catch(() => {}); have[id] = false; dropZone(); });
    }
  }
  const firstPage = (id) => (BOOKS[id].map[0] ? BOOKS[id].map[0][2] + off(id) : 1);
  const want = {};

  async function computeFit() {
    if (!doc) return;
    const p = await doc.getPage(page);
    const vp = p.getViewport({ scale: 1 });
    const avail = Math.max(260, stage().clientWidth - (innerWidth < 960 ? 18 : 38));
    fitW = Math.min(avail / vp.width, 2.2);
  }
  async function render() {
    if (!doc) return;
    const n = page;
    paintBar();
    R.last[R.cur] = n; save();
    try {
      const p = await doc.getPage(n);
      if (n !== page) return;
      const scale = fitW * R.zoom, dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const vp = p.getViewport({ scale });
      const cv = $('#r-canvas'); if (!cv) return;
      if (task) { try { task.cancel(); } catch (e) { /* abaikan */ } }
      const buf = document.createElement('canvas');
      buf.width = Math.floor(vp.width * dpr); buf.height = Math.floor(vp.height * dpr);
      const ctx = buf.getContext('2d');
      task = p.render({ canvasContext: ctx, viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null });
      await task.promise;
      if (n !== page) return;
      cv.width = buf.width; cv.height = buf.height;
      cv.style.width = Math.floor(vp.width) + 'px'; cv.style.height = Math.floor(vp.height) + 'px';
      cv.getContext('2d').drawImage(buf, 0, 0);
    } catch (e) { if (e && e.name !== 'RenderingCancelledException') console.warn(e); }
  }
  function goPage(n) {
    if (!doc) return;
    n = Math.min(Math.max(1, Math.round(n)), doc.numPages);
    if (n === page) return paintBar();
    page = n; render(); highlightToc();
    stage().scrollTo({ top: 0 });
    const bar = $('.r-bar'); if (bar && bar.getBoundingClientRect().top < 0) bar.scrollIntoView({ block: 'start' });
  }

  /* ---------- panel kiri ---------- */
  function renderPanel() {
    $$('#r-tabs button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === R.tab));
    const body = $('#r-panel-b');
    if (R.tab === 'rak') body.innerHTML = shelfHTML();
    else if (R.tab === 'isi') body.innerHTML = tocHTML();
    else body.innerHTML = bmHTML();
    wirePanel();
    $('#r-bm-count').textContent = R.bm.length || '';
  }
  function shelfHTML() {
    const books = Object.entries(BOOKS).map(([id, b]) => `<button class="shelf-book${id === R.cur ? ' on' : ''}" data-book="${id}" style="--bc:${b.color}">
        <span class="cover" aria-hidden="true"><span>${esc(b.short)}</span><small>${id === 'lain' ? 'PDF' : 'Econ'}</small></span>
        <span class="sb-info"><b>${esc(id === 'lain' && R.names.lain ? R.names.lain : b.title)}</b><span>${esc(b.author)}</span><span class="sb-state${have[id] ? '' : ' off'}">${have[id] ? `✓ tersimpan · terakhir hal. ${R.last[id] || '–'}` : 'belum dibuka di perangkat ini'}</span></span>
      </button>`).join('');
    const done = Object.values(R.core).filter(Boolean).length;
    const core = `<div class="card slim" style="--bc:var(--mint);display:grid;gap:8px;box-shadow:none;background:var(--surface-2)">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="font-size:.92rem">CORE · The Economy</b><span class="chip" style="cursor:default;padding:3px 9px;font-size:.74rem"><span class="dot" style="--c:var(--mint)"></span>${done}/${CORE_UNITS.length} unit</span></div>
        <p class="panel-note" style="padding:0">Buku daring gratis. Centang unit yang sudah kamu baca.</p>
        <a class="btn" href="${CORE_URL}" target="_blank" rel="noopener" style="justify-self:start"><svg><use href="#i-ext"/></svg>Buka CORE</a>
        <div class="core-list">${CORE_UNITS.map(([n, t]) => `<label class="core-item"><input type="checkbox" data-core="${n}"${R.core[n] ? ' checked' : ''}><a href="${CORE_URL}" target="_blank" rel="noopener">${esc(t)}</a><span class="n">U${n}</span></label>`).join('')}</div>
      </div>`;
    const tools = have[R.cur] ? `<button class="btn danger" id="r-forget" style="justify-self:start"><svg><use href="#i-trash"/></svg>Lupakan file ${esc(BOOKS[R.cur].short)}</button>` : '';
    return books + tools + `<p class="panel-note">PDF disimpan hanya di browser ini (IndexedDB). Bookmark &amp; posisi terakhir juga tersimpan di sini.</p>` + core;
  }
  function tocHTML() {
    const b = BOOKS[R.cur];
    if (!b.map.length) return `<div class="empty"><svg><use href="#i-list"/></svg>Buku ini tidak punya peta bab. Gunakan kolom halaman di atas untuk melompat.</div>${outlineHint()}`;
    const ch = doc && docId === R.cur ? chapterAt(R.cur, page) : null;
    const o = off();
    return `<div class="r-search"><svg><use href="#i-search"/></svg><input type="search" id="toc-q" placeholder="Cari bab, subbab, istilah…" aria-label="Cari di daftar isi"></div>
      <div id="toc-list">${b.map.map((c) => `<div class="toc-ch${ch && ch[0] === c[0] ? ' cur' : ''}" data-ch="${c[0]}"><button data-go="${c[2] + o}"><span class="n">${c[0]}</span><span>${esc(c[1])}</span><span class="pg">${c[2] + o}</span></button>
        ${c[3].length ? `<ul class="toc-secs">${c[3].map((s) => `<li><button data-go="${s[2] + o}"><span>${esc(s[0])} ${esc(s[1])}</span><span class="pg">${s[2] + o}</span></button></li>`).join('')}</ul>` : ''}</div>`).join('')}</div>
      <div class="offset"><span>Halaman tidak pas dengan PDF-mu? Geser peta:</span><button class="icon-btn" data-off="-1" aria-label="Geser peta mundur satu halaman"><svg><use href="#i-minus"/></svg></button><b>${o > 0 ? '+' + o : o}</b><button class="icon-btn" data-off="1" aria-label="Geser peta maju satu halaman"><svg><use href="#i-plus"/></svg></button></div>
      <p class="panel-note">Peta dihitung dari ${R.cur === 'mankiw' ? 'PDF Mankiw (Cengage 2021, 855 halaman) yang kamu unggah' : 'PDF Pindyck edisi 9 di Drive-mu'}. Nomor = halaman PDF.</p>`;
  }
  const outlineHint = () => '';
  function bmHTML() {
    const list = R.bm.filter((x) => R.bmAll || x.book === R.cur).sort((a, b) => (a.book === b.book ? a.page - b.page : a.book.localeCompare(b.book)));
    const head = `<div class="bm-filter"><div class="seg"><button data-bmall="0" aria-pressed="${!R.bmAll}">Buku ini</button><button data-bmall="1" aria-pressed="${!!R.bmAll}">Semua</button></div>${R.bm.length ? '<button class="btn" id="bm-export" style="padding:8px 12px"><svg><use href="#i-down"/></svg>Ekspor</button>' : ''}</div>`;
    if (!list.length) return head + `<div class="empty"><svg><use href="#i-read"/></svg><b>Belum ada bookmark</b>Tekan tombol <b>Bookmark</b> di atas halaman (atau tombol <kbd>B</kbd>) untuk menandai halaman penting beserta catatanmu.</div>`;
    return head + list.map((x) => `<div class="r-item" style="--bmc:${x.color}"><span class="bar"></span>
        <button class="main" data-bm="${x.id}"><b>${esc(x.title)}</b><span class="meta">${esc(BOOKS[x.book] ? BOOKS[x.book].short : x.book)} · hal. ${x.page} · ${new Date(x.ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}</span>${x.note ? `<span class="nt">${esc(x.note)}</span>` : ''}</button>
        <button class="icon-btn" data-bmdel="${x.id}" aria-label="Hapus bookmark ${esc(x.title)}"><svg><use href="#i-trash"/></svg></button></div>`).join('');
  }
  function wirePanel() {
    const body = $('#r-panel-b');
    $$('[data-book]', body).forEach((b) => b.addEventListener('click', () => { selectBook(b.dataset.book); closePanelMobile(); }));
    $$('[data-core]', body).forEach((c) => c.addEventListener('change', () => { R.core[c.dataset.core] = c.checked; save(); renderPanel(); }));
    const fg = $('#r-forget', body); if (fg) fg.addEventListener('click', async () => { await delFile(R.cur).catch(() => {}); have[R.cur] = false; if (docId === R.cur) { doc && doc.destroy(); doc = null; docId = null; } dropZone(); paintBar(); renderPanel(); toast('File dihapus dari browser ini.'); });
    $$('[data-go]', body).forEach((b) => b.addEventListener('click', () => { if (!doc || docId !== R.cur) { want[R.cur] = +b.dataset.go; toast('Buka PDF-nya dulu, lalu halaman ini langsung terbuka.'); return; } goPage(+b.dataset.go); closePanelMobile(); }));
    $$('[data-off]', body).forEach((b) => b.addEventListener('click', () => { R.offset[R.cur] = off() + +b.dataset.off; save(); renderPanel(); paintBar(); }));
    const q = $('#toc-q', body);
    if (q) q.addEventListener('input', () => {
      const v = q.value.trim().toLowerCase();
      $$('.toc-ch', body).forEach((el) => {
        const c = BOOKS[R.cur].map.find((m) => String(m[0]) === el.dataset.ch);
        const terms = R.cur === 'mankiw' ? (MK_TERMS[c[0]] || []).map((t) => t[0]).join(' ') : '';
        const hay = (c[0] + ' ' + c[1] + ' ' + c[3].map((s) => s[0] + ' ' + s[1]).join(' ') + ' ' + terms).toLowerCase();
        el.hidden = v && !hay.includes(v);
      });
    });
    $$('[data-bmall]', body).forEach((b) => b.addEventListener('click', () => { R.bmAll = b.dataset.bmall === '1'; save(); renderPanel(); }));
    $$('[data-bm]', body).forEach((b) => b.addEventListener('click', () => { const x = R.bm.find((y) => y.id === b.dataset.bm); if (x) { open(x.book, x.page); closePanelMobile(); } }));
    $$('[data-bmdel]', body).forEach((b) => b.addEventListener('click', () => { const i = R.bm.findIndex((y) => y.id === b.dataset.bmdel); if (i >= 0) { const [gone] = R.bm.splice(i, 1); save(); renderPanel(); paintBar(); toast('Bookmark dihapus.', () => { R.bm.push(gone); save(); renderPanel(); paintBar(); }); } }));
    const ex = $('#bm-export', body); if (ex) ex.addEventListener('click', exportBm);
  }
  function highlightToc() {
    if (R.tab !== 'isi') return;
    const ch = chapterAt(R.cur, page);
    $$('#r-panel-b .toc-ch').forEach((el) => el.classList.toggle('cur', !!ch && el.dataset.ch === String(ch[0])));
  }
  function exportBm() {
    const lines = R.bm.slice().sort((a, b) => a.book.localeCompare(b.book) || a.page - b.page).map((x) => `- [${BOOKS[x.book] ? BOOKS[x.book].short : x.book} hal. ${x.page}] ${x.title}${x.note ? '\n  ' + x.note.replace(/\n/g, '\n  ') : ''}`);
    const blob = new Blob([`# Bookmark Lab Ekonomi OSN\n\n${lines.join('\n')}\n`], { type: 'text/markdown' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'bookmark-osn-ekonomi.md'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  /* ---------- bookmark pop-up ---------- */
  function openBmPop() {
    if (!doc) return;
    const ex = R.bm.find((x) => x.book === R.cur && x.page === page);
    const ch = chapterAt(R.cur, page);
    const def = ex ? ex.title : (ch ? `Bab ${ch[0]} · ${ch[1]}` : `Halaman ${page}`);
    let color = ex ? ex.color : COLORS[0][0];
    const pop = $('#bm-pop'); pop.hidden = false;
    pop.innerHTML = `<h3>${ex ? 'Ubah bookmark' : 'Tandai halaman ' + page}</h3>
      <label>Judul<input type="text" id="bm-t" value="${esc(def)}" maxlength="120"></label>
      <label>Catatan<textarea id="bm-n" placeholder="Mis. contoh soal elastisitas silang, rumus DWL…" maxlength="1500">${ex ? esc(ex.note || '') : ''}</textarea></label>
      <div class="swatches" role="group" aria-label="Warna">${COLORS.map(([c, n]) => `<button style="--sw:${c}" data-c="${c}" aria-label="${n}" aria-pressed="${c === color}"></button>`).join('')}</div>
      <div class="row">${ex ? '<button class="btn danger" id="bm-del"><svg><use href="#i-trash"/></svg>Hapus</button>' : ''}<span class="grow"></span><button class="btn" id="bm-cancel">Batal</button><button class="btn primary" id="bm-save">Simpan</button></div>`;
    $$('.swatches button', pop).forEach((b) => b.addEventListener('click', () => { color = b.dataset.c; $$('.swatches button', pop).forEach((x) => x.setAttribute('aria-pressed', x === b)); }));
    const close = () => { pop.hidden = true; $('#r-bm').focus(); };
    $('#bm-cancel').addEventListener('click', close);
    $('#bm-save').addEventListener('click', () => {
      const title = $('#bm-t').value.trim() || def, note = $('#bm-n').value.trim();
      if (ex) Object.assign(ex, { title, note, color, ts: Date.now() });
      else R.bm.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), book: R.cur, page, title, note, color, ts: Date.now() });
      save(); close(); paintBar(); if (R.tab === 'bm') renderPanel(); else $('#r-bm-count').textContent = R.bm.length;
      toast(ex ? 'Bookmark diperbarui.' : 'Halaman ditandai ✓');
    });
    if (ex) $('#bm-del').addEventListener('click', () => { R.bm = R.bm.filter((x) => x !== ex); save(); close(); paintBar(); renderPanel(); toast('Bookmark dihapus.'); });
    pop.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('#bm-save').click(); });
    $('#bm-t').focus(); $('#bm-t').select();
  }

  /* ---------- buka buku ---------- */
  async function selectBook(id, p) {
    if (!BOOKS[id]) id = 'mankiw';
    const changed = id !== R.cur;
    R.cur = id; save();
    if (p) want[id] = p;
    $('#bm-pop').hidden = true;
    renderPanel();
    if (docId === id && doc) { if (p) goPage(p); else paintBar(); return; }
    if (changed || !doc) {
      doc && docId !== id && (doc.destroy(), doc = null, docId = null);
      const f = await getFile(id);
      if (R.cur !== id) return;
      if (f) await openDoc(id, f); else { dropZone(); paintBar(); }
    }
  }
  function open(id, p) {
    if (location.hash.split('/')[0] !== '#baca') { pending = [id, p]; location.hash = 'baca'; return; }
    selectBook(id, p);
  }
  let pending = null, wired = false;

  function closePanelMobile() { $('#reader').classList.remove('panel-open'); }

  function wire() {
    if (wired) return; wired = true;
    $$('#r-tabs button').forEach((b) => b.addEventListener('click', () => { R.tab = b.dataset.tab; save(); renderPanel(); }));
    $('#r-open').addEventListener('click', () => $('#reader').classList.add('panel-open'));
    $('#r-close').addEventListener('click', closePanelMobile);
    $('#reader').addEventListener('click', (e) => { if (e.target === $('#reader') ) closePanelMobile(); });
    $('#r-prev').addEventListener('click', () => goPage(page - 1));
    $('#r-next').addEventListener('click', () => goPage(page + 1));
    $('#r-page').addEventListener('change', (e) => goPage(+e.target.value || page));
    $('#r-page').addEventListener('keydown', (e) => { if (e.key === 'Enter') { goPage(+e.target.value || page); e.target.blur(); } });
    const zoom = (z) => { R.zoom = Math.min(3, Math.max(0.5, Math.round(z * 100) / 100)); save(); render(); };
    $('#r-zin').addEventListener('click', () => zoom(R.zoom + 0.15));
    $('#r-zout').addEventListener('click', () => zoom(R.zoom - 0.15));
    $('#r-fit').addEventListener('click', async () => { await computeFit(); zoom(1); });
    $('#r-night').addEventListener('click', () => { R.night = !R.night; save(); paintBar(); });
    $('#r-bm').addEventListener('click', openBmPop);
    document.addEventListener('keydown', (e) => {
      if ($('#v-baca').hidden || !doc) return;
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { goPage(page + 1); e.preventDefault(); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { goPage(page - 1); e.preventDefault(); }
      else if (e.key.toLowerCase() === 'b' && !e.ctrlKey && !e.metaKey) { openBmPop(); e.preventDefault(); }
    });
    ['dragenter', 'dragover'].forEach((e) => stage().addEventListener(e, (ev) => { const dz = $('#r-drop'); if (!dz) return; ev.preventDefault(); dz.classList.add('over'); }));
    stage().addEventListener('dragleave', () => { const dz = $('#r-drop'); dz && dz.classList.remove('over'); });
    stage().addEventListener('drop', (ev) => { const dz = $('#r-drop'); if (!dz) return; ev.preventDefault(); dz.classList.remove('over'); const f = ev.dataTransfer && ev.dataTransfer.files[0]; if (f && /pdf/i.test(f.type + f.name)) takeFile(f); });
    let tx = 0, ty = 0, tt = 0;
    stage().addEventListener('touchstart', (e) => { if (e.touches.length !== 1) return; tx = e.touches[0].clientX; ty = e.touches[0].clientY; tt = Date.now(); }, { passive: true });
    stage().addEventListener('touchend', (e) => {
      if (!doc || R.zoom > 1.05 || !tt) return;
      const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty; tt = 0;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) goPage(page + (dx < 0 ? 1 : -1));
    });
    let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(async () => { if (doc && !$('#v-baca').hidden) { await computeFit(); render(); } }, 200); });
  }

  /* ---------- toast (dibagi dengan app.js) ---------- */
  let toastT;
  function toast(msg, undo) {
    const t = $('#toast'); if (!t) return;
    t.innerHTML = esc(msg) + (undo ? ' <button class="link" style="color:inherit;margin-left:6px">Urungkan</button>' : '');
    t.style.pointerEvents = undo ? 'auto' : 'none';
    if (undo) t.querySelector('button').addEventListener('click', () => { undo(); t.classList.remove('show'); });
    t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), undo ? 5000 : 2400);
  }

  let started = false;
  async function show(args) {
    wire();
    if (!started) { started = true; await refreshHave(); }
    let id = R.cur, p = null;
    if (pending) { [id, p] = pending; pending = null; }
    else if (args && args[0] && BOOKS[args[0]]) { id = args[0]; p = +args[1] || null; }
    renderPanel();
    await selectBook(id, p);
    paintBar();
  }

  window.Reader = { show, open, toast, books: BOOKS, lastRead: () => ({ id: R.cur, page: R.last[R.cur], book: BOOKS[R.cur], has: !!R.last[R.cur] }), bmCount: () => R.bm.length, coreDone: () => Object.values(R.core).filter(Boolean).length };
})();
