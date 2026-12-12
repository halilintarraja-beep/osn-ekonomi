/* ===== Mesin soal hitungan acak =====
   Setiap generator mengembalikan:
   { q: html soal, ans: angka (atau null bila pilihan ganda), choices?: [..], a?: idx,
     unit?: string, tol?: toleransi absolut, steps: [langkah...] } */

const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rnd = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
function fmt(x, d = 2) {
  if (!isFinite(x)) return '∞';
  const r = Math.round(x * 10 ** d) / 10 ** d;
  return (Object.is(r, -0) ? 0 : r).toLocaleString('id-ID', { maximumFractionDigits: d });
}
const rp = (x, d = 0) => 'Rp' + fmt(x, d);
// Ekspresi linear: expr([[120,''],[-2,'P']]) -> "120 − 2P"
function expr(terms) {
  let s = '';
  for (const [c, v] of terms) {
    if (c === 0) continue;
    const neg = c < 0, abs = Math.abs(c);
    const coef = v && abs === 1 ? '' : fmt(abs, 4);
    const body = coef + v;
    if (!s) s = (neg ? '−' : '') + body;
    else s += (neg ? ' − ' : ' + ') + body;
  }
  return s || '0';
}
const sgn = (x) => (x < 0 ? '− ' + fmt(-x, 4) : '+ ' + fmt(x, 4));

const GENS = [];
function G(id, topic, name, fn) { GENS.push({ id, topic, name, fn }); }

/* ---------- Permintaan-penawaran & kebijakan ---------- */
function marketLin() {
  const b = ri(1, 4), d = ri(1, 4), P0 = ri(8, 30), Q0 = ri(4, 12) * 10;
  return { b, d, P0, Q0, a: Q0 + b * P0, k: Q0 - d * P0 };
}
G('keseimbangan', 'sd', 'Keseimbangan pasar', () => {
  const m = marketLin();
  const ask = pick(['P', 'Q']);
  return {
    q: `Permintaan Q<sub>d</sub> = ${expr([[m.a, ''], [-m.b, 'P']])} dan penawaran Q<sub>s</sub> = ${expr([[m.k, ''], [m.d, 'P']])}. Berapa ${ask === 'P' ? 'harga' : 'jumlah'} keseimbangan?`,
    ans: ask === 'P' ? m.P0 : m.Q0,
    steps: [
      `Samakan Q<sub>d</sub> = Q<sub>s</sub>: ${expr([[m.a, ''], [-m.b, 'P']])} = ${expr([[m.k, ''], [m.d, 'P']])}`,
      `${fmt(m.a - m.k)} = ${m.b + m.d}P → P* = ${fmt(m.P0)}`,
      `Q* = ${m.a} − ${m.b}·${fmt(m.P0)} = ${fmt(m.Q0)}`,
    ],
  };
});

G('pajak', 'kebijakan', 'Pajak per unit', () => {
  const m = marketLin(), t = ri(2, 8), sh = m.d / (m.b + m.d);
  const Pb = m.P0 + t * sh, Ps = Pb - t, Qt = m.Q0 - m.b * t * sh;
  const asks = {
    Pb: ['berapa harga yang dibayar konsumen?', Pb, `Harga konsumen P<sub>b</sub> = ${fmt(Pb)}`],
    Ps: ['berapa harga yang diterima produsen?', Ps, `Harga produsen P<sub>s</sub> = ${fmt(Ps)}`],
    rev: ['berapa total penerimaan pajak pemerintah?', t * Qt, `Penerimaan pajak = t × Q<sub>t</sub> = ${t} × ${fmt(Qt)} = ${fmt(t * Qt)}`],
    dwl: ['berapa deadweight loss (DWL)?', 0.5 * t * (m.Q0 - Qt), `DWL = ½ × t × (Q* − Q<sub>t</sub>) = ½ × ${t} × ${fmt(m.Q0 - Qt)} = ${fmt(0.5 * t * (m.Q0 - Qt))}`],
    beban: ['berapa beban pajak per unit yang ditanggung konsumen?', Pb - m.P0, `Beban konsumen = P<sub>b</sub> − P* = ${fmt(Pb)} − ${m.P0} = ${fmt(Pb - m.P0)} (porsi d/(b+d) = ${fmt(sh * 100)}%)`],
  };
  const key = pick(Object.keys(asks)), [txt, ans, last] = asks[key];
  return {
    q: `Q<sub>d</sub> = ${expr([[m.a, ''], [-m.b, 'P']])} dan Q<sub>s</sub> = ${expr([[m.k, ''], [m.d, 'P']])}. Pemerintah mengenakan pajak spesifik ${t} per unit kepada produsen. Setelah pajak, ${txt}`,
    ans,
    steps: [
      `Keseimbangan awal: P* = ${m.P0}, Q* = ${m.Q0}.`,
      `Produsen menerima P<sub>s</sub> = P<sub>b</sub> − ${t}. Samakan Q<sub>d</sub>(P<sub>b</sub>) = Q<sub>s</sub>(P<sub>b</sub> − ${t}): ${m.a} − ${m.b}P<sub>b</sub> = ${expr([[m.k - m.d * t, ''], [m.d, 'P']])}<sub>b</sub>`,
      `P<sub>b</sub> = ${fmt(m.a - m.k + m.d * t)}/${m.b + m.d} = ${fmt(Pb)}; P<sub>s</sub> = ${fmt(Ps)}; Q<sub>t</sub> = ${fmt(Qt)}`,
      last,
    ],
  };
});

G('subsidi', 'kebijakan', 'Subsidi per unit', () => {
  const m = marketLin(), s = ri(2, 6), sh = m.d / (m.b + m.d);
  const Pb = m.P0 - s * sh, Ps = Pb + s, Qs = m.Q0 + m.b * s * sh;
  const key = pick(['Pb', 'cost', 'dwl']);
  const map = {
    Pb: ['berapa harga yang dibayar konsumen?', Pb, `P<sub>b</sub> = ${fmt(Pb)}`],
    cost: ['berapa total biaya subsidi pemerintah?', s * Qs, `Biaya subsidi = s × Q = ${s} × ${fmt(Qs)} = ${fmt(s * Qs)}`],
    dwl: ['berapa deadweight loss akibat subsidi?', 0.5 * s * (Qs - m.Q0), `DWL = ½ × s × (Q<sub>s</sub> − Q*) = ½ × ${s} × ${fmt(Qs - m.Q0)} = ${fmt(0.5 * s * (Qs - m.Q0))}`],
  };
  const [txt, ans, last] = map[key];
  return {
    q: `Q<sub>d</sub> = ${expr([[m.a, ''], [-m.b, 'P']])}, Q<sub>s</sub> = ${expr([[m.k, ''], [m.d, 'P']])}. Pemerintah memberi subsidi ${s} per unit kepada produsen. ${txt[0].toUpperCase() + txt.slice(1)}`,
    ans,
    steps: [
      `Awal: P* = ${m.P0}, Q* = ${m.Q0}. Dengan subsidi P<sub>s</sub> = P<sub>b</sub> + ${s}.`,
      `${m.a} − ${m.b}P<sub>b</sub> = ${expr([[m.k + m.d * s, ''], [m.d, 'P']])}<sub>b</sub> → P<sub>b</sub> = ${fmt(Pb)}, P<sub>s</sub> = ${fmt(Ps)}, Q = ${fmt(Qs)}`,
      last,
    ],
  };
});

G('hargamaks', 'kebijakan', 'Harga maksimum / minimum', () => {
  const m = marketLin(), floor = Math.random() < 0.5, gap = ri(2, Math.min(6, m.P0 - 3));
  const P = floor ? m.P0 + gap : m.P0 - gap;
  const Qd = m.a - m.b * P, Qs = m.k + m.d * P;
  return {
    q: `Q<sub>d</sub> = ${expr([[m.a, ''], [-m.b, 'P']])}, Q<sub>s</sub> = ${expr([[m.k, ''], [m.d, 'P']])}. Pemerintah menetapkan harga ${floor ? 'minimum (floor price)' : 'maksimum (ceiling price)'} sebesar ${P}. Berapa besar ${floor ? 'kelebihan penawaran (surplus)' : 'kelebihan permintaan (shortage)'}?`,
    ans: Math.abs(Qd - Qs),
    steps: [
      `Keseimbangan bebas: P* = ${m.P0}. Harga ${P} ${floor ? 'di atas' : 'di bawah'} P*, jadi kebijakan mengikat.`,
      `Q<sub>d</sub>(${P}) = ${fmt(Qd)}; Q<sub>s</sub>(${P}) = ${fmt(Qs)}`,
      `${floor ? 'Surplus = Q<sub>s</sub> − Q<sub>d</sub>' : 'Shortage = Q<sub>d</sub> − Q<sub>s</sub>'} = ${fmt(Math.abs(Qd - Qs))} (= (b + d) × selisih harga = ${m.b + m.d} × ${gap})`,
    ],
  };
});

G('tarif', 'perdagangan', 'Tarif impor negara kecil', () => {
  const m = marketLin(), Pw = m.P0 - ri(4, Math.min(8, m.P0 - 2)), t = ri(1, Math.max(1, m.P0 - Pw - 1));
  const M0 = (m.a - m.b * Pw) - (m.k + m.d * Pw), P1 = Pw + t;
  const M1 = (m.a - m.b * P1) - (m.k + m.d * P1);
  const key = pick(['imp', 'rev', 'dwl']);
  const map = {
    imp: ['berapa volume impor setelah tarif?', M1, `Impor = Q<sub>d</sub> − Q<sub>s</sub> = ${fmt(M1)}`],
    rev: ['berapa penerimaan tarif pemerintah?', t * M1, `Penerimaan = t × impor = ${t} × ${fmt(M1)} = ${fmt(t * M1)}`],
    dwl: ['berapa total deadweight loss?', 0.5 * t * t * (m.b + m.d), `DWL = ½·t·ΔQ<sub>s</sub> + ½·t·ΔQ<sub>d</sub> = ½·${t}·${m.d * t} + ½·${t}·${m.b * t} = ${fmt(0.5 * t * t * (m.b + m.d))}`],
  };
  const [txt, ans, last] = map[key];
  return {
    q: `Negara kecil dengan Q<sub>d</sub> = ${expr([[m.a, ''], [-m.b, 'P']])} dan Q<sub>s</sub> = ${expr([[m.k, ''], [m.d, 'P']])} membuka perdagangan pada harga dunia ${Pw}. Pemerintah lalu mengenakan tarif ${t} per unit. ${txt[0].toUpperCase() + txt.slice(1)}`,
    ans,
    steps: [
      `Pada P<sub>w</sub> = ${Pw}: Q<sub>d</sub> = ${fmt(m.a - m.b * Pw)}, Q<sub>s</sub> = ${fmt(m.k + m.d * Pw)}, impor = ${fmt(M0)}.`,
      `Negara kecil tidak memengaruhi harga dunia, jadi harga domestik naik penuh menjadi ${P1}.`,
      `Pada P = ${P1}: Q<sub>d</sub> = ${fmt(m.a - m.b * P1)}, Q<sub>s</sub> = ${fmt(m.k + m.d * P1)}.`,
      last,
    ],
  };
});

/* ---------- Elastisitas ---------- */
G('elastisitas-titik', 'elastisitas', 'Elastisitas titik', () => {
  const b = ri(1, 6), a = b * ri(10, 30), P = ri(2, Math.floor(a / b) - 2), Q = a - b * P;
  const kind = pick(['point', 'tr']);
  if (kind === 'tr') return {
    q: `Fungsi permintaan Q = ${expr([[a, ''], [-b, 'P']])}. Pada harga berapa penerimaan total (TR) maksimum?`,
    ans: a / (2 * b),
    steps: [`TR = P·Q = ${a}P − ${b}P²`, `dTR/dP = ${a} − ${2 * b}P = 0 → P = ${fmt(a / (2 * b))}`, `Di titik ini |ε| = 1 (titik tengah kurva permintaan linear).`],
  };
  const e = -b * P / Q;
  return {
    q: `Fungsi permintaan Q = ${expr([[a, ''], [-b, 'P']])}. Hitung elastisitas harga permintaan pada P = ${P}. (Tulis dengan tanda negatif.)`,
    ans: e,
    steps: [`Q(${P}) = ${a} − ${b}·${P} = ${Q}`, `ε = (dQ/dP)·(P/Q) = −${b} × ${P}/${Q} = ${fmt(e, 3)}`, Math.abs(e) > 1 ? 'Elastis: menurunkan harga menaikkan TR.' : Math.abs(e) < 1 ? 'Inelastis: menaikkan harga menaikkan TR.' : 'Uniter.'],
  };
});

G('elastisitas-busur', 'elastisitas', 'Elastisitas busur (midpoint)', () => {
  const type = pick(['harga', 'pendapatan', 'silang']);
  const x1 = ri(4, 12) * (type === 'pendapatan' ? 1000 : 1), x2 = x1 + ri(1, 6) * (type === 'pendapatan' ? 1000 : 1);
  const q1 = ri(20, 80), q2 = Math.max(2, q1 + (type === 'harga' ? -ri(4, 25) : pick([-1, 1]) * ri(4, 25)));
  const dq = (q2 - q1) / ((q1 + q2) / 2), dx = (x2 - x1) / ((x1 + x2) / 2), e = dq / dx;
  const lab = { harga: ['harga barang', 'harga'], pendapatan: ['pendapatan konsumen', 'pendapatan'], silang: ['harga barang Y', 'silang'] }[type];
  let note = '';
  if (type === 'pendapatan') note = e < 0 ? 'Negatif → barang inferior.' : e > 1 ? '> 1 → barang mewah (luxury).' : '0–1 → barang normal (kebutuhan).';
  if (type === 'silang') note = e > 0 ? 'Positif → X dan Y substitusi.' : 'Negatif → X dan Y komplementer.';
  if (type === 'harga') note = Math.abs(e) > 1 ? 'Elastis.' : 'Inelastis.';
  return {
    q: `Ketika ${lab[0]} berubah dari ${fmt(x1)} menjadi ${fmt(x2)}, jumlah barang X yang diminta berubah dari ${q1} menjadi ${q2}. Dengan metode titik tengah (midpoint), berapa elastisitas ${lab[1]}?`,
    ans: e, tol: 0.011,
    steps: [`%ΔQ = (${q2} − ${q1}) / ${fmt((q1 + q2) / 2)} = ${fmt(dq * 100)}%`, `%Δ${type === 'pendapatan' ? 'I' : 'P'} = (${fmt(x2)} − ${fmt(x1)}) / ${fmt((x1 + x2) / 2)} = ${fmt(dx * 100)}%`, `E = ${fmt(dq * 100)} / ${fmt(dx * 100)} = ${fmt(e, 3)}. ${note}`],
  };
});

/* ---------- Konsumen ---------- */
G('cobb-douglas', 'konsumen', 'Permintaan Cobb-Douglas', () => {
  const al = ri(1, 3), be = ri(1, 3), Px = ri(1, 8), Py = ri(1, 8), I = ri(6, 30) * 10;
  const ask = pick(['x', 'y']);
  const x = al / (al + be) * I / Px, y = be / (al + be) * I / Py;
  return {
    q: `Utilitas U = x${al > 1 ? '<sup>' + al + '</sup>' : ''}y${be > 1 ? '<sup>' + be + '</sup>' : ''}. Pendapatan ${I}, P<sub>x</sub> = ${Px}, P<sub>y</sub> = ${Py}. Berapa jumlah ${ask} yang optimal?`,
    ans: ask === 'x' ? x : y,
    steps: [`Syarat optimum: MRS = MU<sub>x</sub>/MU<sub>y</sub> = ${al}y/(${be}x) = P<sub>x</sub>/P<sub>y</sub> = ${Px}/${Py}`, `Untuk Cobb-Douglas, porsi belanja x = ${al}/${al + be}, porsi y = ${be}/${al + be}.`, `x* = (${al}/${al + be})·${I}/${Px} = ${fmt(x)}; y* = (${be}/${al + be})·${I}/${Py} = ${fmt(y)}`],
  };
});

G('komplemen', 'konsumen', 'Komplementer sempurna', () => {
  const k = ri(1, 4), Px = ri(1, 6), Py = ri(1, 6), I = ri(5, 30) * 10;
  const y = I / (k * Px + Py), x = k * y;
  const ask = pick(['x', 'y']);
  return {
    q: `U = min(x, ${k === 1 ? '' : k}y). Pendapatan ${I}, P<sub>x</sub> = ${Px}, P<sub>y</sub> = ${Py}. Berapa ${ask} optimal?`,
    ans: ask === 'x' ? x : y,
    steps: [`Optimum di sudut kurva: x = ${k}y.`, `Anggaran: ${Px}x + ${Py}y = ${I} → ${Px}·${k}y + ${Py}y = ${I} → y = ${I}/${k * Px + Py} = ${fmt(y)}`, `x = ${k}y = ${fmt(x)}`],
  };
});

G('risiko', 'risiko', 'Premi risiko (utilitas harapan)', () => {
  const r1 = ri(2, 8), r2 = r1 + ri(2, 8), p = pick([0.25, 0.5, 0.75]);
  const W1 = r1 * r1 * 100, W2 = r2 * r2 * 100;
  const EU = p * Math.sqrt(W1) + (1 - p) * Math.sqrt(W2), CE = EU * EU, EW = p * W1 + (1 - p) * W2;
  const ask = pick(['ce', 'rp']);
  return {
    q: `Utilitas Budi U(W) = √W (W dalam ribu rupiah). Ia memegang aset yang bernilai ${W1} dengan peluang ${p} dan ${W2} dengan peluang ${1 - p}. Berapa ${ask === 'ce' ? 'certainty equivalent' : 'premi risiko'}-nya?`,
    ans: ask === 'ce' ? CE : EW - CE,
    steps: [`E[W] = ${p}·${W1} + ${1 - p}·${W2} = ${fmt(EW)}`, `E[U] = ${p}·${fmt(Math.sqrt(W1))} + ${1 - p}·${fmt(Math.sqrt(W2))} = ${fmt(EU)}`, `CE: √CE = ${fmt(EU)} → CE = ${fmt(CE)}`, `Premi risiko = E[W] − CE = ${fmt(EW - CE)}`],
  };
});

/* ---------- Produksi & biaya ---------- */
G('biaya-kubik', 'kompetitif', 'Titik tutup usaha (shutdown)', () => {
  const k = 2 * ri(2, 8), m = k * k / 4 + ri(5, 40), F = ri(5, 40) * 10;
  const qmin = k / 2, avcMin = m - k * k / 4;
  return {
    q: `Perusahaan persaingan sempurna memiliki TC = q³ − ${k}q² + ${m}q + ${F}. Di bawah harga berapa perusahaan sebaiknya menutup usaha sementara (shutdown)?`,
    ans: avcMin,
    steps: [`Shutdown jika P < min AVC. AVC = VC/q = q² − ${k}q + ${m}`, `dAVC/dq = 2q − ${k} = 0 → q = ${qmin}`, `min AVC = ${qmin}² − ${k}·${qmin} + ${m} = ${fmt(avcMin)}`, `(Cek: MC = 3q² − ${2 * k}q + ${m} juga bernilai ${fmt(3 * qmin * qmin - 2 * k * qmin + m)} di q = ${qmin}, karena MC memotong AVC di titik minimumnya.)`],
  };
});

G('kompetitif-kuadrat', 'kompetitif', 'Output & keseimbangan jangka panjang', () => {
  const e = ri(1, 4), s = ri(2, 10), F = e * s * s, c = ri(2, 20);
  const kind = pick(['q', 'lr', 'profit', 'supply']);
  const minATC = c + 2 * Math.sqrt(e * F);
  if (kind === 'lr') return {
    q: `Setiap perusahaan di industri persaingan sempurna memiliki TC = ${F} + ${c}q + ${e === 1 ? '' : e}q². Dengan free entry, berapa harga keseimbangan jangka panjang?`,
    ans: minATC,
    steps: [`Jangka panjang: P = min ATC (laba ekonomi nol).`, `ATC = ${F}/q + ${c} + ${e}q; dATC/dq = −${F}/q² + ${e} = 0 → q = √(${F}/${e}) = ${s}`, `min ATC = ${F}/${s} + ${c} + ${e}·${s} = ${fmt(minATC)}`],
  };
  const P = c + 2 * e * ri(2, 3 * s);
  const q = (P - c) / (2 * e);
  if (kind === 'supply') {
    const N = ri(10, 100);
    return {
      q: `Ada ${N} perusahaan identik dengan TC = ${F} + ${c}q + ${e === 1 ? '' : e}q². Berapa penawaran pasar pada harga ${P}? (Anggap P di atas min AVC.)`,
      ans: N * q,
      steps: [`Kurva penawaran perusahaan: P = MC = ${c} + ${2 * e}q → q = (P − ${c})/${2 * e}`, `Pada P = ${P}: q = ${fmt(q)}`, `Q pasar = ${N} × ${fmt(q)} = ${fmt(N * q)}`],
    };
  }
  const prof = P * q - (F + c * q + e * q * q);
  return {
    q: `Perusahaan dengan TC = ${F} + ${c}q + ${e === 1 ? '' : e}q² menghadapi harga pasar ${P}. Berapa ${kind === 'q' ? 'output yang memaksimalkan laba' : 'laba (atau rugi, beri tanda negatif) maksimum'}?`,
    ans: kind === 'q' ? q : prof,
    steps: [`P = MC: ${P} = ${c} + ${2 * e}q → q = ${fmt(q)}`, `TR = ${P}·${fmt(q)} = ${fmt(P * q)}; TC = ${fmt(F + c * q + e * q * q)}`, `π = ${fmt(prof)}`],
  };
});

G('ongkos-produksi', 'produksi', 'Kombinasi input biaya minimum', () => {
  const al = pick([0.25, 0.5, 0.75]), be = 1 - al, w = ri(2, 10), r = ri(2, 10), C = ri(10, 50) * 20;
  const L = be * C / w, K = al * C / r;
  const ask = pick(['L', 'K']);
  return {
    q: `Fungsi produksi Q = K<sup>${al}</sup>L<sup>${be}</sup>. Upah w = ${w}, sewa modal r = ${r}, dan anggaran biaya ${C}. Berapa ${ask === 'L' ? 'tenaga kerja' : 'modal'} yang memaksimalkan output?`,
    ans: ask === 'L' ? L : K,
    steps: [`Syarat: MRTS = MP<sub>L</sub>/MP<sub>K</sub> = (${be}K)/(${al}L) = w/r = ${w}/${r}`, `Untuk Cobb-Douglas dengan α + β = 1, porsi biaya tenaga kerja = ${be}, modal = ${al}.`, `L = ${be}·${C}/${w} = ${fmt(L)}; K = ${al}·${C}/${r} = ${fmt(K)}`],
  };
});

/* ---------- Monopoli ---------- */
G('monopoli', 'monopoli', 'Monopoli linear', () => {
  const b = pick([0.5, 1, 2, 4]), Qm = ri(5, 30), c = ri(2, 30), a = c + 2 * b * Qm, F = ri(0, 10) * 10;
  const P = a - b * Qm, Qc = (a - c) / b;
  const key = pick(['Q', 'P', 'pi', 'dwl', 'lerner']);
  const map = {
    Q: ['output yang memaksimalkan laba', Qm, `Q<sub>m</sub> = ${Qm}`],
    P: ['harga monopoli', P, `P = ${a} − ${b}·${Qm} = ${fmt(P)}`],
    pi: ['laba monopoli', (P - c) * Qm - F, `π = (P − MC)Q − FC = (${fmt(P)} − ${c})·${Qm} − ${F} = ${fmt((P - c) * Qm - F)}`],
    dwl: ['deadweight loss dibanding pasar kompetitif', 0.5 * (P - c) * (Qc - Qm), `Q kompetitif (P = MC) = ${fmt(Qc)}. DWL = ½(P − MC)(Q<sub>c</sub> − Q<sub>m</sub>) = ½·${fmt(P - c)}·${fmt(Qc - Qm)} = ${fmt(0.5 * (P - c) * (Qc - Qm))}`],
    lerner: ['Indeks Lerner (dalam desimal)', (P - c) / P, `L = (P − MC)/P = ${fmt(P - c)}/${fmt(P)} = ${fmt((P - c) / P, 3)}`],
  };
  const [txt, ans, last] = map[key];
  return {
    q: `Monopolis menghadapi permintaan P = ${expr([[a, ''], [-b, 'Q']])} dengan TC = ${F ? F + ' + ' : ''}${c}Q. Hitung ${txt}.`,
    ans, tol: key === 'lerner' ? 0.006 : undefined,
    steps: [`TR = ${a}Q − ${b}Q² → MR = ${expr([[a, ''], [-2 * b, 'Q']])}`, `MR = MC: ${expr([[a, ''], [-2 * b, 'Q']])} = ${c} → Q = ${Qm}`, `P = ${fmt(P)}`, last],
  };
});

G('lerner', 'monopoli', 'Markup dari elastisitas', () => {
  const E = pick([1.25, 1.5, 2, 2.5, 3, 4, 5]), MC = ri(2, 20) * 5;
  const P = MC / (1 - 1 / E);
  return {
    q: `Monopolis memiliki MC konstan ${MC} dan elastisitas harga permintaan di titik optimum ε = −${fmt(E)}. Berapa harga yang memaksimalkan laba?`,
    ans: P,
    steps: [`Aturan markup: P = MC / (1 + 1/ε) = ${MC} / (1 − 1/${fmt(E)})`, `= ${MC} / ${fmt(1 - 1 / E, 4)} = ${fmt(P)}`, `Indeks Lerner = 1/|ε| = ${fmt(1 / E, 3)}`],
  };
});

G('diskriminasi', 'monopoli', 'Diskriminasi harga tingkat 3', () => {
  const c = ri(2, 10), A1 = c + 2 * ri(5, 20), A2 = c + 2 * ri(3, 15), b1 = pick([1, 2]), b2 = pick([1, 2, 4]);
  // Pasar i: P = Ai − bi Qi
  const Q1 = (A1 - c) / (2 * b1), Q2 = (A2 - c) / (2 * b2), P1 = (A1 + c) / 2, P2 = (A2 + c) / 2;
  const pi = (P1 - c) * Q1 + (P2 - c) * Q2;
  const key = pick(['P1', 'P2', 'pi']);
  return {
    q: `Monopolis menjual di dua pasar terpisah: pasar 1 P<sub>1</sub> = ${expr([[A1, ''], [-b1, 'Q']])}<sub>1</sub> dan pasar 2 P<sub>2</sub> = ${expr([[A2, ''], [-b2, 'Q']])}<sub>2</sub>. MC konstan ${c}. Berapa ${key === 'pi' ? 'total laba (tanpa biaya tetap)' : 'harga di pasar ' + key[1]}?`,
    ans: key === 'P1' ? P1 : key === 'P2' ? P2 : pi,
    steps: [`Syarat: MR<sub>1</sub> = MR<sub>2</sub> = MC = ${c}`, `Pasar 1: ${A1} − ${2 * b1}Q<sub>1</sub> = ${c} → Q<sub>1</sub> = ${fmt(Q1)}, P<sub>1</sub> = ${fmt(P1)}`, `Pasar 2: ${A2} − ${2 * b2}Q<sub>2</sub> = ${c} → Q<sub>2</sub> = ${fmt(Q2)}, P<sub>2</sub> = ${fmt(P2)}`, `Laba = (${fmt(P1)} − ${c})·${fmt(Q1)} + (${fmt(P2)} − ${c})·${fmt(Q2)} = ${fmt(pi)}`],
  };
});

/* ---------- Oligopoli & teori permainan ---------- */
G('oligopoli', 'oligopoli', 'Cournot / Stackelberg / Bertrand', () => {
  const b = pick([1, 2]), c = ri(2, 30), unit = ri(2, 10), a = c + 12 * b * unit;
  const model = pick(['cournot', 'cournotP', 'cournotN', 'stackL', 'stackF', 'stackP', 'bertrand']);
  const inv = `P = ${expr([[a, ''], [-b, 'Q']])}`;
  const N = ri(3, 6);
  const d = {
    cournot: ['output setiap perusahaan dalam keseimbangan Cournot', (a - c) / (3 * b), ['Fungsi reaksi: q<sub>1</sub> = (a − c − b·q<sub>2</sub>)/(2b)', `Simetris: q = (a − c)/(3b) = ${a - c}/${3 * b} = ${fmt((a - c) / (3 * b))}`]],
    cournotP: ['harga pasar dalam keseimbangan Cournot', a - b * 2 * (a - c) / (3 * b), [`q tiap perusahaan = (a − c)/(3b) = ${fmt((a - c) / (3 * b))}`, `Q = ${fmt(2 * (a - c) / (3 * b))}; P = ${a} − ${b}·${fmt(2 * (a - c) / (3 * b))} = ${fmt(a - 2 * (a - c) / 3)}`]],
    cournotN: [`harga pasar jika ada ${N} perusahaan Cournot identik`, (a + N * c) / (N + 1), [`q<sub>i</sub> = (a − c)/((n + 1)b) = ${fmt((a - c) / ((N + 1) * b))}`, `P = (a + n·c)/(n + 1) = (${a} + ${N}·${c})/${N + 1} = ${fmt((a + N * c) / (N + 1))}`]],
    stackL: ['output perusahaan pemimpin (leader) Stackelberg', (a - c) / (2 * b), ['Follower: q<sub>2</sub> = (a − c − b·q<sub>1</sub>)/(2b)', `Leader memaksimalkan laba dengan memasukkan reaksi follower → q<sub>1</sub> = (a − c)/(2b) = ${fmt((a - c) / (2 * b))}`]],
    stackF: ['output perusahaan pengikut (follower) Stackelberg', (a - c) / (4 * b), [`q<sub>1</sub> = (a − c)/(2b) = ${fmt((a - c) / (2 * b))}`, `q<sub>2</sub> = (a − c − b·q<sub>1</sub>)/(2b) = (a − c)/(4b) = ${fmt((a - c) / (4 * b))}`]],
    stackP: ['harga pasar dalam model Stackelberg', a - b * 3 * (a - c) / (4 * b), [`Q = q<sub>1</sub> + q<sub>2</sub> = 3(a − c)/(4b) = ${fmt(3 * (a - c) / (4 * b))}`, `P = ${a} − ${b}·${fmt(3 * (a - c) / (4 * b))} = ${fmt(a - 3 * (a - c) / 4)}`]],
    bertrand: ['harga keseimbangan Bertrand (produk homogen)', c, ['Setiap perusahaan akan memotong harga sedikit di bawah pesaing selama P > MC.', `Keseimbangan: P = MC = ${c}`]],
  }[model];
  return { q: `Dua perusahaan identik menghadapi permintaan pasar ${inv} dengan MC konstan ${c}. Hitung ${d[0]}.`, ans: d[1], steps: d[2] };
});

G('cournot-asimetris', 'oligopoli', 'Cournot biaya berbeda', () => {
  const b = 1, c1 = ri(5, 20), c2 = c1 + ri(1, 10), a = c2 + 3 * ri(8, 30);
  const q1 = (a - 2 * c1 + c2) / (3 * b), q2 = (a - 2 * c2 + c1) / (3 * b);
  const ask = pick(['1', '2']);
  return {
    q: `Duopoli Cournot dengan permintaan P = ${a} − Q. MC perusahaan 1 = ${c1}, perusahaan 2 = ${c2}. Berapa output perusahaan ${ask}?`,
    ans: ask === '1' ? q1 : q2,
    steps: [`Reaksi 1: q<sub>1</sub> = (${a} − ${c1} − q<sub>2</sub>)/2; reaksi 2: q<sub>2</sub> = (${a} − ${c2} − q<sub>1</sub>)/2`, `Selesaikan: q<sub>1</sub> = (a − 2c<sub>1</sub> + c<sub>2</sub>)/3 = ${fmt(q1)}`, `q<sub>2</sub> = (a − 2c<sub>2</sub> + c<sub>1</sub>)/3 = ${fmt(q2)}`],
  };
});

G('nash', 'oligopoli', 'Keseimbangan Nash 2×2', () => {
  // Bangkitkan permainan dengan tepat satu NE strategi murni
  let A, B, ne;
  for (let tries = 0; tries < 500; tries++) {
    A = [[ri(0, 9), ri(0, 9)], [ri(0, 9), ri(0, 9)]];
    B = [[ri(0, 9), ri(0, 9)], [ri(0, 9), ri(0, 9)]];
    ne = [];
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      if (A[i][j] > A[1 - i][j] && B[i][j] > B[i][1 - j]) ne.push([i, j]);
    }
    if (ne.length === 1) break;
  }
  const rs = ['Atas', 'Bawah'], cs = ['Kiri', 'Kanan'];
  const cell = (i, j) => `(${A[i][j]}, ${B[i][j]})`;
  const tbl = `<div class="tblwrap"><table class="game"><tr><th></th><th>Kiri</th><th>Kanan</th></tr>${[0, 1].map((i) => `<tr><th>${rs[i]}</th><td>${cell(i, 0)}</td><td>${cell(i, 1)}</td></tr>`).join('')}</table></div>`;
  const choices = [], idx = {};
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { idx[i + '' + j] = choices.length; choices.push(`(${rs[i]}, ${cs[j]})`); }
  choices.push('Tidak ada keseimbangan Nash strategi murni');
  const [ni, nj] = ne[0];
  return {
    q: `Pemain 1 memilih baris, pemain 2 memilih kolom. Angka di sel adalah (payoff pemain 1, payoff pemain 2). Manakah keseimbangan Nash strategi murni?${tbl}`,
    ans: null, choices, a: idx[ni + '' + nj],
    steps: [
      `Respons terbaik pemain 1: jika Kiri → ${A[0][0] >= A[1][0] ? 'Atas' : 'Bawah'}; jika Kanan → ${A[0][1] >= A[1][1] ? 'Atas' : 'Bawah'}.`,
      `Respons terbaik pemain 2: jika Atas → ${B[0][0] >= B[0][1] ? 'Kiri' : 'Kanan'}; jika Bawah → ${B[1][0] >= B[1][1] ? 'Kiri' : 'Kanan'}.`,
      `Sel yang merupakan respons terbaik bagi keduanya: (${rs[ni]}, ${cs[nj]}) dengan payoff ${cell(ni, nj)}.`,
    ],
  };
});

/* ---------- Pasar input ---------- */
G('monopsoni', 'input', 'Monopsoni tenaga kerja', () => {
  const d = pick([0.1, 0.2, 0.5, 1]), b = pick([0.05, 0.1, 0.25, 0.5, 1]);
  const Lm = ri(2, 12) * 10, c = ri(2, 20), a = c + (b + 2 * d) * Lm;
  const wm = c + d * Lm, Lc = (a - c) / (b + d), wc = c + d * Lc;
  const key = pick(['L', 'w', 'Lc']);
  return {
    q: `Satu-satunya pemberi kerja di sebuah kota menghadapi penawaran tenaga kerja w = ${c} + ${fmt(d)}L dan nilai produk marjinal VMP<sub>L</sub> = ${fmt(a, 2)} − ${fmt(b)}L. ${key === 'Lc' ? 'Jika pasar tenaga kerja kompetitif, berapa L keseimbangan?' : 'Berapa ' + (key === 'L' ? 'jumlah tenaga kerja' : 'upah') + ' yang dipilih monopsonis?'}`,
    ans: key === 'L' ? Lm : key === 'w' ? wm : Lc,
    steps: key === 'Lc' ? [`Kompetitif: w = VMP<sub>L</sub> → ${c} + ${fmt(d)}L = ${fmt(a)} − ${fmt(b)}L`, `L = ${fmt(a - c)}/${fmt(b + d)} = ${fmt(Lc)}, w = ${fmt(wc)}`] : [
      `Total biaya tenaga kerja = wL = ${c}L + ${fmt(d)}L² → ME<sub>L</sub> = ${c} + ${fmt(2 * d)}L`,
      `ME<sub>L</sub> = VMP<sub>L</sub>: ${c} + ${fmt(2 * d)}L = ${fmt(a)} − ${fmt(b)}L → L = ${fmt(Lm)}`,
      `Upah dibaca dari kurva penawaran: w = ${c} + ${fmt(d)}·${fmt(Lm)} = ${fmt(wm)}`,
    ],
  };
});

G('gini', 'input', 'Koefisien Gini dari kuintil', () => {
  let s;
  do { s = [ri(3, 9), ri(8, 13), ri(12, 18), ri(18, 25)]; s.push(100 - s.reduce((x, y) => x + y, 0)); } while (s[4] <= s[3]);
  let cum = 0, prev = 0, sum = 0; const cumArr = [];
  for (const v of s) { cum += v / 100; sum += 0.2 * (cum + prev); cumArr.push(fmt(cum, 2)); prev = cum; }
  const g = 1 - sum;
  return {
    q: `Pangsa pendapatan lima kelompok penduduk (20% termiskin sampai 20% terkaya) adalah ${s.join('%, ')}%. Dengan pendekatan trapesium pada kurva Lorenz, berapa koefisien Gini? (3 desimal)`,
    ans: g, tol: 0.005,
    steps: [`Pangsa kumulatif Y<sub>k</sub>: ${cumArr.join('; ')}`, `G = 1 − Σ (X<sub>k</sub> − X<sub>k−1</sub>)(Y<sub>k</sub> + Y<sub>k−1</sub>), dengan X<sub>k</sub> − X<sub>k−1</sub> = 0,2`, `Σ = ${fmt(sum, 4)} → G = ${fmt(g, 3)}`],
  };
});

/* ---------- Eksternalitas & barang publik ---------- */
G('eksternalitas', 'kegagalan', 'Eksternalitas negatif & pajak Pigou', () => {
  const b = ri(1, 3), d = ri(1, 3), Qs = ri(5, 20), e = ri(2, 10) * (b + d) / (b + d);
  const c = ri(5, 20), a = c + e + (b + d) * Qs, Qm = (a - c) / (b + d);
  const key = pick(['Qm', 'Qs', 'tax', 'dwl']);
  const map = { Qm: ['output pasar (tanpa intervensi)', Qm], Qs: ['output yang optimal secara sosial', Qs], tax: ['pajak Pigou per unit yang efisien', e], dwl: ['deadweight loss pasar tanpa intervensi', 0.5 * e * (Qm - Qs)] };
  return {
    q: `Manfaat marjinal (permintaan) MB = ${expr([[a, ''], [-b, 'Q']])}, biaya marjinal privat MPC = ${expr([[c, ''], [d, 'Q']])}, dan setiap unit menimbulkan biaya eksternal MEC = ${e}. Hitung ${map[key][0]}.`,
    ans: map[key][1],
    steps: [`Pasar: MB = MPC → ${a} − ${b}Q = ${c} + ${d}Q → Q<sub>m</sub> = ${fmt(Qm)}`, `Sosial: MB = MSC = MPC + MEC = ${expr([[c + e, ''], [d, 'Q']])} → Q* = ${fmt(Qs)}`, `Pajak Pigou = MEC pada Q* = ${e}`, `DWL = ½ × MEC × (Q<sub>m</sub> − Q*) = ½·${e}·${fmt(Qm - Qs)} = ${fmt(0.5 * e * (Qm - Qs))}`],
  };
});

G('barang-publik', 'kegagalan', 'Penyediaan barang publik (Samuelson)', () => {
  let n, as, bs, MC, Q;
  for (let t = 0; t < 200; t++) {
    n = pick([2, 3]); as = []; bs = [];
    for (let i = 0; i < n; i++) { as.push(ri(2, 12) * 10); bs.push(pick([0.5, 1, 2])); }
    const A = as.reduce((x, y) => x + y, 0), B = bs.reduce((x, y) => x + y, 0);
    MC = ri(2, Math.floor(A / 20)) * 10; Q = (A - MC) / B;
    if (Q > 0 && as.every((a, i) => a - bs[i] * Q > 0)) break;
  }
  const A = as.reduce((x, y) => x + y, 0), B = bs.reduce((x, y) => x + y, 0);
  return {
    q: `Sebuah taman kota (barang publik) dinikmati ${n} warga dengan manfaat marjinal ${as.map((a, i) => `MB<sub>${i + 1}</sub> = ${expr([[a, ''], [-bs[i], 'Q']])}`).join(', ')}. Biaya marjinal penyediaan konstan ${MC}. Berapa Q yang efisien?`,
    ans: Q,
    steps: [`Barang publik: jumlahkan MB secara vertikal (bukan horizontal).`, `ΣMB = ${expr([[A, ''], [-B, 'Q']])}`, `ΣMB = MC → Q* = (${A} − ${MC})/${fmt(B)} = ${fmt(Q)} (cek: setiap MB<sub>i</sub> masih positif di titik ini).`],
  };
});

/* ---------- Makro ---------- */
G('multiplier', 'adas', 'Model Keynesian & multiplier', () => {
  const c = pick([0.5, 0.6, 0.75, 0.8, 0.9]), C0 = ri(5, 20) * 10, I = ri(5, 30) * 10, Gv = ri(5, 30) * 10, T = ri(2, 20) * 10;
  const Y = (C0 - c * T + I + Gv) / (1 - c);
  const key = pick(['Y', 'dG', 'dT', 'bb']);
  const dG = ri(1, 10) * 10;
  if (key === 'Y') return {
    q: `C = ${C0} + ${fmt(c)}(Y − T), I = ${I}, G = ${Gv}, T = ${T} (pajak lump-sum), ekonomi tertutup. Berapa pendapatan keseimbangan Y?`,
    ans: Y,
    steps: [`Y = C + I + G = ${C0} + ${fmt(c)}Y − ${fmt(c * T)} + ${I} + ${Gv}`, `(1 − ${fmt(c)})Y = ${fmt(C0 - c * T + I + Gv)}`, `Y = ${fmt(Y)}`],
  };
  if (key === 'dG') return {
    q: `Dalam ekonomi tertutup dengan MPC = ${fmt(c)} dan pajak lump-sum, pemerintah menaikkan G sebesar ${dG}. Berapa kenaikan Y keseimbangan?`,
    ans: dG / (1 - c), steps: [`Multiplier belanja = 1/(1 − MPC) = ${fmt(1 / (1 - c))}`, `ΔY = ${fmt(1 / (1 - c))} × ${dG} = ${fmt(dG / (1 - c))}`],
  };
  if (key === 'dT') return {
    q: `MPC = ${fmt(c)}. Pemerintah menurunkan pajak lump-sum sebesar ${dG}. Berapa kenaikan Y keseimbangan?`,
    ans: c * dG / (1 - c), steps: [`Multiplier pajak = −MPC/(1 − MPC) = −${fmt(c / (1 - c))}`, `ΔT = −${dG} → ΔY = ${fmt(c / (1 - c))} × ${dG} = ${fmt(c * dG / (1 - c))}`, `Lebih kecil dari multiplier G karena sebagian pemotongan pajak ditabung.`],
  };
  return {
    q: `MPC = ${fmt(c)}. Pemerintah menaikkan G dan T masing-masing sebesar ${dG} (anggaran berimbang). Berapa perubahan Y?`,
    ans: dG, steps: [`ΔY = ${fmt(1 / (1 - c))}·${dG} − ${fmt(c / (1 - c))}·${dG}`, `Balanced budget multiplier = 1 → ΔY = ${dG}`],
  };
});

G('multiplier-terbuka', 'adas', 'Multiplier ekonomi terbuka', () => {
  const c = pick([0.75, 0.8, 0.9]), t = pick([0.1, 0.2, 0.25]), m = pick([0.1, 0.15, 0.2]);
  const k = 1 / (1 - c * (1 - t) + m), dA = ri(1, 10) * 10;
  return {
    q: `C = C<sub>0</sub> + ${fmt(c)}Y<sub>d</sub>, pajak proporsional t = ${fmt(t)}, impor M = M<sub>0</sub> + ${fmt(m)}Y. Jika ekspor naik ${dA}, berapa kenaikan Y?`,
    ans: k * dA,
    steps: [`k = 1/(1 − c(1 − t) + m) = 1/(1 − ${fmt(c)}·${fmt(1 - t)} + ${fmt(m)}) = 1/${fmt(1 - c * (1 - t) + m, 4)} = ${fmt(k, 4)}`, `ΔY = ${fmt(k, 4)} × ${dA} = ${fmt(k * dA)}`],
  };
});

G('deflator', 'pdb', 'PDB riil, deflator & inflasi', () => {
  const p1 = [ri(2, 10), ri(5, 20)], q1 = [ri(5, 20) * 10, ri(5, 20) * 10];
  const p2 = p1.map((p) => p + ri(0, 4)), q2 = q1.map((q) => q + ri(-2, 6) * 10);
  const nom2 = p2[0] * q2[0] + p2[1] * q2[1], real2 = p1[0] * q2[0] + p1[1] * q2[1], nom1 = p1[0] * q1[0] + p1[1] * q1[1];
  const defl = nom2 / real2 * 100, cpi = (p2[0] * q1[0] + p2[1] * q1[1]) / nom1 * 100;
  const key = pick(['real', 'defl', 'cpi']);
  const tb = `<div class="tblwrap"><table class="data"><tr><th>Barang</th><th>P 2024</th><th>Q 2024</th><th>P 2025</th><th>Q 2025</th></tr><tr><td>Beras</td><td>${p1[0]}</td><td>${q1[0]}</td><td>${p2[0]}</td><td>${q2[0]}</td></tr><tr><td>Kain</td><td>${p1[1]}</td><td>${q1[1]}</td><td>${p2[1]}</td><td>${q2[1]}</td></tr></table></div>`;
  const map = {
    real: ['PDB riil 2025 (tahun dasar 2024)', real2, [`PDB riil 2025 = ΣP<sub>2024</sub>·Q<sub>2025</sub> = ${p1[0]}·${q2[0]} + ${p1[1]}·${q2[1]} = ${real2}`]],
    defl: ['deflator PDB 2025 (tahun dasar 2024)', defl, [`PDB nominal 2025 = ${nom2}; PDB riil 2025 = ${real2}`, `Deflator = nominal/riil × 100 = ${fmt(defl)}`]],
    cpi: ['inflasi IHK 2025 dalam persen (keranjang tetap 2024)', cpi - 100, [`Biaya keranjang 2024 pada harga 2024 = ${nom1}`, `Biaya keranjang 2024 pada harga 2025 = ${p2[0] * q1[0] + p2[1] * q1[1]}`, `IHK 2025 = ${fmt(cpi)} → inflasi = ${fmt(cpi - 100)}%`]],
  };
  return { q: `Perekonomian hanya memproduksi dua barang.${tb}Hitung ${map[key][0]}.`, ans: map[key][1], steps: map[key][2] };
});

G('pendapatan-nasional', 'pdb', 'GNP, NNP, NI, PI, DI', () => {
  const gdp = ri(80, 120) * 10, nfi = ri(-8, 4) * 5, dep = ri(5, 15) * 5, tidl = ri(4, 12) * 5, sub = ri(0, 4) * 5;
  const lab = ri(2, 8) * 5, pajakP = ri(4, 10) * 5, iuran = ri(2, 6) * 5, transfer = ri(2, 10) * 5;
  const gnp = gdp + nfi, nnp = gnp - dep, ni = nnp - tidl + sub, pi = ni - lab - pajakP - iuran + transfer;
  const key = pick(['gnp', 'nnp', 'ni', 'pi']);
  const names = { gnp: 'GNP (PNB)', nnp: 'NNP (PNN)', ni: 'NI (pendapatan nasional)', pi: 'PI (pendapatan perseorangan)' };
  return {
    q: `Data (triliun Rp): PDB ${gdp}; pendapatan neto faktor dari luar negeri ${nfi}; penyusutan ${dep}; pajak tidak langsung ${tidl}; subsidi ${sub}; laba ditahan ${lab}; pajak perseroan ${pajakP}; iuran jaminan sosial ${iuran}; transfer payment ${transfer}. Hitung ${names[key]}.`,
    ans: { gnp, nnp, ni, pi }[key],
    steps: [`GNP = PDB + NFI = ${gdp} ${sgn(nfi)} = ${gnp}`, `NNP = GNP − penyusutan = ${nnp}`, `NI = NNP − pajak tidak langsung + subsidi = ${ni}`, `PI = NI − laba ditahan − pajak perseroan − iuran jamsos + transfer = ${pi}`],
  };
});

G('tenaga-kerja', 'pengangguran', 'Statistik ketenagakerjaan', () => {
  const pop = ri(150, 220), bak = ri(25, 35), lf = Math.round(pop * ri(60, 72) / 100), un = rnd(lf * ri(30, 90) / 1000, 1), emp = rnd(lf - un, 1);
  const key = pick(['tpt', 'tpak']);
  return {
    q: `Penduduk usia kerja ${pop} juta. Dari jumlah itu, ${emp} juta bekerja dan ${un} juta menganggur (aktif mencari kerja); sisanya bukan angkatan kerja (sekolah, mengurus rumah tangga, discouraged worker). Berapa ${key === 'tpt' ? 'tingkat pengangguran terbuka (%)' : 'tingkat partisipasi angkatan kerja (%)'}?`,
    ans: key === 'tpt' ? un / (emp + un) * 100 : (emp + un) / pop * 100,
    steps: [`Angkatan kerja = bekerja + menganggur = ${fmt(emp + un, 1)} juta`, `TPT = menganggur/angkatan kerja = ${fmt(un / (emp + un) * 100)}%`, `TPAK = angkatan kerja/penduduk usia kerja = ${fmt((emp + un) / pop * 100)}%`],
  };
});

G('tabungan-nasional', 'pertumbuhan', 'Tabungan nasional & pasar dana pinjaman', () => {
  const Y = ri(80, 150) * 10, C = Math.round(Y * ri(55, 70) / 100), Gv = Math.round(Y * ri(10, 18) / 100), T = Math.round(Y * ri(10, 20) / 100), I = Math.round(Y * ri(15, 25) / 100);
  const priv = Y - T - C, pub = T - Gv, S = priv + pub, NX = S - I;
  const key = pick(['priv', 'pub', 'S', 'NX']);
  const nm = { priv: 'tabungan swasta', pub: 'tabungan pemerintah', S: 'tabungan nasional', NX: 'ekspor neto (NX)' };
  return {
    q: `Y = ${Y}, C = ${C}, G = ${Gv}, T = ${T}, I = ${I} (ekonomi terbuka). Berapa ${nm[key]}?`,
    ans: { priv, pub, S, NX }[key],
    steps: [`Tabungan swasta = Y − T − C = ${priv}`, `Tabungan pemerintah = T − G = ${pub}`, `S = Y − C − G = ${S}`, `NX = S − I = ${NX} (= arus modal keluar neto/NCO)`],
  };
});

G('pertumbuhan70', 'pertumbuhan', 'Aturan 70 & pertumbuhan majemuk', () => {
  const g = pick([1, 1.4, 2, 2.5, 3.5, 5, 7]);
  if (Math.random() < 0.5) return {
    q: `PDB per kapita tumbuh ${fmt(g)}% per tahun. Menurut aturan 70, kira-kira berapa tahun sampai PDB per kapita menjadi dua kali lipat?`,
    ans: 70 / g, steps: [`Waktu penggandaan ≈ 70/g = 70/${fmt(g)} = ${fmt(70 / g)} tahun`],
  };
  const Y0 = ri(2, 9) * 1000, n = ri(5, 20);
  return {
    q: `PDB per kapita saat ini US$${fmt(Y0)} dan tumbuh ${fmt(g)}% per tahun. Berapa PDB per kapita setelah ${n} tahun?`,
    ans: Y0 * (1 + g / 100) ** n, steps: [`Y<sub>t</sub> = Y<sub>0</sub>(1 + g)<sup>t</sup> = ${Y0}·(${fmt(1 + g / 100, 4)})<sup>${n}</sup> = ${fmt(Y0 * (1 + g / 100) ** n)}`],
  };
});

G('uang-beredar', 'uang', 'Pengganda uang', () => {
  const rr = pick([0.05, 0.08, 0.1, 0.2, 0.25]), cr = pick([0, 0.1, 0.2, 0.25, 0.4]), dB = ri(1, 20) * 5;
  const mm = (1 + cr) / (rr + cr);
  return {
    q: `Rasio cadangan wajib ${fmt(rr * 100)}%${cr ? `, rasio uang kartal terhadap simpanan (c) = ${fmt(cr)}` : ', masyarakat tidak memegang uang kartal tambahan'}, dan bank tidak memegang cadangan berlebih. Bank sentral membeli SBN senilai ${dB} triliun di operasi pasar terbuka. Berapa kenaikan jumlah uang beredar maksimum?`,
    ans: mm * dB,
    steps: [cr ? `m = (1 + c)/(rr + c) = ${fmt(1 + cr)}/${fmt(rr + cr)} = ${fmt(mm, 3)}` : `m = 1/rr = ${fmt(mm, 3)}`, `ΔM = m × ΔMB = ${fmt(mm, 3)} × ${dB} = ${fmt(mm * dB)} triliun`],
  };
});

G('teori-kuantitas', 'uang', 'Teori kuantitas uang & efek Fisher', () => {
  const m = ri(4, 15), v = ri(-2, 2), y = ri(1, 6), r = ri(1, 5);
  const pi = m + v - y;
  const ask = pick(['pi', 'i']);
  return {
    q: `Jumlah uang beredar tumbuh ${m}%, velocity berubah ${v}%, dan PDB riil tumbuh ${y}%. ${ask === 'pi' ? 'Berapa inflasi (%)?' : `Jika suku bunga riil ${r}%, berapa suku bunga nominal (%) menurut efek Fisher?`}`,
    ans: ask === 'pi' ? pi : pi + r,
    steps: [`MV = PY → %ΔM + %ΔV = %ΔP + %ΔY`, `π = ${m} ${sgn(v)} − ${y} = ${pi}%`, `i = r + π = ${r} + ${pi} = ${pi + r}%`],
  };
});

G('kurs', 'terbuka', 'Depresiasi & apresiasi kurs', () => {
  const e1 = ri(140, 165) * 100, e2 = e1 + ri(3, 15) * 100;
  const ask = pick(['rp', 'usd']);
  const rpDep = (1 - e1 / e2) * 100, usdApp = (e2 / e1 - 1) * 100;
  return {
    q: `Kurs berubah dari Rp${fmt(e1)}/US$ menjadi Rp${fmt(e2)}/US$. Berapa persen ${ask === 'rp' ? 'rupiah terdepresiasi terhadap dolar' : 'dolar terapresiasi terhadap rupiah'}? (Tulis angka positif.)`,
    ans: ask === 'rp' ? rpDep : usdApp,
    steps: [`Dolar dalam rupiah: ${fmt(e1)} → ${fmt(e2)}, naik (${fmt(e2)} − ${fmt(e1)})/${fmt(e1)} = ${fmt(usdApp)}%`, `Rupiah dalam dolar: 1/${fmt(e1)} → 1/${fmt(e2)}, turun 1 − ${fmt(e1)}/${fmt(e2)} = ${fmt(rpDep)}%`, `Jebakan: kedua persentase tidak sama karena basisnya berbeda.`],
  };
});

G('ppp', 'terbuka', 'Paritas daya beli & kurs riil', () => {
  const pId = ri(30, 80) * 1000, pUs = ri(3, 8), e = ri(150, 165) * 100;
  const ask = pick(['ppp', 'real']);
  const ppp = pId / pUs, real = e * pUs / pId;
  return {
    q: `Harga satu porsi burger di Jakarta Rp${fmt(pId)} dan di New York US$${pUs}. Kurs nominal Rp${fmt(e)}/US$. ${ask === 'ppp' ? 'Berapa kurs (Rp/US$) yang memenuhi paritas daya beli?' : 'Berapa kurs riil (burger AS per burger Indonesia)?'}`,
    ans: ask === 'ppp' ? ppp : real, tol: ask === 'real' ? 0.011 : undefined,
    steps: [`Kurs PPP = P<sub>ID</sub>/P<sub>US</sub> = ${fmt(pId)}/${pUs} = ${fmt(ppp)}`, `Kurs riil = e·P<sub>US</sub>/P<sub>ID</sub> = ${fmt(e)}·${pUs}/${fmt(pId)} = ${fmt(real, 3)}`, real > 1 ? 'Kurs riil > 1: barang AS relatif mahal; rupiah undervalued menurut PPP.' : 'Kurs riil < 1: barang Indonesia relatif mahal; rupiah overvalued menurut PPP.'],
  };
});

G('keunggulan', 'perdagangan', 'Biaya peluang & keunggulan komparatif', () => {
  let hA, hB;
  do { hA = [ri(1, 10), ri(1, 10)]; hB = [ri(1, 10), ri(1, 10)]; } while (hA[0] * hB[1] === hA[1] * hB[0]);
  const ocA = hA[0] / hA[1], ocB = hB[0] / hB[1];
  const ask = pick(['A', 'B', 'tot']);
  if (ask === 'tot') return {
    q: `Indonesia butuh ${hA[0]} jam untuk 1 ton kopi dan ${hA[1]} jam untuk 1 unit tekstil; Vietnam butuh ${hB[0]} jam untuk kopi dan ${hB[1]} jam untuk tekstil. Harga 1 ton kopi (dalam unit tekstil) yang berada tepat di tengah rentang terms of trade yang saling menguntungkan adalah?`,
    ans: (ocA + ocB) / 2,
    steps: [`Biaya peluang 1 ton kopi: Indonesia = ${hA[0]}/${hA[1]} = ${fmt(ocA, 3)} tekstil; Vietnam = ${hB[0]}/${hB[1]} = ${fmt(ocB, 3)} tekstil`, `${ocA < ocB ? 'Indonesia' : 'Vietnam'} punya keunggulan komparatif pada kopi.`, `Terms of trade harus di antara ${fmt(Math.min(ocA, ocB), 3)} dan ${fmt(Math.max(ocA, ocB), 3)}; titik tengahnya ${fmt((ocA + ocB) / 2, 3)}`],
  };
  const oc = ask === 'A' ? ocA : ocB;
  return {
    q: `Indonesia butuh ${hA[0]} jam untuk 1 ton kopi dan ${hA[1]} jam untuk 1 unit tekstil; Vietnam butuh ${hB[0]} jam untuk kopi dan ${hB[1]} jam untuk tekstil. Berapa biaya peluang 1 ton kopi di ${ask === 'A' ? 'Indonesia' : 'Vietnam'} (dalam unit tekstil)?`,
    ans: oc,
    steps: [`Memproduksi 1 ton kopi memakai ${ask === 'A' ? hA[0] : hB[0]} jam, yang bisa membuat ${ask === 'A' ? hA[0] : hB[0]}/${ask === 'A' ? hA[1] : hB[1]} unit tekstil.`, `Biaya peluang = ${fmt(oc, 3)} tekstil`, `Bandingkan: Indonesia ${fmt(ocA, 3)}, Vietnam ${fmt(ocB, 3)} → ${ocA < ocB ? 'Indonesia' : 'Vietnam'} unggul komparatif di kopi.`],
  };
});

/* ---------- Keuangan ---------- */
G('obligasi', 'keuangan', 'Harga obligasi', () => {
  const F = 1000, cpn = pick([5, 6, 7, 8, 10]), y = pick([4, 5, 6, 7, 8, 9, 10, 12]), n = ri(2, 10);
  const C = F * cpn / 100, r = y / 100;
  const P = C * (1 - (1 + r) ** -n) / r + F / (1 + r) ** n;
  return {
    q: `Obligasi bernilai nominal ${F} dengan kupon ${cpn}% dibayar tahunan, jatuh tempo ${n} tahun lagi. Jika yield pasar ${y}%, berapa harga wajarnya?`,
    ans: P, tol: Math.max(0.5, P * 0.002),
    steps: [`Kupon C = ${C}`, `P = C·[1 − (1 + r)<sup>−n</sup>]/r + F/(1 + r)<sup>n</sup>`, `= ${C}·${fmt((1 - (1 + r) ** -n) / r, 4)} + ${F}/${fmt((1 + r) ** n, 4)} = ${fmt(P)}`, cpn > y ? 'Kupon > yield → dijual premium (di atas nominal).' : cpn < y ? 'Kupon < yield → dijual diskon.' : 'Kupon = yield → dijual pada nilai nominal.'],
  };
});

G('saham-gordon', 'keuangan', 'Valuasi saham (Gordon growth)', () => {
  const D0 = ri(2, 20) * 50, g = pick([2, 3, 4, 5, 6]), r = g + pick([3, 4, 5, 6, 8]);
  const P = D0 * (1 + g / 100) / ((r - g) / 100);
  return {
    q: `Dividen yang baru dibayar Rp${fmt(D0)} per lembar dan diperkirakan tumbuh ${g}% per tahun selamanya. Jika return yang disyaratkan ${r}%, berapa harga wajar saham?`,
    ans: P, tol: Math.max(1, P * 0.002),
    steps: [`D<sub>1</sub> = D<sub>0</sub>(1 + g) = ${fmt(D0 * (1 + g / 100))}`, `P<sub>0</sub> = D<sub>1</sub>/(r − g) = ${fmt(D0 * (1 + g / 100))}/${fmt((r - g) / 100)} = ${fmt(P)}`],
  };
});

G('nilai-waktu', 'keuangan', 'Nilai waktu uang', () => {
  const kind = pick(['fv', 'pv', 'anuitas']);
  if (kind === 'fv') {
    const P = ri(1, 20) * 1e6, r = pick([4, 5, 6, 8, 10]), n = ri(2, 10);
    return { q: `Rp${fmt(P)} ditabung dengan bunga majemuk ${r}% per tahun selama ${n} tahun. Berapa nilai akhirnya (Rp)?`, ans: P * (1 + r / 100) ** n, tol: P * 0.002, steps: [`FV = PV(1 + r)<sup>n</sup> = ${fmt(P)}·${fmt((1 + r / 100) ** n, 4)} = ${fmt(P * (1 + r / 100) ** n, 0)}`] };
  }
  if (kind === 'pv') {
    const F = ri(1, 20) * 1e6, r = pick([4, 5, 6, 8, 10]), n = ri(2, 10);
    return { q: `Berapa nilai sekarang (Rp) dari Rp${fmt(F)} yang diterima ${n} tahun lagi jika tingkat diskonto ${r}% per tahun?`, ans: F / (1 + r / 100) ** n, tol: F * 0.002, steps: [`PV = FV/(1 + r)<sup>n</sup> = ${fmt(F)}/${fmt((1 + r / 100) ** n, 4)} = ${fmt(F / (1 + r / 100) ** n, 0)}`] };
  }
  const A = ri(1, 10) * 500000, r = pick([0.5, 1]), n = 12;
  const FV = A * ((1 + r / 100) ** n - 1) / (r / 100);
  return { q: `Setiap akhir bulan Rani menabung Rp${fmt(A)} dengan bunga majemuk ${fmt(r)}% per bulan. Berapa saldonya setelah ${n} bulan (Rp)?`, ans: FV, tol: FV * 0.002, steps: [`Nilai akhir anuitas: FV = A·[(1 + r)<sup>n</sup> − 1]/r`, `= ${fmt(A)}·[${fmt((1 + r / 100) ** n, 5)} − 1]/${fmt(r / 100, 3)} = ${fmt(FV, 0)}`] };
});

G('rasio', 'akuntansi', 'Rasio keuangan', () => {
  const kas = ri(5, 30) * 10, piut = ri(5, 30) * 10, pers = ri(5, 40) * 10, at = ri(50, 150) * 10;
  const ul = ri(10, 40) * 10, ujp = ri(10, 60) * 10, ekuitas = kas + piut + pers + at - ul - ujp;
  if (ekuitas <= 50) return GENS.find((g) => g.id === 'rasio').fn();
  const laba = ri(2, 20) * 10, penj = laba * ri(5, 15);
  const key = pick(['cr', 'qr', 'der', 'roe', 'npm']);
  const al = kas + piut + pers;
  const map = {
    cr: ['current ratio', al / ul, `Current ratio = aset lancar/utang lancar = ${al}/${ul} = ${fmt(al / ul)}`],
    qr: ['quick ratio', (kas + piut) / ul, `Quick ratio = (aset lancar − persediaan)/utang lancar = ${kas + piut}/${ul} = ${fmt((kas + piut) / ul)}`],
    der: ['debt to equity ratio', (ul + ujp) / ekuitas, `DER = total utang/ekuitas = ${ul + ujp}/${ekuitas} = ${fmt((ul + ujp) / ekuitas)}`],
    roe: ['ROE (dalam %)', laba / ekuitas * 100, `ROE = laba bersih/ekuitas = ${laba}/${ekuitas} = ${fmt(laba / ekuitas * 100)}%`],
    npm: ['net profit margin (dalam %)', laba / penj * 100, `NPM = laba bersih/penjualan = ${laba}/${penj} = ${fmt(laba / penj * 100)}%`],
  };
  const [txt, ans, last] = map[key];
  return {
    q: `Neraca PT Sinar (juta Rp): kas ${kas}, piutang ${piut}, persediaan ${pers}, aset tetap ${at}, utang lancar ${ul}, utang jangka panjang ${ujp}. Penjualan ${penj}, laba bersih ${laba}. Hitung ${txt}.`,
    ans, tol: 0.011,
    steps: [`Ekuitas = total aset − total utang = ${kas + piut + pers + at} − ${ul + ujp} = ${ekuitas}`, last],
  };
});

G('persediaan', 'akuntansi', 'FIFO, LIFO & rata-rata', () => {
  const u0 = ri(2, 6) * 10, p0 = ri(10, 20), u1 = ri(2, 6) * 10, p1 = p0 + ri(1, 5), u2 = ri(2, 6) * 10, p2 = p1 + ri(1, 5);
  const tot = u0 + u1 + u2, sold = ri(Math.ceil(tot * 0.4), Math.floor(tot * 0.85));
  const layers = [[u0, p0], [u1, p1], [u2, p2]];
  const take = (ls, n) => { let c = 0; for (const [u, p] of ls) { const t = Math.min(u, n); c += t * p; n -= t; if (!n) break; } return c; };
  const fifo = take(layers, sold), lifo = take([...layers].reverse(), sold);
  const avg = (u0 * p0 + u1 * p1 + u2 * p2) / tot * sold;
  const key = pick(['fifo', 'lifo', 'avg']);
  const nm = { fifo: 'FIFO', lifo: 'LIFO', avg: 'rata-rata tertimbang (periodik)' }[key];
  return {
    q: `Persediaan awal ${u0} unit @${p0}; pembelian I ${u1} unit @${p1}; pembelian II ${u2} unit @${p2}. Terjual ${sold} unit. Berapa harga pokok penjualan (HPP) dengan metode ${nm}?`,
    ans: { fifo, lifo, avg }[key],
    steps: [`FIFO: unit terjual diambil dari lapisan tertua → HPP = ${fmt(fifo)}`, `LIFO: diambil dari lapisan terbaru → HPP = ${fmt(lifo)}`, `Rata-rata: biaya per unit = ${fmt((u0 * p0 + u1 * p1 + u2 * p2) / tot, 4)} → HPP = ${fmt(avg)}`, `Saat harga naik: FIFO → HPP lebih kecil, laba & persediaan akhir lebih besar.`],
  };
});

if (typeof module !== 'undefined') module.exports = { GENS, fmt, expr };
