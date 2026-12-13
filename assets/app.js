/* ===== Aplikasi Lab Ekonomi OSN ===== */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const TOP = Object.fromEntries(TOPICS.map((t) => [t.id, t]));
  const GROUPS = ['Mikro', 'Makro', 'Keuangan'];
  const VIEWS = ['beranda', 'materi', 'latihan', 'tryout', 'baca', 'lab', 'kartu', 'progres'];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = () => ymd(new Date());
  const grpLabel = (g) => (g === 'Keuangan' ? 'Keuangan' : g + 'ekonomi');
  const dayNum = () => Math.floor(Date.now() / 86400000);
  const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---------- Penyimpanan progres (per perangkat) ---------- */
  const KEY = 'osnlab.v1';
  const blank = () => ({ stats: {}, done: {}, cards: {}, days: {}, tryouts: [] });
  let S = blank();
  try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(blank(), JSON.parse(raw)); } catch (e) { /* penyimpanan tidak tersedia */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* abaikan */ } };
  function record(topic, ok) {
    const s = S.stats[topic] || (S.stats[topic] = { n: 0, c: 0 });
    s.n++; if (ok) s.c++;
    const d = S.days[today()] || (S.days[today()] = { n: 0, c: 0 });
    d.n++; if (ok) d.c++;
    save();
  }
  const acc = (id) => { const s = S.stats[id]; return s && s.n ? s.c / s.n : null; };

  /* ---------- Util angka ---------- */
  function parseNum(str) {
    let s = String(str).trim().replace(/\s|rp|%/gi, '').replace(/−/g, '-');
    if (!s) return NaN;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    return Number(s);
  }
  const tolFor = (r) => r.tol ?? Math.max(0.011, Math.abs(r.ans) * 0.005);
  const pct = (x) => (x == null ? '–' : Math.round(x * 100) + '%');

  /* ---------- Sumber soal ---------- */
  function bankItem(b) {
    const order = shuffle(b.o.map((_, i) => i));
    return { kind: 'mcq', topic: b.t, src: b.s, q: b.q, choices: order.map((i) => b.o[i]), a: order.indexOf(b.a), steps: [b.e] };
  }
  function genItem(g) {
    const r = g.fn();
    if (r.ans === null) return { kind: 'mcq', topic: g.topic, src: 'Hitungan acak · ' + g.name, q: r.q, choices: r.choices, a: r.a, steps: r.steps };
    return { kind: 'num', topic: g.topic, src: 'Hitungan acak · ' + g.name, q: r.q, ans: r.ans, tol: r.tol, steps: r.steps };
  }
  function drawQuestion(topic, mode) {
    const bank = BANK.filter((b) => topic === 'all' || b.t === topic);
    const gens = GENS.filter((g) => topic === 'all' || g.topic === topic);
    let useGen = mode === 'hitung' ? true : mode === 'konsep' ? false : Math.random() < 0.5;
    if (useGen && !gens.length) useGen = false;
    if (!useGen && !bank.length) useGen = true;
    if (useGen && !gens.length) return null;
    return useGen ? genItem(gens[Math.floor(Math.random() * gens.length)]) : bankItem(bank[Math.floor(Math.random() * bank.length)]);
  }

  /* ---------- Routing ---------- */
  let curView = null;
  function route() {
    const [h, ...args] = location.hash.slice(1).split('/');
    const v = VIEWS.includes(h) ? h : 'beranda';
    $$('main > .view').forEach((el) => (el.hidden = el.id !== 'v-' + v));
    $$('[data-nav]').forEach((a) => a.setAttribute('aria-current', a.dataset.nav === v ? 'page' : 'false'));
    $('#more-btn').classList.toggle('on', ['tryout', 'lab', 'kartu', 'progres'].includes(v));
    $('#more-sheet').hidden = true; $('#more-btn').setAttribute('aria-expanded', 'false');
    $('#mbar-title').textContent = v === 'beranda' ? '' : $('#v-' + v).dataset.title;
    document.title = (v === 'beranda' ? '' : $('#v-' + v).dataset.title + ' · ') + 'Lab Ekonomi OSN';
    if (curView !== v) window.scrollTo(0, 0);
    curView = v;
    ({ beranda: renderBeranda, materi: renderMateri, latihan: renderLatihan, tryout: renderTryout, baca: () => window.Reader.show(args), lab: renderLab, kartu: renderKartu, progres: renderProgres })[v]();
    paintStreak();
  }
  window.addEventListener('hashchange', route);
  const go = (v) => { if (location.hash === '#' + v) route(); else location.hash = v; };

  /* =========================================================
     MATERI
     ========================================================= */
  let curTopic = TOPICS[0].id;
  const readBtn = (book, p, label) => `<button class="read" data-read="${book}:${p}"><svg><use href="#i-read"/></svg>${label}</button>`;
  function refChips(t) {
    const out = [];
    for (const ch of t.mk) {
      const [title, page] = MK[ch];
      const sn = mkSlideNo(ch), c9 = mk9(ch), m9 = c9 && BOOK_MAP.mankiw.find((m) => m[0] === c9);
      out.push(`<div class="ref ref-mk"><span class="ref-book">Mankiw · Bab ${c9 || ch}${c9 && c9 !== ch ? ` (ed. 10: Bab ${ch})` : ''}</span><span class="ref-title">${title}</span><span class="ref-links">${m9 ? readBtn('mankiw', m9[2], 'Baca · hal. ' + m9[2]) : ''}<a href="${DRIVE.mankiw}" target="_blank" rel="noopener">Drive ed. 10 hal. ${page}</a>${sn && MK_SLIDE[sn] ? `<a href="https://drive.google.com/file/d/${MK_SLIDE[sn]}/view" target="_blank" rel="noopener">Slide</a>` : ''}</span></div>`);
    }
    for (const ch of t.pd) {
      const m = BOOK_MAP.pindyck.find((x) => x[0] === ch);
      out.push(`<div class="ref ref-pd"><span class="ref-book">Pindyck 9e · Bab ${ch}</span><span class="ref-title">${PD[ch][0]}</span><span class="ref-links">${m ? readBtn('pindyck', m[2], 'Baca · hal. ' + m[2]) : ''}<a href="${DRIVE.pindyck}" target="_blank" rel="noopener">Drive</a></span></div>`);
    }
    for (const u of TOPIC_CORE[t.id] || []) {
      const cu = CORE_UNITS.find((x) => x[0] === u);
      if (cu) out.push(`<div class="ref ref-core"><span class="ref-book">CORE The Economy · Unit ${u}</span><span class="ref-title">${cu[1]}</span><span class="muted small">${cu[2]}</span><span class="ref-links"><a href="${CORE_URL}" target="_blank" rel="noopener">Buka di CORE ↗</a></span></div>`);
    }
    if (!out.length) out.push(`<div class="ref"><span class="ref-book">Materi pelatihan</span><span class="ref-title">Rasio keuangan & akuntansi persediaan (sesi Dinasti 24 Juli)</span></div>`);
    return out.join('');
  }
  function termChips(t) {
    const terms = []; const seen = new Set();
    for (const ch of t.mk) { const c9 = mk9(ch); for (const [w, p] of (c9 && MK_TERMS[c9]) || []) { if (!seen.has(w.toLowerCase())) { seen.add(w.toLowerCase()); terms.push([w, p]); } } }
    if (!terms.length) return '';
    return `<section class="card"><h3 class="eyebrow">Istilah kunci Mankiw · klik untuk membuka halamannya</h3><div class="terms">${terms.map(([w, p]) => `<button class="term" data-read="mankiw:${p}">${esc(w)}<small>${p}</small></button>`).join('')}</div></section>`;
  }
  function renderMateri() {
    const doneN = TOPICS.filter((t) => S.done[t.id]).length;
    const tot = Object.values(S.stats).reduce((a, s) => ({ n: a.n + s.n, c: a.c + s.c }), { n: 0, c: 0 });
    $('#materi-status').innerHTML = `
      <div class="stat"><span class="stat-v">${doneN}<small>/${TOPICS.length}</small></span><span class="stat-l">topik selesai dibaca</span></div>
      <div class="stat"><span class="stat-v">${tot.n}</span><span class="stat-l">soal dikerjakan</span></div>
      <div class="stat"><span class="stat-v">${tot.n ? Math.round(tot.c / tot.n * 100) + '%' : '–'}</span><span class="stat-l">akurasi</span></div>
      <div class="stat stat-wide"><span class="stat-l">Urutan baca dari dokumen rekomendasi di Drive-mu</span><span class="order">Mankiw → CORE → Math for Econ → Finance (GFLEC) → Ross → Pindyck</span></div>`;
    const list = GROUPS.map((g) => `<div class="tgroup g-${g}"><h3 class="eyebrow">${grpLabel(g)}</h3>${TOPICS.filter((t) => t.grp === g).map((t) => {
      const a = acc(t.id);
      return `<button class="titem${t.id === curTopic ? ' on' : ''}" data-t="${t.id}"><span class="tick${S.done[t.id] ? ' is-done' : ''}" aria-hidden="true"></span><span class="tname">${t.t}</span><span class="tmeter" title="Akurasi ${pct(a)}"><i style="width:${a == null ? 0 : Math.round(a * 100)}%" class="${a == null ? '' : a >= 0.7 ? 'hi' : a >= 0.4 ? 'mid' : 'lo'}"></i></span></button>`;
    }).join('')}</div>`).join('');
    $('#topic-list').innerHTML = list;
    $('#topic-select').innerHTML = TOPICS.map((t) => `<option value="${t.id}"${t.id === curTopic ? ' selected' : ''}>${t.grp} · ${t.t}</option>`).join('');
    $$('#topic-list .titem').forEach((b) => b.addEventListener('click', () => { curTopic = b.dataset.t; renderMateri(); if (innerWidth > 860) $('#topic-detail').scrollIntoView({ block: 'nearest' }); }));
    const t = TOP[curTopic];
    const st = S.stats[t.id];
    $('#topic-detail').innerHTML = `
      <div class="td-head g-${t.grp}">
        <p class="eyebrow">${grpLabel(t.grp)} · topik ${TOPICS.indexOf(t) + 1} dari ${TOPICS.length}</p>
        <h2>${t.t}</h2>
        <p class="meta">${st ? `${st.c}/${st.n} benar` : 'Belum ada latihan'} · ${BANK.filter((b) => b.t === t.id).length} soal konsep · ${GENS.filter((g) => g.topic === t.id).length} jenis hitungan</p>
        <div class="td-actions">
          <button class="btn primary" id="td-practice">Latihan topik ini</button>
          <button class="btn" id="td-done" aria-pressed="${!!S.done[t.id]}">${S.done[t.id] ? 'Sudah dibaca ✓' : 'Tandai sudah dibaca'}</button>
        </div>
      </div>
      <section class="card"><h3 class="eyebrow">Bacaan · tombol "Baca" membuka halamannya di ruang baca</h3><div class="refs">${refChips(t)}</div></section>
      <section class="card"><h3 class="eyebrow">Inti konsep</h3><ul class="points">${t.pts.map((p) => `<li>${p}</li>`).join('')}</ul></section>
      <section class="card"><h3 class="eyebrow">Rumus kunci</h3><dl class="formulas">${t.f.map(([n, f]) => `<div><dt>${n}</dt><dd>${f}</dd></div>`).join('')}</dl></section>
      ${termChips(t)}
      <section class="card traps"><h3 class="eyebrow">Jebakan yang sering muncul</h3><ul>${t.trap.map((p) => `<li>${p}</li>`).join('')}</ul></section>`;
    $('#td-practice').addEventListener('click', () => { lat.topic = t.id; lat.cur = null; go('latihan'); });
    $('#td-done').addEventListener('click', () => { S.done[t.id] = !S.done[t.id]; save(); renderMateri(); });
  }

  /* =========================================================
     LATIHAN
     ========================================================= */
  const lat = { topic: 'all', mode: 'campur', cur: null, answered: false, n: 0, c: 0, streak: 0 };
  function topicOptions(sel, withAll = true) {
    return (withAll ? `<option value="all"${sel === 'all' ? ' selected' : ''}>Semua topik</option>` : '') + GROUPS.map((g) => `<optgroup label="${g}">${TOPICS.filter((t) => t.grp === g).map((t) => `<option value="${t.id}"${t.id === sel ? ' selected' : ''}>${t.t}</option>`).join('')}</optgroup>`).join('');
  }
  function renderLatihan() {
    $('#lat-topic').innerHTML = topicOptions(lat.topic);
    $$('#lat-mode button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.m === lat.mode));
    if (!lat.cur) nextLat(); else paintLat();
  }
  function nextLat() {
    lat.cur = drawQuestion(lat.topic, lat.mode); lat.answered = false; paintLat();
  }
  function qHTML(item, prefix) {
    const t = TOP[item.topic];
    let ans = '';
    if (item.kind === 'num') ans = `<div class="numrow"><label for="${prefix}-num" class="sr">Jawaban</label><input id="${prefix}-num" class="num" inputmode="decimal" autocomplete="off" placeholder="Jawaban (mis. 26,67)"><button class="btn primary" id="${prefix}-check">Periksa</button></div>`;
    else ans = `<div class="choices" role="group" aria-label="Pilihan jawaban">${item.choices.map((c, i) => `<button class="choice" data-i="${i}"><span class="key">${'ABCDE'[i]}</span><span>${c}</span></button>`).join('')}</div>`;
    return `<p class="qmeta"><span class="pill">${t.t}</span><span class="muted">${item.src}</span></p><div class="qtext">${item.q}</div>${ans}<div class="feedback" id="${prefix}-fb" hidden></div>`;
  }
  function paintLat() {
    const box = $('#lat-card');
    $('#lat-score').innerHTML = `<b>${lat.c}</b>/${lat.n} benar · beruntun <b>${lat.streak}</b>`;
    if (!lat.cur) { box.innerHTML = `<p class="muted">Topik ini belum punya soal hitungan. Pilih mode "Campur" atau "Konsep".</p>`; return; }
    box.innerHTML = qHTML(lat.cur, 'lat');
    const finish = (ok, given) => {
      if (lat.answered) return;
      lat.answered = true; lat.n++; if (ok) { lat.c++; lat.streak++; } else lat.streak = 0;
      record(lat.cur.topic, ok);
      showFeedback($('#lat-fb'), lat.cur, ok, given);
      if (ok) { celebrate($('#lat-card'), lat.streak >= 5 ? 70 : 34); if (lat.streak && lat.streak % 5 === 0) Reader.toast(`🔥 ${lat.streak} benar beruntun! Lanjutkan.`); }
      else { const c = $('#lat-card'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); }
      checkGoal();
      $('#lat-score').innerHTML = `<b>${lat.c}</b>/${lat.n} benar · beruntun <b>${lat.streak}</b>`;
      const nb = document.createElement('button'); nb.className = 'btn primary next'; nb.textContent = 'Soal berikutnya →'; nb.addEventListener('click', nextLat);
      $('#lat-fb').appendChild(nb); nb.focus();
    };
    if (lat.cur.kind === 'num') {
      const inp = $('#lat-num');
      const check = () => { const v = parseNum(inp.value); if (isNaN(v)) { inp.setCustomValidity('Masukkan angka'); inp.reportValidity(); return; } inp.setCustomValidity(''); inp.disabled = true; $('#lat-check').disabled = true; finish(Math.abs(v - lat.cur.ans) <= tolFor(lat.cur), v); };
      $('#lat-check').addEventListener('click', check);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); });
      inp.focus({ preventScroll: true });
    } else {
      $$('#lat-card .choice').forEach((b) => b.addEventListener('click', () => {
        const i = +b.dataset.i; const ok = i === lat.cur.a;
        $$('#lat-card .choice').forEach((x) => { x.disabled = true; if (+x.dataset.i === lat.cur.a) x.classList.add('right'); });
        if (!ok) b.classList.add('wrong');
        finish(ok, i);
      }));
    }
  }
  function showFeedback(el, item, ok, given) {
    el.hidden = false;
    el.className = 'feedback ' + (ok ? 'ok' : 'no');
    const head = item.kind === 'num'
      ? (ok ? `Benar. Jawaban: <b>${fmt(item.ans, 3)}</b>` : `Belum tepat. Jawabanmu ${fmt(given, 3)}, seharusnya <b>${fmt(item.ans, 3)}</b>.`)
      : (ok ? 'Benar.' : `Belum tepat. Jawaban yang benar: <b>${'ABCDE'[item.a]}</b>.`);
    el.innerHTML = `<p class="verdict">${head}</p><h4 class="eyebrow">${item.kind === 'num' || item.src.startsWith('Hitungan') ? 'Langkah penyelesaian' : 'Pembahasan'}</h4><ol class="steps">${item.steps.map((s) => `<li>${s}</li>`).join('')}</ol>`;
  }

  /* =========================================================
     TRYOUT
     ========================================================= */
  let TO = null; let toTimer = null;
  function buildTryout(n) {
    const bankShare = Math.round(n * 0.6);
    // sebar topik: urutkan acak lalu ambil satu per topik bergiliran
    const byTopic = {}; shuffle(BANK).forEach((b) => (byTopic[b.t] = byTopic[b.t] || []).push(b));
    const order = shuffle(Object.keys(byTopic)); const picked = [];
    for (let round = 0; picked.length < bankShare && round < 10; round++) for (const t of order) { if (picked.length >= bankShare) break; const b = byTopic[t][round]; if (b) picked.push(bankItem(b)); }
    const gens = shuffle(GENS).slice(0, n - picked.length).map(genItem);
    return shuffle([...picked, ...gens]);
  }
  function renderTryout() {
    const v = $('#v-tryout');
    if (TO && !TO.finished) return paintTryout();
    if (TO && TO.finished) return paintResult();
    const hist = S.tryouts.slice(-5).reverse();
    v.querySelector('.to-body').innerHTML = `
      <div class="card setup">
        <h2>Simulasi tryout</h2>
        <p class="lede">Campuran soal konsep gaya OSN (60%) dan soal hitungan acak (40%), dengan waktu ±2 menit per soal seperti OSP/OSN. Pembahasan muncul setelah selesai.</p>
        <div class="seg" role="group" aria-label="Jumlah soal">${[10, 20, 30].map((k) => `<button data-n="${k}" aria-pressed="${k === 20}">${k} soal · ${k * 2} menit</button>`).join('')}</div>
        <button class="btn primary big" id="to-start">Mulai tryout</button>
        ${hist.length ? `<h3 class="eyebrow">Riwayat terakhir</h3><ul class="hist">${hist.map((h) => `<li><span>${h.d}</span><span><b>${h.c}</b>/${h.n}</span><span class="muted">${h.m} menit</span></li>`).join('')}</ul>` : ''}
      </div>`;
    let n = 20;
    $$('#v-tryout .seg button').forEach((b) => b.addEventListener('click', () => { n = +b.dataset.n; $$('#v-tryout .seg button').forEach((x) => x.setAttribute('aria-pressed', x === b)); }));
    $('#to-start').addEventListener('click', () => {
      TO = { items: buildTryout(n), ans: [], i: 0, start: Date.now(), limit: n * 120, finished: false };
      paintTryout();
    });
  }
  function fmtClock(s) { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  function paintTryout() {
    const it = TO.items[TO.i];
    const body = $('#v-tryout .to-body');
    body.innerHTML = `
      <div class="to-top"><div class="clock" id="to-clock" aria-live="off"></div><div class="nav-grid">${TO.items.map((_, k) => `<button class="nb${k === TO.i ? ' cur' : ''}${TO.ans[k] != null && TO.ans[k] !== '' ? ' filled' : ''}" data-k="${k}" aria-label="Soal ${k + 1}">${k + 1}</button>`).join('')}</div></div>
      <div class="card qcard"><p class="eyebrow">Soal ${TO.i + 1} dari ${TO.items.length}</p>${qHTML(it, 'to')}</div>
      <div class="to-actions"><button class="btn" id="to-prev"${TO.i === 0 ? ' disabled' : ''}>← Sebelumnya</button><button class="btn" id="to-next"${TO.i === TO.items.length - 1 ? ' disabled' : ''}>Berikutnya →</button><button class="btn danger" id="to-finish">Selesai & nilai</button></div>
      <div class="confirm" id="to-confirm" hidden><p>Masih ada <b id="to-empty"></b> soal kosong. Tetap kumpulkan?</p><button class="btn danger" id="to-yes">Ya, kumpulkan</button><button class="btn" id="to-no">Kembali</button></div>`;
    $('#to-check') && ($('#to-check').textContent = 'Simpan');
    if (it.kind === 'num') {
      const inp = $('#to-num'); inp.value = TO.ans[TO.i] ?? '';
      const store = () => { TO.ans[TO.i] = inp.value; };
      inp.addEventListener('input', store);
      $('#to-check').addEventListener('click', () => { store(); if (TO.i < TO.items.length - 1) { TO.i++; paintTryout(); } });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { store(); if (TO.i < TO.items.length - 1) { TO.i++; paintTryout(); } } });
    } else {
      $$('#v-tryout .choice').forEach((b) => {
        if (TO.ans[TO.i] === +b.dataset.i) b.classList.add('picked');
        b.addEventListener('click', () => { TO.ans[TO.i] = +b.dataset.i; $$('#v-tryout .choice').forEach((x) => x.classList.toggle('picked', x === b)); $$('#v-tryout .nb')[TO.i].classList.add('filled'); });
      });
    }
    $$('#v-tryout .nb').forEach((b) => b.addEventListener('click', () => { TO.i = +b.dataset.k; paintTryout(); }));
    $('#to-prev').addEventListener('click', () => { TO.i--; paintTryout(); });
    $('#to-next').addEventListener('click', () => { TO.i++; paintTryout(); });
    $('#to-finish').addEventListener('click', () => {
      const empty = TO.items.filter((_, k) => TO.ans[k] == null || TO.ans[k] === '').length;
      if (empty) { $('#to-empty').textContent = empty; $('#to-confirm').hidden = false; } else finishTryout();
    });
    $('#to-yes').addEventListener('click', finishTryout);
    $('#to-no').addEventListener('click', () => ($('#to-confirm').hidden = true));
    tick();
    clearInterval(toTimer); toTimer = setInterval(tick, 1000);
  }
  function tick() {
    if (!TO || TO.finished) return clearInterval(toTimer);
    const left = TO.limit - (Date.now() - TO.start) / 1000;
    const c = $('#to-clock'); if (c) { c.textContent = fmtClock(left); c.classList.toggle('low', left < 120); }
    if (left <= 0) finishTryout();
  }
  function finishTryout() {
    clearInterval(toTimer);
    TO.finished = true;
    TO.res = TO.items.map((it, k) => {
      const g = TO.ans[k];
      if (g == null || g === '') return null;
      if (it.kind === 'num') { const v = parseNum(g); return !isNaN(v) && Math.abs(v - it.ans) <= tolFor(it); }
      return g === it.a;
    });
    TO.items.forEach((it, k) => record(it.topic, TO.res[k] === true));
    const c = TO.res.filter((x) => x === true).length;
    S.tryouts.push({ d: today(), n: TO.items.length, c, m: Math.max(1, Math.round((Date.now() - TO.start) / 60000)) });
    save();
    paintResult();
    if (c / TO.items.length >= 0.7) celebrate(document.querySelector('.big-num'), 90);
  }
  function paintResult() {
    const c = TO.res.filter((x) => x === true).length, n = TO.items.length;
    const per = {};
    TO.items.forEach((it, k) => { const p = per[it.topic] || (per[it.topic] = { n: 0, c: 0 }); p.n++; if (TO.res[k]) p.c++; });
    const rows = Object.entries(per).sort((a, b) => a[1].c / a[1].n - b[1].c / b[1].n);
    $('#v-tryout .to-body').innerHTML = `
      <div class="card result">
        <p class="eyebrow">Hasil tryout</p>
        <div class="score"><span class="big-num">${c}</span><span class="of">/ ${n}</span><span class="pctl">${Math.round(c / n * 100)}%</span></div>
        <div class="tblwrap"><table class="data"><tr><th>Topik</th><th>Benar</th><th></th></tr>${rows.map(([t, p]) => `<tr><td>${TOP[t].t}</td><td>${p.c}/${p.n}</td><td><button class="link" data-t="${t}">Latih</button></td></tr>`).join('')}</table></div>
        <div class="to-actions"><button class="btn primary" id="to-again">Tryout baru</button></div>
      </div>
      <h3 class="eyebrow review-h">Pembahasan</h3>
      <ol class="review">${TO.items.map((it, k) => {
        const r = TO.res[k]; const g = TO.ans[k];
        const yours = g == null || g === '' ? 'kosong' : it.kind === 'num' ? g : 'ABCDE'[g];
        const right = it.kind === 'num' ? fmt(it.ans, 3) : 'ABCDE'[it.a] + '. ' + it.choices[it.a];
        return `<li class="rv ${r ? 'ok' : 'no'}"><p class="qmeta"><span class="pill">${TOP[it.topic].t}</span><span class="badge ${r ? 'ok' : 'no'}">${r ? 'Benar' : r === null ? 'Kosong' : 'Salah'}</span></p><div class="qtext">${it.q}</div>${it.kind === 'mcq' ? `<ol class="opts" type="A">${it.choices.map((ch) => `<li>${ch}</li>`).join('')}</ol>` : ''}<p class="small">Jawabanmu: <b>${yours}</b> · Kunci: <b>${right}</b></p><details><summary>Lihat pembahasan</summary><ol class="steps">${it.steps.map((s) => `<li>${s}</li>`).join('')}</ol></details></li>`;
      }).join('')}</ol>`;
    $('#to-again').addEventListener('click', () => { TO = null; renderTryout(); });
    $$('#v-tryout .link').forEach((b) => b.addEventListener('click', () => { lat.topic = b.dataset.t; lat.cur = null; go('latihan'); }));
  }

  /* =========================================================
     LAB GRAFIK
     ========================================================= */
  const L = { A: 100, B: 1, C: 10, D: 1, pol: 'pajak', v: 20 };
  function labCalc() {
    const { A, B, C, D, pol, v } = L;
    const Q0 = (A - C) / (B + D), P0 = A - B * Q0;
    const r = { Q0, P0, pol, binding: true };
    if (pol === 'none') Object.assign(r, { Q: Q0, Pb: P0, Ps: P0, CS: 0.5 * (A - P0) * Q0, PS: 0.5 * (P0 - C) * Q0, G: 0, DWL: 0 });
    else if (pol === 'pajak') { const Q = Math.max(0, (A - C - v) / (B + D)), Pb = A - B * Q, Ps = Pb - v; Object.assign(r, { Q, Pb, Ps, CS: 0.5 * (A - Pb) * Q, PS: 0.5 * (Ps - C) * Q, G: v * Q, DWL: 0.5 * v * (Q0 - Q) }); }
    else if (pol === 'subsidi') { const Q = (A - C + v) / (B + D), Pb = A - B * Q, Ps = Pb + v; Object.assign(r, { Q, Pb, Ps, CS: 0.5 * (A - Pb) * Q, PS: 0.5 * (Ps - C) * Q, G: -v * Q, DWL: 0.5 * v * (Q - Q0) }); }
    else if (pol === 'ceiling') {
      const Pc = v; if (Pc >= P0) Object.assign(r, { binding: false, Q: Q0, Pb: P0, Ps: P0, CS: 0.5 * (A - P0) * Q0, PS: 0.5 * (P0 - C) * Q0, G: 0, DWL: 0 });
      else { const Q = Math.max(0, (Pc - C) / D), Pd = A - B * Q; Object.assign(r, { Q, Pb: Pc, Ps: Pc, Pd, CS: A * Q - 0.5 * B * Q * Q - Pc * Q, PS: 0.5 * (Pc - C) * Q, G: 0, DWL: 0.5 * (Q0 - Q) * (Pd - Pc), gap: (A - Pc) / B - Q }); }
    } else if (pol === 'floor') {
      const Pf = v; if (Pf <= P0) Object.assign(r, { binding: false, Q: Q0, Pb: P0, Ps: P0, CS: 0.5 * (A - P0) * Q0, PS: 0.5 * (P0 - C) * Q0, G: 0, DWL: 0 });
      else { const Q = Math.max(0, (A - Pf) / B), Psq = C + D * Q; Object.assign(r, { Q, Pb: Pf, Ps: Pf, Psq, CS: 0.5 * (A - Pf) * Q, PS: Pf * Q - (C * Q + 0.5 * D * Q * Q), G: 0, DWL: 0.5 * (Q0 - Q) * (Pf - Psq), gap: (Pf - C) / D - Q }); }
    }
    return r;
  }
  function labSVG(r) {
    const W = 560, H = 380, ml = 52, mr = 20, mt = 18, mb = 44;
    const { A, B, C, D, pol, v } = L;
    const Qmax = Math.max(A / B, r.Q0 * 1.4, (r.Q || 0) * 1.15), Pmax = A * 1.08;
    const x = (q) => ml + (q / Qmax) * (W - ml - mr), y = (p) => H - mb - (p / Pmax) * (H - mt - mb);
    const poly = (pts, cls) => `<polygon class="${cls}" points="${pts.map(([q, p]) => `${x(q).toFixed(1)},${y(Math.min(Math.max(p, 0), Pmax)).toFixed(1)}`).join(' ')}"/>`;
    const line = (q1, p1, q2, p2, cls) => `<line class="${cls}" x1="${x(q1)}" y1="${y(p1)}" x2="${x(q2)}" y2="${y(p2)}"/>`;
    // kurva dipotong pada kotak
    const qSup = Math.min(Qmax, (Pmax - C) / D);
    let s = `<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="dwl-bg"/><line x1="0" y1="0" x2="0" y2="6" class="dwl-line"/></pattern><clipPath id="plot"><rect x="${ml}" y="${mt}" width="${W - ml - mr}" height="${H - mt - mb}"/></clipPath></defs>`;
    // grid
    for (let k = 1; k <= 4; k++) { const pv = Pmax * k / 4.4, qv = Qmax * k / 4.4; s += `<line class="grid" x1="${ml}" x2="${W - mr}" y1="${y(pv)}" y2="${y(pv)}"/><line class="grid" y1="${mt}" y2="${H - mb}" x1="${x(qv)}" x2="${x(qv)}"/>`; }
    s += '<g clip-path="url(#plot)">';
    const Q = r.Q;
    if (pol === 'none' || !r.binding) {
      s += poly([[0, A], [0, r.P0], [r.Q0, r.P0]], 'a-cs') + poly([[0, r.P0], [0, C], [r.Q0, r.P0]], 'a-ps');
    } else if (pol === 'pajak') {
      s += poly([[0, A], [0, r.Pb], [Q, r.Pb]], 'a-cs') + poly([[0, r.Pb], [Q, r.Pb], [Q, r.Ps], [0, r.Ps]], 'a-gov') + poly([[0, r.Ps], [0, C], [Q, r.Ps]], 'a-ps') + poly([[Q, r.Pb], [Q, r.Ps], [r.Q0, r.P0]], 'a-dwl');
    } else if (pol === 'subsidi') {
      s += poly([[0, A], [0, r.Pb], [Q, r.Pb]], 'a-cs') + poly([[0, r.Ps], [0, C], [Q, r.Ps]], 'a-ps') + poly([[0, r.Ps], [Q, r.Ps], [Q, r.Pb], [0, r.Pb]], 'a-gov-out') + poly([[r.Q0, r.P0], [Q, r.Ps], [Q, r.Pb]], 'a-dwl');
    } else if (pol === 'ceiling') {
      s += poly([[0, A], [Q, r.Pd], [Q, r.Pb], [0, r.Pb]], 'a-cs') + poly([[0, r.Pb], [0, C], [Q, r.Pb]], 'a-ps') + poly([[Q, r.Pd], [Q, r.Pb], [r.Q0, r.P0]], 'a-dwl');
    } else if (pol === 'floor') {
      s += poly([[0, A], [0, r.Pb], [Q, r.Pb]], 'a-cs') + poly([[0, r.Pb], [0, C], [Q, r.Psq], [Q, r.Pb]], 'a-ps') + poly([[Q, r.Pb], [Q, r.Psq], [r.Q0, r.P0]], 'a-dwl');
    }
    s += line(0, A, A / B, 0, 'c-d') + line(0, C, qSup, C + D * qSup, 'c-s');
    if (pol === 'pajak') s += line(0, C + v, Math.min(Qmax, (Pmax - C - v) / D), C + v + D * Math.min(Qmax, (Pmax - C - v) / D), 'c-s2');
    if (pol === 'subsidi') s += line(0, Math.max(C - v, 0), Math.min(Qmax, (Pmax - C + v) / D), C - v + D * Math.min(Qmax, (Pmax - C + v) / D), 'c-s2');
    if ((pol === 'ceiling' || pol === 'floor')) s += line(0, v, Qmax, v, r.binding ? 'c-ctl' : 'c-ctl off');
    s += '</g>';
    // sumbu
    s += `<line class="axis" x1="${ml}" y1="${mt}" x2="${ml}" y2="${H - mb}"/><line class="axis" x1="${ml}" y1="${H - mb}" x2="${W - mr}" y2="${H - mb}"/>`;
    s += `<text class="lab" x="${ml - 8}" y="${mt + 4}" text-anchor="end">P</text><text class="lab" x="${W - mr}" y="${H - mb + 30}" text-anchor="end">Q</text>`;
    const tickP = (p, t, cls = '') => `<line class="tick" x1="${ml - 4}" x2="${ml}" y1="${y(p)}" y2="${y(p)}"/><text class="tk ${cls}" x="${ml - 7}" y="${y(p) + 4}" text-anchor="end">${t}</text>`;
    const tickQ = (q, t, cls = '') => `<line class="tick" x1="${x(q)}" x2="${x(q)}" y1="${H - mb}" y2="${H - mb + 4}"/><text class="tk ${cls}" x="${x(q)}" y="${H - mb + 17}" text-anchor="middle">${t}</text>`;
    s += tickP(r.P0, fmt(r.P0, 1));
    s += tickQ(r.Q0, fmt(r.Q0, 1));
    if (pol !== 'none' && r.binding && Math.abs(Q - r.Q0) > Qmax * 0.06) s += tickQ(Q, fmt(Q, 1), 'alt');
    if (pol !== 'none' && r.binding) {
      if (Math.abs(r.Pb - r.P0) > Pmax * 0.05) s += tickP(r.Pb, fmt(r.Pb, 1), 'alt');
      if ((pol === 'pajak' || pol === 'subsidi') && Math.abs(r.Ps - r.P0) > Pmax * 0.05 && Math.abs(r.Ps - r.Pb) > Pmax * 0.05) s += tickP(r.Ps, fmt(r.Ps, 1), 'alt');
    }
    s += `<circle class="eq" cx="${x(r.Q0)}" cy="${y(r.P0)}" r="4"/>`;
    // label kurva
    const dl = Math.min(A / B * 0.92, Qmax * 0.92);
    s += `<text class="cl d" x="${x(dl) - 4}" y="${y(A - B * dl) - 8}" text-anchor="end">D</text>`;
    const sl = qSup * 0.94;
    s += `<text class="cl s" x="${x(sl) + 2}" y="${y(C + D * sl) + 16}">S</text>`;
    if (pol === 'pajak') { const q2 = Math.min(Qmax, (Pmax - C - v) / D) * 0.8; s += `<text class="cl s" x="${x(q2) - 6}" y="${y(C + v + D * q2) - 6}" text-anchor="end">S + t</text>`; }
    if (pol === 'subsidi') { const q2 = Math.min(Qmax, (Pmax - C + v) / D) * 0.94; s += `<text class="cl s" x="${x(q2) + 4}" y="${y(C - v + D * q2) + 14}">S − s</text>`; }
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik permintaan dan penawaran">${s}</svg>`;
  }
  function renderLab() {
    const sl = (id, label, min, max, step, val) => `<label class="sl" for="lab-${id}"><span>${label}</span><output id="lab-${id}-o">${fmt(val, 2)}</output><input type="range" id="lab-${id}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
    const polLabel = { none: 'Tanpa kebijakan', pajak: 'Pajak per unit', subsidi: 'Subsidi per unit', ceiling: 'Harga maksimum', floor: 'Harga minimum' };
    $('#lab-controls').innerHTML = `
      <fieldset><legend>Permintaan P = a − bQ</legend>${sl('A', 'a', 40, 200, 1, L.A)}${sl('B', 'b', 0.25, 4, 0.25, L.B)}</fieldset>
      <fieldset><legend>Penawaran P = c + dQ</legend>${sl('C', 'c', 0, 60, 1, L.C)}${sl('D', 'd', 0.25, 4, 0.25, L.D)}</fieldset>
      <fieldset><legend>Kebijakan</legend><div class="seg wrap" id="lab-pol">${Object.entries(polLabel).map(([k, n]) => `<button data-p="${k}" aria-pressed="${k === L.pol}">${n}</button>`).join('')}</div>${L.pol === 'none' ? '' : sl('v', { pajak: 'Pajak t', subsidi: 'Subsidi s', ceiling: 'Harga maks', floor: 'Harga min' }[L.pol], 0, Math.round(L.A), 0.5, L.v)}</fieldset>`;
    ['A', 'B', 'C', 'D', 'v'].forEach((k) => {
      const el = $('#lab-' + k); if (!el) return;
      el.addEventListener('input', () => { L[k] = +el.value; if (L.C > L.A - 10) L.C = L.A - 10; $('#lab-' + k + '-o').textContent = fmt(L[k], 2); paintLab(); });
    });
    $$('#lab-pol button').forEach((b) => b.addEventListener('click', () => {
      L.pol = b.dataset.p;
      const r0 = labCalc();
      L.v = L.pol === 'ceiling' ? Math.round(r0.P0 * 0.75) : L.pol === 'floor' ? Math.round(r0.P0 * 1.25) : Math.round((L.A - L.C) * 0.25);
      renderLab();
    }));
    paintLab();
    renderOligo();
  }
  function paintLab() {
    const r = labCalc();
    $('#lab-chart').innerHTML = labSVG(r);
    const row = (k, v, cls = '') => `<tr class="${cls}"><th>${k}</th><td>${fmt(v, 2)}</td></tr>`;
    let note = '';
    if (L.pol === 'pajak') note = `Konsumen menanggung ${fmt((r.Pb - r.P0) / L.v * 100 || 0, 0)}% pajak, produsen ${fmt((r.P0 - r.Ps) / L.v * 100 || 0, 0)}%. Bandingkan dengan d/(b + d) = ${fmt(L.D / (L.B + L.D) * 100, 0)}%.`;
    if (L.pol === 'subsidi') note = `Biaya subsidi ${fmt(-r.G, 1)} lebih besar dari kenaikan CS + PS; selisihnya DWL.`;
    if ((L.pol === 'ceiling' || L.pol === 'floor') && !r.binding) note = `Harga ${L.pol === 'ceiling' ? 'maksimum di atas' : 'minimum di bawah'} P*, sehingga tidak mengikat.`;
    if (L.pol === 'ceiling' && r.binding) note = `Kekurangan (shortage) = ${fmt(r.gap, 1)} unit. CS dihitung dengan asumsi barang jatuh ke pembeli dengan WTP tertinggi.`;
    if (L.pol === 'floor' && r.binding) note = `Kelebihan penawaran = ${fmt(r.gap, 1)} unit (anggap pemerintah tidak membeli kelebihannya).`;
    $('#lab-out').innerHTML = `<table class="kv">${row('P* tanpa kebijakan', r.P0)}${row('Q* tanpa kebijakan', r.Q0)}${L.pol !== 'none' ? row('Q setelah kebijakan', r.Q, 'alt') + row('Harga dibayar konsumen', r.Pb, 'alt') + row('Harga diterima produsen', r.Ps, 'alt') : ''}${row('Surplus konsumen', r.CS, 'cs')}${row('Surplus produsen', r.PS, 'ps')}${L.pol === 'pajak' || L.pol === 'subsidi' ? row(L.pol === 'pajak' ? 'Penerimaan pemerintah' : 'Biaya pemerintah', Math.abs(r.G), 'gov') : ''}${row('Deadweight loss', r.DWL, 'dwl')}${row('Total surplus', r.CS + r.PS + r.G)}</table>${note ? `<p class="note">${note}</p>` : ''}`;
  }
  const O = { a: 120, b: 1, c: 20, n: 2 };
  function renderOligo() {
    const f = (k, label, step) => `<label for="ol-${k}"><span>${label}</span><input id="ol-${k}" type="number" step="${step}" value="${O[k]}"></label>`;
    $('#oligo-in').innerHTML = f('a', 'a (P = a − bQ)', 1) + f('b', 'b', 0.1) + f('c', 'MC = c', 1) + f('n', 'n perusahaan (Cournot)', 1);
    ['a', 'b', 'c', 'n'].forEach((k) => $('#ol-' + k).addEventListener('input', (e) => { const v = +e.target.value; if (isFinite(v) && v > 0) { O[k] = k === 'n' ? Math.max(1, Math.round(v)) : v; paintOligo(); } }));
    paintOligo();
  }
  function paintOligo() {
    const { a, b, c, n } = O;
    if (a <= c) { $('#oligo-out').innerHTML = '<p class="note">Agar pasar ada, a harus lebih besar dari c.</p>'; return; }
    const Qc = (a - c) / b;
    const rows = [
      ['Persaingan sempurna', Qc],
      ['Bertrand (produk homogen)', Qc],
      [`Cournot, ${n} perusahaan`, n * (a - c) / (b * (n + 1))],
      ['Stackelberg (2 perusahaan)', 3 * (a - c) / (4 * b)],
      ['Kartel / monopoli', (a - c) / (2 * b)],
    ];
    $('#oligo-out').innerHTML = `<div class="tblwrap"><table class="data"><tr><th>Model</th><th>Q total</th><th>P</th><th>Laba total</th><th>CS</th><th>DWL</th></tr>${rows.map(([nm, Q]) => { const P = a - b * Q; return `<tr><td>${nm}</td><td>${fmt(Q)}</td><td>${fmt(P)}</td><td>${fmt((P - c) * Q)}</td><td>${fmt(0.5 * b * Q * Q)}</td><td>${fmt(0.5 * (P - c) * (Qc - Q))}</td></tr>`; }).join('')}</table></div><p class="note">Stackelberg: pemimpin ${fmt((a - c) / (2 * b))}, pengikut ${fmt((a - c) / (4 * b))}. Saat n besar, Cournot mendekati persaingan sempurna.</p>`;
  }

  /* =========================================================
     KARTU RUMUS (Leitner)
     ========================================================= */
  const CARDS = TOPICS.flatMap((t) => t.f.map(([n, f], i) => ({ id: t.id + ':' + i, topic: t.id, front: n, back: f })));
  const K = { topic: 'all', cur: null, flipped: false };
  const INTERVAL = [0, 1, 2, 4, 8, 16];
  const cardState = (id) => S.cards[id] || { box: 0, due: 0 };
  function dueCards() {
    const pool = CARDS.filter((c) => K.topic === 'all' || c.topic === K.topic);
    return pool.filter((c) => cardState(c.id).due <= dayNum());
  }
  function renderKartu() {
    $('#k-topic').innerHTML = topicOptions(K.topic);
    paintKartu(true);
  }
  function paintKartu(pickNew) {
    const pool = CARDS.filter((c) => K.topic === 'all' || c.topic === K.topic);
    const boxes = [0, 0, 0, 0, 0, 0]; pool.forEach((c) => boxes[cardState(c.id).box]++);
    $('#k-boxes').innerHTML = boxes.map((n, i) => `<div class="box"><span class="box-n">${n}</span><span class="box-l">${i === 0 ? 'baru' : 'kotak ' + i}</span></div>`).join('');
    const due = dueCards();
    if (pickNew) { K.cur = due.length ? due[Math.floor(Math.random() * due.length)] : null; K.flipped = false; }
    const el = $('#k-card');
    if (!K.cur) {
      el.innerHTML = `<div class="flash done"><p class="flash-front">Semua kartu di dek ini sudah diulang hari ini.</p><p class="muted">Kartu yang kamu tandai "hafal" muncul lagi setelah 1, 2, 4, 8, lalu 16 hari.</p><button class="btn" id="k-reset-deck">Ulangi semua kartu dek ini sekarang</button></div>`;
      $('#k-reset-deck').addEventListener('click', () => { pool.forEach((c) => { const s = cardState(c.id); S.cards[c.id] = { box: s.box, due: 0 }; }); save(); paintKartu(true); });
      $('#k-due').textContent = '0 kartu jatuh tempo';
      return;
    }
    $('#k-due').textContent = `${due.length} kartu jatuh tempo`;
    el.innerHTML = `<div class="flash${K.flipped ? ' flipped' : ''}"><p class="eyebrow">${TOP[K.cur.topic].t}</p><p class="flash-front">${K.cur.front}</p>${K.flipped ? `<p class="flash-back">${K.cur.back}</p><div class="k-actions"><button class="btn danger" id="k-no">Belum hafal</button><button class="btn primary" id="k-yes">Hafal</button></div>` : `<button class="btn primary" id="k-flip">Tampilkan rumus</button><p class="muted small">Coba tulis rumusnya di kertas dulu.</p>`}</div>`;
    if (K.flipped) {
      $('#k-yes').addEventListener('click', () => grade(true));
      $('#k-no').addEventListener('click', () => grade(false));
    } else $('#k-flip').addEventListener('click', () => { K.flipped = true; paintKartu(false); });
  }
  function grade(ok) {
    const s = cardState(K.cur.id);
    const box = ok ? Math.min(5, s.box + 1) : 1;
    S.cards[K.cur.id] = { box, due: dayNum() + (ok ? INTERVAL[box] : 0) };
    save();
    if (ok && box === 5) Reader.toast('⭐ Rumus ini masuk kotak 5: sudah hafal mantap!');
    paintKartu(true);
  }

  /* =========================================================
     PROGRES
     ========================================================= */
  function renderProgres() {
    const tot = Object.values(S.stats).reduce((a, s) => ({ n: a.n + s.n, c: a.c + s.c }), { n: 0, c: 0 });
    // hari beruntun
    let streak = 0; for (let d = new Date(); ; d.setDate(d.getDate() - 1)) { const k = ymd(d); if (S.days[k]) streak++; else if (k !== today()) break; else continue; }
    const mastered = CARDS.filter((c) => cardState(c.id).box >= 3).length;
    const weak = TOPICS.filter((t) => S.stats[t.id] && S.stats[t.id].n >= 3).sort((a, b) => acc(a.id) - acc(b.id)).slice(0, 3);
    const untouched = TOPICS.filter((t) => !S.stats[t.id]).slice(0, 3);
    $('#p-stats').innerHTML = `
      <div class="stat"><span class="stat-v">${tot.n}</span><span class="stat-l">soal dikerjakan</span></div>
      <div class="stat"><span class="stat-v">${tot.n ? Math.round(tot.c / tot.n * 100) + '%' : '–'}</span><span class="stat-l">akurasi keseluruhan</span></div>
      <div class="stat"><span class="stat-v">${streak}</span><span class="stat-l">hari belajar beruntun</span></div>
      <div class="stat"><span class="stat-v">${mastered}<small>/${CARDS.length}</small></span><span class="stat-l">rumus di kotak 3+</span></div>`;
    const recs = [...weak.map((t) => [t, `Akurasi ${pct(acc(t.id))} dari ${S.stats[t.id].n} soal`]), ...untouched.map((t) => [t, 'Belum pernah dilatih'])].slice(0, 4);
    $('#p-next').innerHTML = recs.length ? recs.map(([t, why]) => `<li><button class="link" data-t="${t.id}">${t.t}</button><span class="muted small">${why}</span></li>`).join('') : '<li class="muted">Kerjakan beberapa soal dulu untuk melihat rekomendasi.</li>';
    $$('#p-next .link').forEach((b) => b.addEventListener('click', () => { lat.topic = b.dataset.t; lat.cur = null; go('latihan'); }));
    $('#p-bars').innerHTML = GROUPS.map((g) => `<div class="bars-g"><h3 class="eyebrow">${g}</h3>${TOPICS.filter((t) => t.grp === g).map((t) => {
      const s = S.stats[t.id], a = acc(t.id);
      return `<div class="bar-row"><span class="bar-name">${t.t}</span><span class="bar-track"><i class="${a == null ? '' : a >= 0.7 ? 'hi' : a >= 0.4 ? 'mid' : 'lo'}" style="width:${a == null ? 0 : Math.max(2, a * 100)}%"></i></span><span class="bar-val">${s ? `${Math.round(a * 100)}% <span class="muted">(${s.n})</span>` : '<span class="muted">–</span>'}</span></div>`;
    }).join('')}</div>`).join('');
    // 14 hari terakhir
    const days = []; for (let i = 13; i >= 0; i--) { const d = ymd(new Date(Date.now() - i * 86400000)); days.push([d, S.days[d] || { n: 0, c: 0 }]); }
    const mx = Math.max(5, ...days.map(([, v]) => v.n));
    $('#p-days').innerHTML = `<svg viewBox="0 0 420 120" role="img" aria-label="Jumlah soal per hari, 14 hari terakhir">${days.map(([d, v], i) => { const h = (v.n / mx) * 84, hc = (v.c / mx) * 84, xx = 8 + i * 29.5; return `<rect class="day-all" x="${xx}" y="${96 - h}" width="20" height="${h}" rx="2"/><rect class="day-ok" x="${xx}" y="${96 - hc}" width="20" height="${hc}" rx="2"/>${i % 2 === 1 || i === 13 ? `<text class="tk" x="${xx + 10}" y="114" text-anchor="middle">${+d.slice(8)}</text>` : ''}`; }).join('')}<line class="axis" x1="4" x2="416" y1="96" y2="96"/></svg><p class="legend"><span class="lg ok"></span>benar <span class="lg all"></span>total dikerjakan · maks ${mx}/hari</p>`;
    if (typeof SUMBER !== 'undefined') $('#p-sumber').innerHTML = SUMBER.map(([n, id]) => `<li><a href="https://drive.google.com/drive/folders/${id}" target="_blank" rel="noopener">${n}</a></li>`).join('');
    $('#p-arsip').innerHTML = ARSIP.map(([n, id]) => `<li><a href="https://drive.google.com/file/d/${id}/view" target="_blank" rel="noopener">${n}</a></li>`).join('');
  }
  $('#p-reset').addEventListener('click', () => ($('#p-confirm').hidden = false));
  $('#p-reset-no').addEventListener('click', () => ($('#p-confirm').hidden = true));
  $('#p-reset-yes').addEventListener('click', () => { S = blank(); save(); $('#p-confirm').hidden = true; renderProgres(); });

  /* =========================================================
     BERANDA
     ========================================================= */
  const GOAL = 20;
  function streakDays() { let n = 0; for (let d = new Date(); ; d.setDate(d.getDate() - 1)) { const k = ymd(d); if (S.days[k]) n++; else if (k !== today()) break; } return n; }
  function paintStreak() { const n = streakDays(); $('#rail-streak').innerHTML = `<svg><use href="#i-flame"/></svg><span>${n ? n + ' hari beruntun' : 'Mulai streak'}</span>`; }
  function checkGoal() { const d = S.days[today()]; if (d && d.n === GOAL) { Reader.toast(`🎯 Target harian ${GOAL} soal tercapai!`); celebrate(null, 120); } }
  const ring = (frac, label) => { const C = 2 * Math.PI * 22; return `<span class="ring"><svg viewBox="0 0 52 52"><circle class="bg" cx="26" cy="26" r="22"/><circle class="fg" cx="26" cy="26" r="22" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - Math.min(1, frac))).toFixed(1)}"/></svg><i>${label}</i></span>`; };
  function renderBeranda() {
    const h = new Date().getHours();
    const sapa = h < 4 ? 'Masih begadang, calon medalis? Jangan lupa tidur' : (h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam') + ', calon medalis';
    $('#hero-hi').textContent = sapa + ' ✦';
    const tot = Object.values(S.stats).reduce((a, s) => ({ n: a.n + s.n, c: a.c + s.c }), { n: 0, c: 0 });
    const td = S.days[today()] || { n: 0, c: 0 };
    const streak = streakDays();
    $('#hero-chips').innerHTML = `<span class="hchip"><svg><use href="#i-flame"/></svg><b>${streak}</b> hari beruntun</span><span class="hchip"><svg><use href="#i-target"/></svg><b>${tot.n}</b> soal dikerjakan</span><span class="hchip"><svg><use href="#i-check"/></svg>akurasi <b>${tot.n ? Math.round(tot.c / tot.n * 100) + '%' : '–'}</b></span>`;
    const due = CARDS.filter((c) => cardState(c.id).due <= dayNum()).length;
    const lr = Reader.lastRead();
    let osn = null; try { osn = localStorage.getItem('osnlab.osnDate'); } catch (e) { /* abaikan */ }
    const daysLeft = osn ? Math.ceil((new Date(osn + 'T00:00:00') - new Date(today() + 'T00:00:00')) / 86400000) : null;
    $('#home-tiles').innerHTML = `
      <a class="tile" href="#latihan" style="--c:var(--brand)">${ring(td.n / GOAL, Math.min(100, Math.round(td.n / GOAL * 100)) + '%')}<b>${td.n}<small> / ${GOAL}</small></b><span class="l">soal hari ini${td.n >= GOAL ? ' · target tercapai!' : ''}</span></a>
      <a class="tile" href="#kartu" style="--c:var(--rose)"><span class="t-ic"><svg><use href="#i-cards"/></svg></span><b>${due}</b><span class="l">kartu rumus jatuh tempo</span></a>
      <a class="tile" href="#baca" style="--c:var(--sun-ink)"><span class="t-ic"><svg><use href="#i-read"/></svg></span><b${lr.has ? '' : ' class="txt"'}>${lr.has ? esc(lr.book.short) + ' <small>hal. ' + lr.page + '</small>' : 'Ruang baca'}</b><span class="l">${lr.has ? 'lanjut dari halaman terakhir' : 'buka PDF Mankiw/Pindyck'} · ${Reader.bmCount()} bookmark</span></a>
      <div class="tile" style="--c:var(--violet)"><span class="t-ic"><svg><use href="#i-timer"/></svg></span><b${daysLeft == null || daysLeft <= 0 ? ' class="txt"' : ''}>${daysLeft == null ? 'Hitung mundur OSN' : daysLeft > 0 ? daysLeft + ' <small>hari lagi</small>' : daysLeft === 0 ? 'Hari ini!' : 'Sudah lewat'}</b><span class="l"><label class="sr" for="osn-date">Tanggal OSN</label><input type="date" id="osn-date" value="${osn || ''}" title="Atur tanggal lomba"></span></div>`;
    $('#osn-date').addEventListener('change', (e) => { try { if (e.target.value) localStorage.setItem('osnlab.osnDate', e.target.value); else localStorage.removeItem('osnlab.osnDate'); } catch (er) { /* abaikan */ } renderBeranda(); });
    // jebakan hari ini (berganti tiap hari)
    const traps = TOPICS.flatMap((t) => t.trap.map((x) => [t, x]));
    const [tt, tx] = traps[dayNum() % traps.length];
    $('#home-tip').innerHTML = `<p class="eyebrow"><svg><use href="#i-spark"/></svg>Jebakan hari ini</p><p class="big">${tx}</p><div class="row"><span class="chip" style="cursor:default"><span class="dot" style="--c:var(--${tt.grp === 'Mikro' ? 'brand' : tt.grp === 'Makro' ? 'violet' : 'mint'})"></span>${tt.t}</span><button class="btn" id="tip-go">Latihan topik ini →</button></div>`;
    $('#tip-go').addEventListener('click', () => { lat.topic = tt.id; lat.cur = null; go('latihan'); });
    const weak = TOPICS.filter((t) => S.stats[t.id] && S.stats[t.id].n >= 3).sort((a, b) => acc(a.id) - acc(b.id)).slice(0, 4);
    const fresh = TOPICS.filter((t) => !S.stats[t.id]).slice(0, 6 - weak.length);
    $('#home-weak').innerHTML = `<h2>Fokus berikutnya</h2><p class="muted small" style="margin-top:4px">${weak.length ? 'Topik dengan akurasi terendah, lalu topik yang belum disentuh.' : 'Belum ada data latihan. Coba mulai dari topik ini:'}</p><div class="chips">${[...weak.map((t) => [t, pct(acc(t.id))]), ...fresh.map((t) => [t, 'baru'])].map(([t, v]) => `<button class="chip" data-t="${t.id}"><span class="dot" style="--c:var(--${t.grp === 'Mikro' ? 'brand' : t.grp === 'Makro' ? 'violet' : 'mint'})"></span>${t.t}<small>${v}</small></button>`).join('')}</div>`;
    $$('#home-weak .chip').forEach((b) => b.addEventListener('click', () => { curTopic = b.dataset.t; go('materi'); }));
  }

  /* ---------- Perayaan kecil ---------- */
  const CONF = ['#3b5bfd', '#ff6a3d', '#ffbf2e', '#0ea875', '#7c5cff', '#e8395a'];
  function celebrate(el, n = 40) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = el ? el.getBoundingClientRect() : { left: innerWidth / 2 - 1, top: innerHeight / 3, width: 2, height: 2 };
    const cx = r.left + r.width / 2, cy = r.top + Math.min(r.height / 2, 120);
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i'); p.className = 'confetti';
      p.style.background = CONF[i % CONF.length];
      if (i % 3 === 0) p.style.borderRadius = '50%';
      document.body.appendChild(p);
      const ang = Math.random() * Math.PI * 2, sp = 120 + Math.random() * 260;
      const dx = Math.cos(ang) * sp, dy = Math.sin(ang) * sp - 160;
      p.animate([
        { transform: `translate(${cx}px, ${cy}px) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${cx + dx}px, ${cy + dy + 260}px) rotate(${Math.random() * 720 - 360}deg)`, opacity: 0 },
      ], { duration: 900 + Math.random() * 700, easing: 'cubic-bezier(.15,.6,.35,1)' }).onfinish = () => p.remove();
    }
  }

  /* ---------- Navigasi & tema ---------- */
  document.addEventListener('click', (e) => {
    const r = e.target.closest('[data-read]');
    if (r) { const [b, p] = r.dataset.read.split(':'); Reader.open(b, +p); }
  });
  $('#more-btn').addEventListener('click', () => { const sh = $('#more-sheet'); sh.hidden = !sh.hidden; $('#more-btn').setAttribute('aria-expanded', String(!sh.hidden)); });
  $('#more-sheet').addEventListener('click', (e) => { if (e.target.id === 'more-sheet') { e.currentTarget.hidden = true; $('#more-btn').setAttribute('aria-expanded', 'false'); } });
  $$('.theme-btn').forEach((b) => b.addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    const next = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('osnlab.theme', next); } catch (er) { /* abaikan */ }
  }));

  /* ---------- Event statis ---------- */
  $('#topic-select').addEventListener('change', (e) => { curTopic = e.target.value; renderMateri(); });
  $('#lat-topic').addEventListener('change', (e) => { lat.topic = e.target.value; nextLat(); });
  $$('#lat-mode button').forEach((b) => b.addEventListener('click', () => { lat.mode = b.dataset.m; $$('#lat-mode button').forEach((x) => x.setAttribute('aria-pressed', x === b)); nextLat(); }));
  $('#lat-skip').addEventListener('click', nextLat);
  $('#k-topic').addEventListener('change', (e) => { K.topic = e.target.value; paintKartu(true); });

  window.OSN = { go };
  route();
})();
