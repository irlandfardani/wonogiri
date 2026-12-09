/* Halaman Analisis RDTR & Skenario Perencanaan */
RDTR.renderHeader('analisis.html');
document.querySelector('main').appendChild(RDTR.footer());
const $ = s => document.querySelector(s);
const { nf, esc, rgb } = RDTR;
let B, charts = {}, scen = 'optimal', mm, blokGeo, blokRes = {};
Chart.defaults.font.family = "'Plus Jakarta Sans', system-ui, sans-serif";
Chart.defaults.color = '#3c5168';

const BUILT = ['R-1', 'R-2', 'R-3', 'R-4', 'K-1', 'K-2', 'K-3', 'KT', 'SPU-1', 'SPU-2', 'SPU-3', 'SPU-4', 'KPI', 'PL-3', 'PL-6', 'TR', 'W', 'HK'];
const NOBUILD = { BA: 'Badan Air', PS: 'Perlindungan Setempat', BJ: 'Badan Jalan', 'RTH-2': 'RTH', 'RTH-3': 'RTH', 'RTH-4': 'RTH', 'RTH-7': 'Pemakaman', 'RTH-8': 'Jalur Hijau', 'P-1': 'Tanaman Pangan' };
function mk(id, cfg) { if (charts[id]) charts[id].destroy(); charts[id] = new Chart($('#' + id), cfg); return charts[id]; }

async function init(wp) {
  B = await RDTR.bundle(wp);
  $('#ttl').textContent = 'Analisis RDTR · ' + RDTR.WP[wp].nama;
  const [pola, ov, blok] = await Promise.all([RDTR.load.pola(wp), RDTR.load.overlay(), RDTR.load.blok(wp)]);
  B.pola = pola; B.ov = ov[wp]; blokGeo = blok;
  kpi(); komposisi(); ihbi(); bangunan(); overlay(); scenarios(); miniMap();
}
window.addEventListener('wpchange', e => init(e.detail));
init(RDTR.wp);

// ---------------- KPI ----------------
function kpi() {
  const st = B.stats, sz = B.sz, tot = st.luas_ha;
  const lind = st.subzona.filter(r => sz[r.kode]?.jenis === 'Lindung').reduce((s, r) => s + r.luas_ha, 0);
  const built = st.subzona.filter(r => BUILT.includes(r.kode)).reduce((s, r) => s + r.luas_ha, 0);
  const items = [
    ['Luas WP', nf(tot, 0) + ' ha', `${st.swp.length} SWP · ${st.blok.length} blok`],
    ['Zona lindung', nf(lind / tot * 100, 1) + '%', nf(lind, 1) + ' ha'],
    ['Zona budi daya terbangun', nf(built / tot * 100, 1) + '%', nf(built, 1) + ' ha (R, K, SPU, KT, KPI, …)'],
    ['Bangunan', nf(st.n_bangunan), `tapak ${nf(st.tapak_ha, 1)} ha · rata-rata ${nf(st.h_mean, 1)} m`],
  ];
  $('#kpi').innerHTML = items.map(([l, v, s]) => `<div class="kpi"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${s}</div></div>`).join('');
}

// ---------------- komposisi ----------------
function komposisi() {
  const rows = B.stats.subzona.slice().sort((a, b) => b.luas_ha - a.luas_ha);
  $('#cb-sz').style.height = Math.max(300, rows.length * 20) + 'px';
  mk('c-sz', { type: 'bar', data: { labels: rows.map(r => `${r.kode} ${B.sz[r.kode].nama}`), datasets: [{ data: rows.map(r => r.luas_ha), backgroundColor: rows.map(r => rgb(B.sz[r.kode].rgb)), borderColor: '#5a6b7c', borderWidth: 0.5 }] },
    options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${nf(c.raw, 2)} ha (${nf(c.raw / B.stats.luas_ha * 100, 2)}%)` } } }, scales: { x: { type: 'logarithmic', title: { display: true, text: 'ha (skala log)' }, ticks: { callback: v => [0.1, 1, 10, 100, 1000].includes(+v) ? nf(v, v < 1 ? 1 : 0) : '' } }, y: { ticks: { font: { size: 10.5 } } } } } });
  const g = {}; rows.forEach(r => { const z = B.sz[r.kode].zona; g[z] = g[z] || { ha: 0, c: B.sz[r.kode].rgb }; g[z].ha += r.luas_ha; });
  const gz = Object.entries(g).sort((a, b) => b[1].ha - a[1].ha);
  mk('c-zona', { type: 'doughnut', data: { labels: gz.map(x => x[0]), datasets: [{ data: gz.map(x => x[1].ha), backgroundColor: gz.map(x => rgb(x[1].c)), borderColor: '#fff' }] },
    options: { maintainAspectRatio: false, cutout: '58%', plugins: { legend: { position: 'right', labels: { boxWidth: 12, font: { size: 11 } } }, tooltip: { callbacks: { label: c => `${c.label}: ${nf(c.raw, 1)} ha (${nf(c.raw / B.stats.luas_ha * 100, 1)}%)` } } } } });
}

// ---------------- IHBI ----------------
function ihbi() {
  const rows = B.stats.subzona.filter(r => RDTR.IHBI[r.kode]).map(r => { const [b, f] = RDTR.IHBI[r.kode]; return { ...r, b, f, q: r.luas_ha * b * f }; });
  const tot = rows.reduce((s, r) => s + r.q, 0), pct = tot / B.stats.luas_ha * 100;
  const pub = B.stats.subzona.filter(r => r.kode.startsWith('RTH')).reduce((s, r) => s + r.luas_ha, 0);
  $('#t-ihbi').innerHTML = `<tr><th>Sub-zona</th><th class="num">Luas (ha)</th><th class="num">Bobot</th><th class="num">FHBI</th><th class="num">IHBI</th></tr>` +
    rows.map(r => `<tr><td><span class="sw" style="background:${rgb(B.sz[r.kode].rgb)}"></span> ${r.kode} ${esc(B.sz[r.kode].nama)}</td><td class="num">${nf(r.luas_ha, 2)}</td><td class="num">${nf(r.b * 100)}%</td><td class="num">${nf(r.f, 1)}</td><td class="num">${nf(r.q, 2)}</td></tr>`).join('') +
    `<tr><td><b>Total IHBI</b></td><td></td><td></td><td></td><td class="num"><b>${nf(tot, 2)}</b></td></tr>`;
  $('#ihbi-badge').textContent = `RTH (IHBI) ${nf(pct, 2)}%`;
  mk('c-ihbi', { type: 'bar', data: { labels: ['RTH publik (zona RTH)', 'RTH setara IHBI', 'Target RTH publik', 'Target RTH total'], datasets: [{ data: [pub / B.stats.luas_ha * 100, pct, 20, 30], backgroundColor: ['#8fd3b3', '#178a57', '#c9d6e2', '#9fb3c8'] }] },
    options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => nf(c.raw, 2) + '%' } } }, scales: { y: { title: { display: true, text: '% luas WP' } } } } });
  const gapHa = Math.max(0, (0.2 - pub / B.stats.luas_ha) * B.stats.luas_ha);
  $('#ihbi-note').innerHTML = `Luas zona RTH publik ${nf(pub, 2)} ha (${nf(pub / B.stats.luas_ha * 100, 2)}%). Untuk mencapai 20% RTH publik secara murni, dibutuhkan tambahan ±<b>${nf(gapHa, 0)} ha</b>; karena itu kontribusi IHBI (sempadan, pertanian, badan air) dan RTH privat melalui KDH menjadi kunci.`;
}

// ---------------- bangunan ----------------
function bangunan() {
  const st = B.stats, pz = B.pz;
  const rows = st.subzona.filter(r => r.nb > 0).sort((a, b) => b.nb - a.nb);
  mk('c-bgn', { type: 'bar', data: { labels: rows.map(r => r.kode), datasets: [{ label: 'Bangunan', data: rows.map(r => r.nb), backgroundColor: rows.map(r => rgb(B.sz[r.kode].rgb)), borderColor: '#5a6b7c', borderWidth: 0.6 }] },
    options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { type: 'logarithmic', title: { display: true, text: 'jumlah (log)' }, ticks: { callback: v => [1, 10, 100, 1000, 10000].includes(+v) ? nf(v) : '' } } } } });
  // melebihi TB dari histogram per (z,j)
  let over = 0, regulated = 0; const overBy = {};
  st.h_by_zj.forEach(o => { const r = RDTR.aturan(pz, o.z, o.j); if (!r || !r.tb) return; o.hist.forEach((n, i) => { regulated += n; if (i >= r.tb) { over += n; overBy[o.z] = (overBy[o.z] || 0) + n; } }); });
  const nob = st.subzona.filter(r => NOBUILD[r.kode] && r.nb > 0);
  const polaOver = B.pola.features.filter(f => { const r = RDTR.aturan(pz, f.properties.kode, f.properties.jalan); return r && r.kdb && f.properties.kdbe > r.kdb && f.properties.luas > 500; });
  $('#mis').innerHTML = `
    <div class="kv2" style="margin-bottom:10px">
      <div class="int-card"><div class="v" style="color:#b83232">${nf(over)}</div><div class="k">bangunan melebihi TB maks (${nf(over / Math.max(1, regulated) * 100, 2)}%)</div></div>
      <div class="int-card"><div class="v" style="color:#b88a00">${nf(nob.reduce((s, r) => s + r.nb, 0))}</div><div class="k">bangunan pada zona berpembatasan bangunan</div></div>
      <div class="int-card"><div class="v" style="color:#1460a8">${nf(polaOver.length)}</div><div class="k">poligon (>500 m²) dengan KDB eksisting > KDB maks</div></div>
      <div class="int-card"><div class="v">${nf(st.n_bangunan)}</div><div class="k">total bangunan dianalisis</div></div></div>
    <table class="t"><tr><th>Zona berpembatasan</th><th class="num">Bangunan</th><th>Catatan</th></tr>
      ${nob.map(r => `<tr><td><span class="sw" style="background:${rgb(B.sz[r.kode].rgb)}"></span> ${r.kode} ${esc(B.sz[r.kode].nama)}</td><td class="num">${nf(r.nb)}</td><td class="small">${r.kode === 'BJ' ? 'Kemungkinan bangunan tepi jalan terpotong delineasi badan jalan – perlu verifikasi geometri' : r.kode === 'P-1' ? 'Cek LP2B & ketentuan B5/B2 (bangunan eksisting sebelum penetapan)' : r.kode === 'PS' ? 'Ketsus sempadan: bangunan eksisting tidak boleh dikembangkan lebih lanjut' : 'Perlu verifikasi pemanfaatan'}</td></tr>`).join('')}
    </table>
    ${Object.keys(overBy).length ? `<p class="small" style="margin-top:8px"><b>Melebihi TB per sub-zona:</b> ${Object.entries(overBy).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}: ${nf(n)}`).join(' · ')}</p>` : ''}
    <p class="tiny muted">Tinggi dari data 2.5D (Open Buildings) dibandingkan TB maks menurut sub-zona dan kelas jalan terdekat. Indikatif – perlu verifikasi lapangan.</p>`;
  mk('c-h', { type: 'bar', data: { labels: st.hist_tinggi.bins, datasets: [{ label: 'Bangunan', data: st.hist_tinggi.n, backgroundColor: ['#e8f5ef', '#8fd3b3', '#2fb06f', '#1e7fd0', '#1460a8', '#0a2540'] }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false } } } });
  // KDB eksisting rata-rata tertimbang per sub-zona vs maks
  const kk = st.subzona.filter(r => { const a = RDTR.aturan(pz, r.kode, 'LOK'); return a && a.kdb && r.luas_ha > 0.5 && BUILT.includes(r.kode); });
  mk('c-kdb', { type: 'bar', data: { labels: kk.map(r => r.kode), datasets: [
    { label: 'KDB eksisting rata-rata (%)', data: kk.map(r => r.tapak_m2 / (r.luas_ha * 1e4) * 100), backgroundColor: '#1e7fd0' },
    { label: 'KDB maks (%)', data: kk.map(r => RDTR.aturan(pz, r.kode, 'LOK').kdb), backgroundColor: '#c9d6e2' }] },
    options: { maintainAspectRatio: false, plugins: { tooltip: { callbacks: { label: c => `${c.dataset.label}: ${nf(c.raw, 1)}%` } } } } });
}

// ---------------- overlay RDTR x RTRW ----------------
const RT_LINDUNG = ['Sempadan Sungai', 'Kawasan Sekitar Danau Atau Waduk', 'Kawasan Hutan Lindung', 'Cagar Alam', 'Kawasan Keunikan Bentang Alam', 'Sempadan Pantai'];
const RT_PERMUKIMAN = ['Kawasan Permukiman Perkotaan', 'Kawasan Permukiman Perdesaan'];
const RT_TANI = ['Kawasan Tanaman Pangan', 'Kawasan Perkebunan', 'Kawasan Perikanan Budidaya', 'Kawasan Perikanan Tangkap'];
const RT_HUTAN = ['Kawasan Hutan Produksi Terbatas', 'Kawasan Hutan Produksi Tetap'];
function klas(kode, rt) {
  const lind = ['BA', 'PS', 'CB'].includes(kode) || kode.startsWith('RTH');
  const tani = kode.startsWith('P-');
  const built = BUILT.includes(kode) || kode === 'BJ';
  if (RT_LINDUNG.includes(rt)) return lind ? 'ok' : tani ? 'warn' : 'bad';
  if (RT_PERMUKIMAN.includes(rt)) return 'ok';
  if (rt === 'Kawasan Peruntukan Industri') return kode === 'KPI' || lind || kode === 'BJ' ? 'ok' : 'warn';
  if (RT_TANI.includes(rt)) return (tani || lind) ? 'ok' : (kode === 'BJ' ? 'ok' : 'warn');
  if (RT_HUTAN.includes(rt)) return (lind || tani) ? 'ok' : 'warn';
  return 'warn';
}
function overlay() {
  const rows = (B.ov || []).filter(r => r.ha > 0.01).map(r => ({ ...r, k: klas(r.kode, r.NAMOBJ) }));
  const tot = rows.reduce((s, r) => s + r.ha, 0);
  const sum = { ok: 0, warn: 0, bad: 0 }; rows.forEach(r => sum[r.k] += r.ha);
  mk('c-ov', { type: 'doughnut', data: { labels: ['Sesuai', 'Perlu verifikasi', 'Tidak konsisten'], datasets: [{ data: [sum.ok, sum.warn, sum.bad], backgroundColor: ['#2fb06f', '#f2c14e', '#e06666'], borderColor: '#fff' }] },
    options: { maintainAspectRatio: false, cutout: '60%', plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: c => `${c.label}: ${nf(c.raw, 1)} ha (${nf(c.raw / tot * 100, 1)}%)` } } } } });
  const top = (k) => rows.filter(r => r.k === k).sort((a, b) => b.ha - a.ha).slice(0, 5);
  $('#ov-sum').innerHTML = `<p>Total area teroverlay <b>${nf(tot, 1)} ha</b>: sesuai <b>${nf(sum.ok / tot * 100, 1)}%</b>, perlu verifikasi <b>${nf(sum.warn / tot * 100, 1)}%</b>, tidak konsisten <b>${nf(sum.bad / tot * 100, 1)}%</b>.</p>
    <p><b>Perlu verifikasi terbesar:</b></p><ul class="clean">${top('warn').map(r => `<li>${r.kode} di ${esc(r.NAMOBJ)}: ${nf(r.ha, 1)} ha</li>`).join('')}</ul>
    ${sum.bad ? `<p><b>Tidak konsisten terbesar:</b></p><ul class="clean">${top('bad').map(r => `<li>${r.kode} di ${esc(r.NAMOBJ)}: ${nf(r.ha, 1)} ha</li>`).join('')}</ul>` : ''}
    <p class="tiny muted">Perbedaan skala (RTRW 1:50.000 vs RDTR 1:5.000) menimbulkan selisih tepi; telaah area kecil secara kartografis.</p>`;
  const sorted = rows.sort((a, b) => b.ha - a.ha);
  $('#t-ov').innerHTML = `<tr><th>RDTR (sub-zona)</th><th>RTRW (kawasan)</th><th class="num">Luas (ha)</th><th class="num">%</th><th>Status</th></tr>` +
    sorted.map(r => `<tr><td><span class="sw" style="background:${rgb(B.sz[r.kode].rgb)}"></span> ${r.kode} ${esc(B.sz[r.kode].nama)}</td><td><span class="sw" style="background:${rgb(RDTR.RTRW[r.NAMOBJ] || [190, 190, 190])}"></span> ${esc(r.NAMOBJ)}</td><td class="num">${nf(r.ha, 2)}</td><td class="num">${nf(r.ha / tot * 100, 2)}</td><td><span class="flag ${r.k}">${r.k === 'ok' ? 'Sesuai' : r.k === 'warn' ? 'Perlu verifikasi' : 'Tidak konsisten'}</span></td></tr>`).join('');
}

// ---------------- skenario ----------------
const SCEN = {
  eks: { t: 'Eksisting', d: 'Kondisi terbangun saat ini (data bangunan)', u: null },
  moderat: { t: 'Moderat', d: '50% intensitas RDTR termanfaatkan (±10–15 th)', u: 0.5 },
  optimal: { t: 'Optimal RDTR', d: '100% intensitas & kepadatan rencana (akhir rencana 2047)', u: 1 },
  kustom: { t: 'Kustom', d: 'Tingkat pemanfaatan sesuai pengaturan', u: 'k' },
};
function A() {
  const v = id => +$(id).value;
  ['u', 'r2', 'r3', 'r4', 'k', 'pb', 'net'].forEach(k => $('#o-' + k).textContent = (k === 'u' || k === 'net') ? v('#a-' + k) + '%' : nf(v('#a-' + k), k === 'pb' ? 1 : 0));
  return { u: v('#a-u') / 100, net: v('#a-net') / 100, dens: { 'R-2': v('#a-r2'), 'R-3': v('#a-r3'), 'R-4': v('#a-r4'), 'R-1': v('#a-r2') * 1.3, 'K-1': v('#a-k'), 'K-2': v('#a-k'), 'K-3': v('#a-k') }, pb: v('#a-pb'), bps: v('#a-bps') || null, air: v('#a-air'), smp: v('#a-smp'), va: v('#a-va'), kk: v('#a-kk') || 3.5 };
}
function compute(key, a) {
  const pz = B.pz, rows = B.stats.blok_subzona, s = SCEN[key];
  const u = s.u === 'k' ? a.u : s.u;
  const byBlok = {};
  let pend = 0, lantai = 0, lantaiMax = 0, lantaiEks = 0, nbHun = 0;
  rows.forEach(r => {
    const b = byBlok[r.blok] = byBlok[r.blok] || { blok: r.blok, luas: 0, eks: 0, max: 0, pend: 0, nbH: 0, lantai: 0 };
    const at = RDTR.aturan(pz, r.kode, r.jalan);
    const mx = at && at.klb && BUILT.includes(r.kode) ? r.luas_m2 * at.klb : 0;
    b.luas += r.luas_m2; b.eks += r.lantai_m2; b.max += mx;
    const nh = r.nh ?? r.nb; const hun = r.kode.startsWith('R-') ? nh : r.kode.startsWith('K-') ? nh * 0.5 : 0;
    b.nbH += hun;
    if (u === null) { b.lantai += r.lantai_m2; }
    else { b.lantai += Math.max(r.lantai_m2, mx * u); b.pend += (r.luas_m2 / 1e4) * a.net * (a.dens[r.kode] || 0) * u; }
  });
  Object.values(byBlok).forEach(b => { if (u === null) b.pend = b.nbH * a.pb; pend += b.pend; lantai += b.lantai; lantaiMax += b.max; lantaiEks += b.eks; nbHun += b.nbH; });
  if (u === null && a.bps) { const f = a.bps / Math.max(1, pend); Object.values(byBlok).forEach(b => b.pend *= f); pend = a.bps; }
  const airDom = pend * a.air; const airTot = airDom * 1.2 * 1.2;
  const out = {
    pend, lantai, lantaiMax, lantaiEks, byBlok, u,
    dens: pend / B.stats.luas_ha,
    air: airTot / 86400, limbah: airDom * 0.8 / 86400, smp: pend * a.smp / 1000, listrik: pend / a.kk * a.va * 1.3 / 1e6,
    TK: pend / 1250, SD: pend / 1600, SMP: pend / 4800, SMA: pend / 4800, Posyandu: pend / 1250, BP: pend / 2500, Pustu: pend / 30000, Pkm: pend / 120000,
    tamanRT: pend / 250, tamanRW: pend / 2500, rthLing: (pend / 250 * 250 + pend / 2500 * 1250) / 1e4,
  };
  return out;
}
function scenarios() {
  $('#scen').innerHTML = Object.entries(SCEN).map(([k, s]) => `<div class="scen ${k === scen ? 'active' : ''}" data-s="${k}"><b>${s.t}</b><span>${s.d}</span></div>`).join('');
  document.querySelectorAll('.scen').forEach(c => c.onclick = () => { scen = c.dataset.s; document.querySelectorAll('.scen').forEach(x => x.classList.toggle('active', x === c)); runScen(); });
  document.querySelectorAll('[id^=a-]').forEach(i => i.oninput = runScen);
  runScen();
}
function runScen() {
  const a = A(); const R = {}; Object.keys(SCEN).forEach(k => R[k] = compute(k, a)); blokRes = R[scen];
  const keys = Object.keys(SCEN);
  const line = (l, f, d = 0, unit = '') => `<tr><td>${l}</td>${keys.map(k => `<td class="num ${k === scen ? 'hl' : ''}" style="${k === scen ? 'background:#eef8f2;font-weight:800' : ''}">${nf(f(R[k]), d)}${unit}</td>`).join('')}</tr>`;
  $('#t-scen').innerHTML = `<tr><th>Indikator</th>${keys.map(k => `<th class="num">${SCEN[k].t}</th>`).join('')}</tr>
    <tr><td colspan="5" style="background:#f6f9fc;font-weight:800">Daya tampung</td></tr>
    ${line('Penduduk (jiwa)', r => r.pend)}${line('Kepadatan bruto (jiwa/ha)', r => r.dens, 1)}
    ${line('Luas lantai terbangun (ha)', r => r.lantai / 1e4, 1)}${line('KLB rata-rata WP', r => r.lantai / (B.stats.luas_ha * 1e4), 3)}
    <tr><td colspan="5" style="background:#f6f9fc;font-weight:800">Kebutuhan prasarana</td></tr>
    ${line('Air bersih (L/detik)', r => r.air, 1)}${line('Air limbah (L/detik)', r => r.limbah, 1)}${line('Timbulan sampah (m³/hari)', r => r.smp, 1)}${line('Daya listrik terpasang (MVA)', r => r.listrik, 2)}
    <tr><td colspan="5" style="background:#f6f9fc;font-weight:800">Kebutuhan sarana (unit, SNI 03-1733-2004)</td></tr>
    ${line('TK / PAUD', r => Math.ceil(r.TK))}${line('SD / MI', r => Math.ceil(r.SD))}${line('SMP / MTs', r => Math.ceil(r.SMP))}${line('SMA / MA', r => Math.ceil(r.SMA))}
    ${line('Posyandu', r => Math.ceil(r.Posyandu))}${line('Balai pengobatan', r => Math.ceil(r.BP))}${line('Puskesmas pembantu', r => Math.ceil(r.Pustu))}${line('Puskesmas', r => Math.max(1, Math.ceil(r.Pkm)))}
    ${line('Taman RT / RW (unit)', r => Math.ceil(r.tamanRT) + Math.ceil(r.tamanRW))}${line('Luas taman lingkungan (ha)', r => r.rthLing, 1)}`;
  mk('c-scen', { type: 'bar', data: { labels: keys.map(k => SCEN[k].t), datasets: [
    { label: 'Penduduk (ribu jiwa)', data: keys.map(k => R[k].pend / 1000), backgroundColor: '#1e7fd0', yAxisID: 'y' },
    { label: 'Luas lantai (ha)', data: keys.map(k => R[k].lantai / 1e4), backgroundColor: '#2fb06f', yAxisID: 'y2' }] },
    options: { maintainAspectRatio: false, plugins: { title: { display: true, text: 'Perbandingan skenario' } }, scales: { y: { title: { display: true, text: 'ribu jiwa' } }, y2: { position: 'right', grid: { display: false }, title: { display: true, text: 'ha lantai' } } } } });
  // tabel per blok
  const bl = Object.values(blokRes.byBlok).sort((a, b) => a.blok.localeCompare(b.blok, 'id', { numeric: true }));
  $('#t-blok').innerHTML = `<tr><th>Blok</th><th class="num">Luas (ha)</th><th class="num">Lantai eksisting (ha)</th><th class="num">Lantai maks RDTR (ha)</th><th class="num">Sisa potensi (ha)</th><th class="num">KLB eks/maks</th><th class="num">Penduduk ${SCEN[scen].t}</th><th class="num">Kepadatan (jiwa/ha)</th></tr>` +
    bl.map(b => `<tr><td><b>${b.blok}</b></td><td class="num">${nf(b.luas / 1e4, 1)}</td><td class="num">${nf(b.eks / 1e4, 2)}</td><td class="num">${nf(b.max / 1e4, 1)}</td><td class="num">${nf(Math.max(0, b.max - b.eks) / 1e4, 1)}</td><td class="num">${nf(b.max ? b.eks / b.max * 100 : 0, 1)}%</td><td class="num">${nf(b.pend)}</td><td class="num">${nf(b.pend / (b.luas / 1e4), 1)}</td></tr>`).join('');
  paintMini();
}

// ---------------- peta mini per blok ----------------
function miniMap() {
  if (mm) { mm.getSource('blok').setData(blokGeo); mm.getSource('blok-lbl').setData(labelPts(blokGeo)); fit(); paintMini(); return; }
  mm = new maplibregl.Map({ container: 'mini-map', attributionControl: { compact: true }, style: { version: 8, glyphs: 'https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf',
    sources: { b: { type: 'raster', tiles: ['a', 'b', 'c'].map(s => `https://${s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png`), tileSize: 256, attribution: '© OpenStreetMap © CARTO' } },
    layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#eef3f7' } }, { id: 'b', type: 'raster', source: 'b' }] }, center: [111, -7.9], zoom: 11 });
  mm.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  mm.on('load', () => {
    mm.addSource('blok', { type: 'geojson', data: blokGeo });
    mm.addSource('blok-lbl', { type: 'geojson', data: labelPts(blokGeo) });
    mm.addLayer({ id: 'f', type: 'fill', source: 'blok', paint: { 'fill-color': '#ccc', 'fill-opacity': 0.8 } });
    mm.addLayer({ id: 'l', type: 'line', source: 'blok', paint: { 'line-color': '#0a2540', 'line-width': 1 } });
    mm.addLayer({ id: 't', type: 'symbol', source: 'blok-lbl', layout: { 'text-field': ['get', 'blok'], 'text-font': ['Noto Sans Medium'], 'text-size': 11 }, paint: { 'text-color': '#0a2540', 'text-halo-color': '#fff', 'text-halo-width': 1.5 } });
    mm.on('click', 'f', e => { const b = blokRes.byBlok[e.features[0].properties.blok]; if (!b) return; new maplibregl.Popup().setLngLat(e.lngLat).setHTML(`<b>Blok ${b.blok}</b><br>Luas ${nf(b.luas / 1e4, 1)} ha<br>Lantai eks. ${nf(b.eks / 1e4, 2)} ha · maks ${nf(b.max / 1e4, 1)} ha<br>Penduduk ${SCEN[scen].t}: ${nf(b.pend)} jiwa`).addTo(mm); });
    fit(); paintMini();
  });
  $('#mm-var').onchange = paintMini;
}
function fit() { const bb = B.stats.bbox; mm.fitBounds([[bb[0], bb[1]], [bb[2], bb[3]]], { padding: 20, duration: 0 }); }
function paintMini() {
  if (!mm || !mm.getLayer || !mm.getLayer('f')) return;
  const v = $('#mm-var').value; const vals = {};
  Object.values(blokRes.byBlok).forEach(b => { vals[b.blok] = v === 'sisa' ? Math.max(0, b.max - b.eks) / 1e4 : v === 'klbr' ? (b.max ? b.eks / b.max : 0) : v === 'pend' ? b.pend : b.pend / (b.luas / 1e4); });
  const arr = Object.values(vals).sort((a, b) => a - b); const mx = arr[arr.length - 1] || 1;
  const ramp = ['#e8f5ef', '#a8dfc2', '#4cbf86', '#1e9a8a', '#1460a8', '#0a2540'];
  const brk = [0, 0.2, 0.4, 0.6, 0.8].map(q => arr[Math.floor(q * (arr.length - 1))]);
  const expr = ['match', ['get', 'blok']]; Object.entries(vals).forEach(([k, x]) => { let i = 0; brk.forEach((t, j) => { if (x >= t) i = j; }); expr.push(k, ramp[Math.min(5, i + (x === mx ? 1 : 0))]); }); expr.push('#ccc');
  mm.setPaintProperty('f', 'fill-color', expr);
  const unit = v === 'sisa' ? 'ha' : v === 'klbr' ? '' : v === 'pend' ? 'jiwa' : 'jiwa/ha';
  $('#mm-leg').innerHTML = brk.map((t, i) => `<span style="margin-right:8px"><span class="sw" style="background:${ramp[i]}"></span> ≥ ${nf(v === 'klbr' ? t * 100 : t, v === 'pend' ? 0 : 1)}${v === 'klbr' ? '%' : ' ' + unit}</span>`).join('') + ` <span class="muted">· klik blok untuk detail</span>`;
}

/** titik label (pusat bbox poligon terbesar) – sumber terpisah agar kegagalan font tidak menghilangkan poligon */
function labelPts(fc) {
  return { type: 'FeatureCollection', features: fc.features.map(f => {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    let best = polys[0], ba = 0; polys.forEach(p => { const a = RDTR.ringArea(p[0]); if (a > ba) { ba = a; best = p; } });
    const xs = best[0].map(c => c[0]), ys = best[0].map(c => c[1]);
    return { type: 'Feature', properties: f.properties, geometry: { type: 'Point', coordinates: [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2] } };
  }) };
}
