/* =========================================================
   WebGIS RDTR Wonogiri – modul bersama
   (status WP, header, pemuat data, peraturan zonasi, simulasi, simbologi)
   ========================================================= */
const RDTR = (() => {
  const WP = {
    jatisrono: { id: 'jatisrono', nama: 'WP Perkotaan Jatisrono', pendek: 'Jatisrono', kode: 'VI', periode: '2027–2047' },
    baturetno: { id: 'baturetno', nama: 'WP Perkotaan Baturetno', pendek: 'Baturetno', kode: 'V', periode: '2027–2047' },
  };
  const BASE = (() => { const s = document.currentScript && document.currentScript.src; return s ? s.replace(/assets\/js\/common\.js.*$/, '') : './'; })();
  const DATA = BASE + 'data/';
  const JALAN = { ART: 'Jalan Arteri', KOL: 'Jalan Kolektor', LOK: 'Jalan Lokal', LING: 'Jalan Lingkungan' };

  // ---------------- state WP ----------------
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function getWP() {
    const u = new URLSearchParams(location.search).get('wp');
    if (u && WP[u]) return u;
    const s = store('rdtr_wp'); return (s && WP[s]) ? s : 'jatisrono';
  }
  let current = getWP();
  function setWP(id) {
    if (!WP[id] || id === current) return;
    current = id; store('rdtr_wp', id);
    const u = new URL(location.href); u.searchParams.set('wp', id); history.replaceState(null, '', u);
    document.querySelectorAll('.wp-tabs button').forEach(b => b.classList.toggle('active', b.dataset.wp === id));
    document.querySelectorAll('[data-wp-link]').forEach(a => { const h = new URL(a.href); h.searchParams.set('wp', id); a.href = h; });
    window.dispatchEvent(new CustomEvent('wpchange', { detail: id }));
  }

  // ---------------- header ----------------
  const ICON = {
    home: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11l9-8 9 8v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2z"/></svg>',
    map: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg>',
    cube: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M12 22V12M21 7l-9 5-9-5"/></svg>',
    book: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h10a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z"/><path d="M18 20h2V6"/></svg>',
    chart: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  };
  const PAGES = [
    ['index.html', 'Beranda', 'home'], ['peta2d.html', 'Peta 2D', 'map'], ['peta3d.html', 'Peta 3D', 'cube'],
    ['zonasi.html', 'Peraturan Zonasi', 'book'], ['analisis.html', 'Analisis & Skenario', 'chart'],
  ];
  function renderHeader(active) {
    const wpTabs = () => `<div class="wp-tabs" role="tablist">${Object.values(WP).map(w => `<button data-wp="${w.id}" class="${w.id === current ? 'active' : ''}" role="tab">${w.pendek}</button>`).join('')}</div>`;
    const links = (cls) => PAGES.map(([h, t, i]) => `<a data-wp-link href="${h}?wp=${current}" class="${h === active ? 'active' : ''}">${ICON[i]}<span class="lbl">${t}</span></a>`).join('');
    const hdr = document.createElement('header');
    hdr.className = 'app-header';
    hdr.innerHTML = `
      <a class="brand" href="index.html?wp=${current}" data-wp-link>
        <div class="logos">
          <div class="chip gdrc" title="GDRC – Geospatial & Disaster Research Center"><img src="${BASE}assets/img/logo-gdrc-icon.png" alt="GDRC"></div>
          <div class="chip" title="Universitas Islam Bandung"><img src="${BASE}assets/img/logo-unisba.png" alt="Unisba"></div>
          <div class="chip" title="Kabupaten Wonogiri"><img src="${BASE}assets/img/logo-wonogiri.png" alt="Wonogiri"></div>
        </div>
        <div class="title"><b>WebGIS RDTR Wonogiri</b><span>Rencana Detail Tata Ruang · Kabupaten Wonogiri</span></div>
      </a>
      <nav class="nav">${links()}</nav>
      ${wpTabs()}
      <button class="hamb" aria-label="Menu"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>`;
    document.body.prepend(hdr);
    const drawer = document.createElement('div'); drawer.className = 'drawer'; drawer.innerHTML = links();
    document.body.prepend(drawer);
    const bar = document.createElement('div'); bar.className = 'wpbar'; bar.innerHTML = wpTabs();
    document.body.prepend(bar);
    hdr.querySelector('.hamb').onclick = () => drawer.classList.toggle('open');
    document.querySelectorAll('.wp-tabs button').forEach(b => b.onclick = () => setWP(b.dataset.wp));
    document.addEventListener('click', e => { if (!drawer.contains(e.target) && !hdr.querySelector('.hamb').contains(e.target)) drawer.classList.remove('open'); });
  }

  // ---------------- data ----------------
  const cache = {};
  function json(path) {
    if (!cache[path]) cache[path] = fetch(DATA + path).then(r => { if (!r.ok) throw new Error(path + ' ' + r.status); return r.json(); });
    return cache[path];
  }
  const load = {
    subzona: () => json('subzona.json').then(d => d.subzona),
    pz: wp => json(`${wp}/pz.json`), itbx: wp => json(`${wp}/itbx.json`), stats: wp => json(`${wp}/stats.json`),
    pola: wp => json(`${wp}/pola_ruang.geojson`), struktur: wp => json(`${wp}/struktur.geojson`),
    blok: wp => json(`${wp}/blok.geojson`), swp: wp => json(`${wp}/swp.geojson`), batas: wp => json(`${wp}/batas_wp.geojson`),
    bgIndex: wp => json(`${wp}/bangunan/index.json`), bg: (wp, f) => json(`${wp}/bangunan/${f}`),
    rtrw: () => json('rtrw/pola_ruang_rtrw.geojson'), overlay: () => json('rtrw/overlay_rdtr_rtrw.json'),
  };
  async function bundle(wp) {
    const [sz, pz, itbx, stats] = await Promise.all([load.subzona(), load.pz(wp), load.itbx(wp), load.stats(wp)]);
    return { wp, sz, pz, itbx, stats };
  }

  // ---------------- format ----------------
  const nf = (n, d = 0) => (n === null || n === undefined || isNaN(n)) ? '–' : Number(n).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
  const rgb = (a, al) => al === undefined ? `rgb(${a[0]},${a[1]},${a[2]})` : `rgba(${a[0]},${a[1]},${a[2]},${al})`;
  const hex = a => '#' + a.map(x => x.toString(16).padStart(2, '0')).join('');
  const textOn = a => (a[0] * 0.299 + a[1] * 0.587 + a[2] * 0.114) > 150 ? '#10233a' : '#ffffff';
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------------- peraturan zonasi ----------------
  /** Ambil ketentuan intensitas + tata bangunan untuk kode subzona & kelas jalan */
  function aturan(pz, kode, jalan) {
    const I = pz.intensitas[kode];
    if (!I) return null;
    let r, jl = jalan || 'LING';
    if (pz.mode === 'jalan') {
      const j = jl === 'ART' ? 'KOL' : jl;
      r = Object.assign({}, I[j] || I.LING); r.jalan = j;
    } else {
      r = Object.assign({}, I); r.jalan = jl;
      r.gsb = pz.gsb_kelas ? pz.gsb_kelas[jl] : null;
    }
    return r;
  }
  function stLetter(s) { if (!s || s === '-') return 'N'; if (s === 'I') return 'I'; if (s === 'X') return 'X'; if (s[0] === 'T') return 'T'; if (s[0] === 'B') return 'B'; return 'N'; }
  function stBadge(s) { const l = stLetter(s); return `<span class="st st-${l}" title="${esc(s)}">${esc(s === '-' ? '–' : s)}</span>`; }
  /** status ITBX satu baris kegiatan pada kode subzona */
  function itbxStatus(itbx, row, kode) { const zi = itbx.zones.indexOf(kode); return zi < 0 ? null : itbx.status[row[4][zi]]; }
  function itbxCounts(itbx, kode) {
    const zi = itbx.zones.indexOf(kode); const c = { I: 0, T: 0, B: 0, X: 0, N: 0 };
    if (zi < 0) return null;
    itbx.rows.forEach(r => c[stLetter(itbx.status[r[4][zi]])]++);
    return c;
  }
  function legendText(itbx, s) {
    return s.split(',').map(c => `<b>${esc(c)}</b>: ${esc(itbx.legend[c] || '')}`).join('<br>');
  }

  // ---------------- simulasi intensitas ----------------
  /** input: {L, tapak, lantai, tinggiLantai, hijau, kegiatanStatus, krb}; aturan r */
  function simulasi(r, inp, wp, pz) {
    const out = { checks: [], lim: {} };
    if (!r || r.kdb === null || r.kdb === undefined) { out.na = true; return out; }
    let kdb = r.kdb, kdh = r.kdh;
    const notes = [];
    const st = inp.kegiatanStatus;
    if (st && wp === 'jatisrono' && st.split(',').includes('T2')) { kdb = +(kdb * 0.9).toFixed(1); notes.push('T2: KDB dikurangi 10% dari aturan dasar'); }
    if (inp.krb && wp === 'baturetno' && /banjir/i.test(inp.krb) && kdh !== null) { kdh = kdh + 10; notes.push('Ketentuan khusus rawan banjir: KDH +10%'); }
    const L = +inp.L, tp = +inp.tapak, lt = Math.max(1, +inp.lantai), th = +inp.tinggiLantai || 4, hj = +inp.hijau;
    const KDB = L > 0 ? tp / L * 100 : 0, KLB = L > 0 ? tp * lt / L : 0, KDH = L > 0 ? hj / L * 100 : 0, TB = lt * th;
    out.val = { KDB, KLB, KDH, TB, luasLantai: tp * lt };
    out.lim = { kdb, klb: r.klb, kdh, tb: r.tb, kav: r.kav, tapakMax: L * kdb / 100, lantaiMax: r.klb !== null ? L * r.klb : null, hijauMin: kdh !== null ? L * kdh / 100 : null };
    const maxLt1 = r.klb && tp > 0 ? Math.floor(r.klb * L / tp + 1e-9) : null;
    const maxLt2 = r.tb ? Math.floor(r.tb / th + 1e-9) : null;
    out.lim.lantaiMaksJml = [maxLt1, maxLt2].filter(x => x !== null).reduce((a, b) => Math.min(a, b), Infinity);
    if (!isFinite(out.lim.lantaiMaksJml)) out.lim.lantaiMaksJml = null;
    const add = (ok, t) => out.checks.push({ ok, t });
    add(KDB <= kdb + 1e-9, `KDB (tapak ÷ luas kaveling): <b>${nf(KDB, 1)}%</b> ≤ ${nf(kdb, 1)}%`);
    if (r.klb !== null && r.klb !== undefined) add(KLB <= r.klb + 1e-9, `KLB maksimum: <b>${nf(KLB, 2)}</b> ≤ ${nf(r.klb, 2)}`);
    else add(null, 'KLB: tidak diatur');
    if (kdh !== null && kdh !== undefined) add(KDH >= kdh - 1e-9, `KDH (area hijau): <b>${nf(KDH, 1)}%</b> ≥ ${nf(kdh, 1)}%`);
    if (r.tb) add(TB <= r.tb + 1e-9, `Tinggi bangunan: <b>${nf(TB, 1)} m</b> ≤ ${nf(r.tb, 1)} m`);
    else add(null, 'Tinggi bangunan maksimum: tidak diatur');
    if (r.kav) add(L >= r.kav, `Luas kaveling minimum: <b>${nf(L)} m²</b> ≥ ${nf(r.kav)} m²`);
    add(KDB + KDH <= 100.0001, `Tapak + hijau tidak melebihi kaveling: <b>${nf(KDB + KDH, 1)}%</b> ≤ 100%`);
    if (st) {
      const l = stLetter(st);
      add(l !== 'X', `Status kegiatan (ITBX): ${stBadge(st)} ${l === 'X' ? 'tidak diizinkan' : l === 'I' ? 'diizinkan' : l === 'T' ? 'diizinkan terbatas' : 'diizinkan bersyarat'}`);
    }
    out.notes = notes;
    out.ok = out.checks.every(c => c.ok !== false);
    return out;
  }

  // ---------------- simbologi struktur ruang (Permen ATR/BPN 14/2021 Tabel VII.16) ----------------
  const LINE = {
    'Jalan Arteri Primer': { c: [255, 81, 0], w: 4.5, o: [0, 0, 0] },
    'Jalan Kolektor Primer': { c: [255, 140, 0], w: 3.6 },
    'Jalan Lokal Primer': { c: [155, 90, 255], w: 2.4 },
    'Jalan Lingkungan Primer': { c: [130, 130, 130], w: 1.2 },
    'Saluran Udara Tegangan Ekstra Tinggi (SUTET)': { c: [255, 0, 0], w: 3, d: [3, 1.5] },
    'Saluran Udara Tegangan Menengah (SUTM)': { c: [0, 90, 230], w: 2, d: [3, 1.5] },
    'Saluran Udara Tegangan Rendah (SUTR)': { c: [255, 0, 0], w: 1.2, d: [2, 1.5] },
    'Jaringan Serat Optik': { c: [60, 170, 0], w: 1.6, d: [4, 2] },
    'Telepon FIxed Line': { c: [60, 170, 0], w: 1.6, d: [1, 1.5] },
    'Jaringan Irigasi Primer': { c: [0, 76, 168], w: 2.4 },
    'Jaringan Irigasi Sekunder': { c: [255, 0, 0], w: 1.8 },
    'Jaringan Distribusi Pembagi': { c: [0, 92, 230], w: 1.6, d: [2, 1] },
    'Jaringan Drainase Primer': { c: [0, 76, 168], w: 2.2 },
    'Jaringan Drainase Sekunder': { c: [255, 0, 0], w: 1.6 },
    'Jaringan Drainase Tersier': { c: [169, 0, 230], w: 1 },
    'Pipa Tinja': { c: [230, 152, 0], w: 1.6 },
    'Pipa Non Tinja': { c: [0, 196, 255], w: 1.6 },
    'Jaringan Sistem Pengelolaan Air Limbah Non Domestik': { c: [168, 112, 0], w: 1.6 },
    'Jalur Persampahan': { c: [170, 110, 0], w: 1.6, d: [2, 1] },
    'Jalur Evakuasi Bencana': { c: [255, 0, 255], w: 2.4, d: [3, 1] },
    'Jaringan Pejalan Kaki': { c: [0, 0, 0], w: 1.4, d: [1, 1] },
  };
  const POINT = {
    'Pusat Pelayanan Kota/Kawasan Perkotaan': { bg: [255, 85, 0], t: 'PPK', s: 'circle', z: 34 },
    'Sub Pusat Pelayanan Kota/Kawasan Perkotaan': { bg: [255, 180, 0], t: 'SPPK', s: 'circle', z: 30 },
    'Pusat Lingkungan Kelurahan/Desa': { bg: [255, 255, 0], t: 'PL', s: 'circle', z: 24 },
    'Terminal Penumpang Tipe B': { bg: [255, 0, 0], t: 'T-B', s: 'square' },
    'Terminal Penumpang Tipe C': { bg: [142, 103, 253], t: 'T-C', s: 'square' },
    'Gardu Distribusi': { bg: [255, 170, 0], t: 'GD', s: 'square' },
    'Pembangkit Listrik Tenaga Surya (PLTS)': { bg: [255, 170, 0], t: 'PLTS', s: 'circle' },
    'Menara Base Transceiver Station (BTS)': { bg: [60, 170, 0], t: 'BTS', s: 'tri' },
    'Prasarana Irigasi': { bg: [0, 90, 230], t: 'PI', s: 'square' },
    'Pintu Air': { bg: [0, 90, 230], t: 'PA', s: 'square' },
    'Bangunan Penampung Air': { bg: [0, 90, 230], t: 'BPA', s: 'circle' },
    'Sumur Pompa': { bg: [0, 169, 230], t: 'SP', s: 'circle' },
    'Bangunan Penangkap Mata Air': { bg: [0, 90, 230], t: 'MA', s: 'circle' },
    'Bangunan Pelengkap Drainase': { bg: [0, 90, 230], t: 'BD', s: 'square' },
    'IPAL Kota': { bg: [130, 70, 0], t: 'IPAL', s: 'square' },
    'IPAL Skala Kawasan Tertentu/Permukiman': { bg: [190, 130, 0], t: 'IPAL', s: 'square' },
    'Sub-sistem Pengolahan Setempat': { bg: [168, 112, 0], t: 'SPS', s: 'square' },
    'Sistem Pengelolaan Limbah Bahan Berbahaya dan Beracun (B3)': { bg: [130, 70, 0], t: 'B3', s: 'circle' },
    'Infrastruktur Sistem Pengelolaan Air Limbah Non Domestik': { bg: [135, 135, 135], t: 'ND', s: 'square' },
    'Tempat Pengelolaan Sampah Reuse, Reduce, Recycle (TPS3R)': { bg: [60, 170, 0], t: '3R', s: 'circle' },
    'Tempat Evakuasi Sementara': { bg: [255, 0, 197], t: 'TES', s: 'square' },
    'Tempat Evakuasi Akhir': { bg: [255, 0, 197], t: 'TEA', s: 'square' },
  };
  const SYS = {
    pusat: 'Pusat Pelayanan', transportasi: 'Jaringan Transportasi', energi: 'Jaringan Energi', telekomunikasi: 'Jaringan Telekomunikasi',
    sda: 'Jaringan Sumber Daya Air', airminum: 'Jaringan Air Minum', drainase: 'Jaringan Drainase', limbah: 'Air Limbah & Limbah B3',
    sampah: 'Jaringan Persampahan', lainnya: 'Prasarana Lainnya (Evakuasi)',
  };
  const STSJRN = { 1: 'Rencana jaringan baru', 2: 'Pengembangan kondisi eksisting', 3: 'Kondisi eksisting' };
  function iconCanvas(nm, scale = 2) {
    const p = POINT[nm] || { bg: [110, 120, 130], t: '•', s: 'circle' };
    const size = (p.z || 26) * scale, c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'), r = size / 2, pad = 2 * scale;
    g.fillStyle = rgb(p.bg); g.strokeStyle = '#111'; g.lineWidth = 1.6 * scale;
    g.beginPath();
    if (p.s === 'square') { const k = pad; g.roundRect ? g.roundRect(k, k, size - 2 * k, size - 2 * k, 5 * scale) : g.rect(k, k, size - 2 * k, size - 2 * k); }
    else if (p.s === 'tri') { g.moveTo(r, pad); g.lineTo(size - pad, size - pad); g.lineTo(pad, size - pad); g.closePath(); }
    else g.arc(r, r, r - pad, 0, Math.PI * 2);
    g.fill(); g.stroke();
    g.fillStyle = textOn(p.bg); g.textAlign = 'center'; g.textBaseline = 'middle';
    const fs = (p.t.length >= 4 ? 8 : p.t.length === 3 ? 9.5 : 11) * scale;
    g.font = `800 ${fs}px "Plus Jakarta Sans",Arial,sans-serif`;
    g.fillText(p.t, r, p.s === 'tri' ? r + 3 * scale : r + 0.5);
    return c;
  }

  // ---------------- warna RTRW (Permen ATR/BPN 14/2021 Tabel VII.7) ----------------
  const RTRW = {
    'Kawasan Tanaman Pangan': [200, 245, 70], 'Sempadan Sungai': [5, 215, 215], 'Kawasan Perkebunan': [175, 175, 55],
    'Kawasan Permukiman Perdesaan': [235, 155, 60], 'Kawasan Permukiman Perkotaan': [245, 155, 30], 'Kawasan Sekitar Danau Atau Waduk': [90, 200, 220],
    'Kawasan Hutan Produksi Terbatas': [75, 155, 55], 'Kawasan Perikanan Tangkap': [100, 155, 210], 'Kawasan Peruntukan Industri': [105, 0, 0],
    'Kawasan Hutan Lindung': [50, 95, 40], 'Kawasan Keunikan Bentang Alam': [180, 135, 150], 'Kawasan Hutan Produksi Tetap': [125, 180, 55],
    'Kawasan Perikanan Budidaya': [130, 185, 210], 'Sempadan Pantai': [5, 215, 215], 'Cagar Alam': [70, 70, 165],
  };

  // ---------------- IHBI (RTH) ----------------
  const IHBI = { 'RTH-2': [1, 2.5], 'RTH-3': [1, 2.0], 'RTH-4': [1, 1.8], 'RTH-7': [1, 1.3], 'RTH-8': [1, 1.5], 'PS': [0.5, 1], 'CB': [0.1, 1], 'P-1': [0.1, 1], 'P-2': [0.1, 1], 'P-3': [0.1, 1], 'P-4': [0.1, 1], 'BA': [0.2, 1] };

  // ---------------- panel informasi (dipakai 2D & 3D) ----------------
  /**
   * ctx: {wp, B (bundle), pola (props), bangunan (props|null), struktur (props|null), onSim(res, inp), hooks}
   */
  function infoPanel(el, ctx) {
    const { B, pola } = ctx; const { sz, pz, itbx } = B;
    if (ctx.struktur && !pola) { el.innerHTML = strukturHTML(ctx.struktur); return; }
    const kode = pola.kode, m = sz[kode] || { nama: pola.NAMOBJ, zona: '', rgb: [200, 200, 200], jenis: '' };
    const jalan = (ctx.bangunan && ctx.bangunan.j) || pola.jalan || 'LING';
    const tabs = [['zon', 'Zonasi'], ['int', 'Intensitas'], ['tb', 'Tata Bangunan'], ['itbx', 'Kegiatan (ITBX)'], ['sim', 'Simulasi'], ['sar', 'Sarpras'], ['ket', 'Ketentuan Khusus']];
    if (ctx.bangunan) tabs.unshift(['bgn', 'Bangunan']);
    el.innerHTML = `
      <div class="info-head">
        <div class="big" style="background:${rgb(m.rgb)};color:${textOn(m.rgb)}">${esc(kode)}</div>
        <div class="t"><b>${esc(m.nama)}</b><span>${esc(m.zona)} · ${esc(m.jenis)}</span></div>
      </div>
      <div class="tabs">${tabs.map(([k, t], i) => `<button data-t="${k}" class="${i === 0 ? 'active' : ''}">${t}</button>`).join('')}</div>
      <div class="panel-b" id="info-body"></div>`;
    const body = el.querySelector('#info-body');
    const render = (t) => {
      el.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.t === t));
      body.innerHTML = '';
      if (t === 'bgn') body.innerHTML = bangunanHTML(ctx, kode, jalan);
      if (t === 'zon') body.innerHTML = zonasiHTML(ctx, m);
      if (t === 'int') body.innerHTML = intensitasHTML(pz, kode, jalan);
      if (t === 'tb') body.innerHTML = tataBangunanHTML(pz, kode, jalan);
      if (t === 'sar') body.innerHTML = sarprasHTML(pz, kode);
      if (t === 'ket') body.innerHTML = ketsusHTML(pz, pola);
      if (t === 'itbx') itbxTab(body, itbx, kode);
      if (t === 'sim') simTab(body, ctx, kode, jalan);
    };
    el.querySelectorAll('.tabs button').forEach(b => b.onclick = () => render(b.dataset.t));
    render(ctx.startTab && tabs.some(t => t[0] === ctx.startTab) ? ctx.startTab : tabs[0][0]);
  }
  function kvs(items) { return `<div class="kv">${items.filter(x => x[1] !== undefined && x[1] !== null && x[1] !== '').map(([k, v]) => `<div class="it"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('')}</div>`; }
  function zonasiHTML(ctx, m) {
    const p = ctx.pola, W = WP[ctx.wp];
    return kvs([
      ['Nama Objek', esc(p.NAMOBJ)], ['Zona', esc(m.zona)], ['Sub-zona / Kode', `${esc(m.nama)} (${esc(p.kode)})`], ['Jenis Rencana Pola Ruang', 'Zona ' + esc(m.jenis)],
      ['Wilayah Perencanaan', `${esc(W.nama)} (WP ${W.kode})`], ['SWP / Blok', `SWP ${esc(p.swp)} · Blok ${esc(p.blok)}${p.sbl ? ' · Sub-blok ' + esc(p.sbl) : ''}`],
      ['Administrasi', `${p.desa ? 'Desa/Kel. ' + esc(p.desa) : ''}${p.kec ? ', Kec. ' + esc(p.kec) : ''}`],
      ['Luas Poligon', `${nf(p.luas)} m² (${nf(p.luas / 1e4, 3)} ha)`],
      ['Kelas jalan acuan (terdekat)', JALAN[p.jalan] || '–'],
      ['Bangunan eksisting di poligon', `${nf(p.nb)} bangunan · tapak ${nf(p.tp)} m²`],
      ['KDB / KLB eksisting (indikatif)', `${nf(p.kdbe, 1)}% / ${nf(p.klbe, 2)}`],
      ['Lahan Pertanian Pangan Berkelanjutan', p.lp2b ? 'Ya (' + esc(p.lp2b) + ')' : 'Tidak'],
      ['Kawasan Rawan Bencana', esc(p.krb) || 'Tidak ada'],
      ['KKOP', esc(p.kkop) || 'Tidak ada'], ['Cagar Budaya', esc(p.cagbud) || 'Tidak ada'], ['Teknik Pengaturan Zonasi', esc(p.tpz) || 'Tidak ada'],
    ]);
  }
  function bangunanHTML(ctx, kode, jalan) {
    const b = ctx.bangunan, r = aturan(ctx.B.pz, kode, jalan);
    let s = kvs([
      ['ID Bangunan', '#' + b.id], ['Desa/Kel.', esc(b.d)],
      ['Tinggi bangunan (Open Buildings 2.5D)', `${nf(b.h, 1)} m`], ['Estimasi jumlah lantai', `${b.lt} lantai (asumsi 4 m/lantai)`],
      ['Luas tapak (footprint)', `${nf(b.a)} m²`], ['Luas lantai estimasi', `${nf(b.a * b.lt)} m²`],
      ['Kelas jalan terdekat', `${JALAN[b.j] || '–'} (±${nf(b.dj)} m)`], ['Berada di LP2B', b.k ? 'Ya' : 'Tidak'],
    ]);
    if (r && r.tb) {
      const ok = b.h <= r.tb;
      s += `<div class="verdict ${ok ? 'ok' : 'no'}">${ok ? '✔ Tinggi sesuai' : '✖ Tinggi melebihi'} ketentuan TB maks ${nf(r.tb)} m (${esc(kode)}, ${JALAN[r.jalan] || ''})</div>`;
    } else if (['BA', 'PS', 'BJ', 'P-1'].includes(kode)) {
      s += `<div class="verdict no">⚠ Bangunan berada pada ${esc(kode)} – perlu verifikasi kesesuaian (zona dengan pembatasan bangunan).</div>`;
    }
    s += `<p class="tiny muted" style="margin-top:10px">Tinggi bangunan bersumber dari data 2.5D (Google Open Buildings) pada data yang Bapak/Ibu siapkan; nilai bersifat indikatif dan perlu verifikasi lapangan.</p>`;
    return s;
  }
  function intensitasHTML(pz, kode, jalan) {
    const head = pz.mode === 'jalan' ? `<p class="small muted">Ketentuan intensitas di WP ini dibedakan menurut kelas jalan. Kelas acuan untuk objek ini: <b>${JALAN[jalan === 'ART' ? 'KOL' : jalan] || '-'}</b>.</p>` : '';
    const r = aturan(pz, kode, jalan);
    if (!r) return `<p class="muted">Ketentuan intensitas untuk ${esc(kode)} belum tersedia pada dokumen.</p>`;
    let s = head + `<div class="kv2" style="grid-template-columns:repeat(3,1fr)">
      <div class="int-card"><div class="v">${r.kdb === null ? '–' : nf(r.kdb) + '%'}</div><div class="k">KDB maks</div></div>
      <div class="int-card"><div class="v">${r.klb === null ? '–' : nf(r.klb, 2)}</div><div class="k">KLB maks</div></div>
      <div class="int-card"><div class="v">${r.kdh === null ? '–' : nf(r.kdh) + '%'}</div><div class="k">KDH min</div></div>
      <div class="int-card"><div class="v">${r.ktb === null || r.ktb === undefined ? '–' : nf(r.ktb, 2)}</div><div class="k">KTB maks</div></div>
      <div class="int-card"><div class="v">${r.kav ? nf(r.kav) + ' m²' : '–'}</div><div class="k">Kaveling min</div></div>
      <div class="int-card"><div class="v">${r.tb ? nf(r.tb) + ' m' : '–'}</div><div class="k">Tinggi maks</div></div></div>`;
    if (pz.mode === 'jalan') {
      const I = pz.intensitas[kode];
      s += `<h4 style="margin-top:14px;font-size:13px">Perbandingan menurut kelas jalan</h4><table class="t"><tr><th></th><th>Kolektor</th><th>Lokal</th><th>Lingkungan</th></tr>
        ${[['KDB maks (%)', 'kdb', 0], ['KLB maks', 'klb', 2], ['KDH min (%)', 'kdh', 0], ['KTB maks', 'ktb', 2]].map(([l, k, d]) => `<tr><td>${l}</td>${['KOL', 'LOK', 'LING'].map(j => `<td class="num">${I[j][k] === null ? '–' : nf(I[j][k], d)}</td>`).join('')}</tr>`).join('')}</table>`;
    }
    s += `<p class="tiny muted" style="margin-top:10px">Sumber: ${esc(pz.sumber)}</p>`;
    return s;
  }
  function tataBangunanHTML(pz, kode, jalan) {
    const r = aturan(pz, kode, jalan);
    if (!r) return '<p class="muted">Belum tersedia.</p>';
    let s = kvs([
      ['Tinggi Bangunan (TB) maksimum', r.tb ? nf(r.tb, 1) + ' m' : '–'],
      ['Garis Sempadan Bangunan (GSB) minimum', r.gsb !== null && r.gsb !== undefined ? nf(r.gsb, 2) + ' m dari as jalan (' + (JALAN[r.jalan] || '') + ')' : '–'],
      ['Jarak Antar Bangunan (JAB) minimum', r.jab !== null && r.jab !== undefined ? nf(r.jab, 1) + ' m' : '–'],
      ['Jarak Bebas Samping (JBS) minimum', r.jbs !== null && r.jbs !== undefined ? nf(r.jbs, 1) + ' m' : '–'],
      ['Jarak Bebas Belakang (JBB) minimum', r.jbb !== null && r.jbb !== undefined ? nf(r.jbb, 1) + ' m' : (pz.mode === 'jalan' ? 'tidak diatur tersendiri' : '–')],
    ]);
    if (pz.mode === 'jalan') {
      const I = pz.intensitas[kode];
      s += `<table class="t" style="margin-top:12px"><tr><th></th><th>Kolektor</th><th>Lokal</th><th>Lingkungan</th></tr>
        ${[['TB maks (m)', 'tb', 0], ['GSB min (m)', 'gsb', 2], ['JAB min (m)', 'jab', 0], ['JBS min (m)', 'jbs', 0]].map(([l, k, d]) => `<tr><td>${l}</td>${['KOL', 'LOK', 'LING'].map(j => `<td class="num">${I[j][k] === null ? '–' : nf(I[j][k], d)}</td>`).join('')}</tr>`).join('')}</table>
        <ul class="clean small" style="margin-top:10px">${pz.catatan_tb.map(c => `<li>${esc(c)}</li>`).join('')}</ul>`;
    } else if (pz.gsb_aturan) s += `<p class="small" style="margin-top:10px">${esc(pz.gsb_aturan)}</p>`;
    return s;
  }
  function sarprasHTML(pz, kode) {
    const s = pz.sarpras && pz.sarpras[kode];
    if (!s) return `<div class="notice">Ketentuan prasarana dan sarana minimal untuk WP ini belum tersedia dalam format digital pada bahan yang diberikan (pada bahan FGD 2 berupa gambar). Silakan merujuk dokumen lampiran resmi.</div>`;
    return Object.entries(s).map(([k, v]) => `<details class="box" open><summary>${esc(k)}</summary><div class="small" style="margin-top:6px">${v && v !== '-' ? esc(v).replace(/•/g, '<br>•').replace(/^<br>/, '') : '–'}</div></details>`).join('') + `<p class="tiny muted">Sumber: Lampiran V.C Ketentuan Prasarana dan Sarana Minimal.</p>`;
  }
  function ketsusHTML(pz, p) {
    const act = [];
    if (p.lp2b) act.push('LP2B'); if (p.krb) act.push('KRB');
    if (p.kode === 'PS') act.push('SMP');
    const keys = Object.keys(pz.ketsus || {});
    return `<p class="small">Ketentuan khusus yang <b>berlaku pada poligon ini</b> ditandai hijau.</p>` + keys.map(k => {
      const kk = pz.ketsus[k]; const on = act.includes(k);
      return `<details class="box" ${on ? 'open' : ''} style="${on ? 'border-color:#9fdcb8;background:#f4fbf7' : ''}"><summary>${on ? '● ' : ''}${esc(kk.judul)}</summary><ul class="clean small" style="margin-top:6px">${kk.isi.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>`;
    }).join('') + (p.krb ? `<p class="small"><b>Kawasan rawan bencana pada poligon:</b> ${esc(p.krb)}</p>` : '');
  }
  function itbxTab(body, itbx, kode) {
    const c = itbxCounts(itbx, kode);
    if (!c) { body.innerHTML = `<div class="notice">Sub-zona ${esc(kode)} tidak tercantum dalam matriks ITBX WP ini.</div>`; return; }
    const zi = itbx.zones.indexOf(kode);
    body.innerHTML = `<div class="counts">
        <div class="st-I">${nf(c.I)}<span>Diizinkan (I)</span></div><div class="st-T">${nf(c.T)}<span>Terbatas (T)</span></div>
        <div class="st-B">${nf(c.B)}<span>Bersyarat (B)</span></div><div class="st-X">${nf(c.X)}<span>Tidak (X)</span></div></div>
      <div class="row" style="margin:6px 0"><input type="search" placeholder="Cari kegiatan / kode KBLI…" id="it-q">
        <select id="it-f" style="max-width:120px"><option value="">Semua</option><option>I</option><option>T</option><option>B</option><option>X</option></select></div>
      <div class="act-list" id="it-list"></div><div class="tiny muted" id="it-n" style="margin-top:4px"></div>
      <details class="box"><summary>Keterangan kode T / B</summary><div class="small" style="margin-top:6px">${Object.entries(itbx.legend).map(([k, v]) => `<div style="margin:3px 0">${stBadge(k)} ${esc(v)}</div>`).join('')}</div></details>`;
    const q = body.querySelector('#it-q'), f = body.querySelector('#it-f'), list = body.querySelector('#it-list'), n = body.querySelector('#it-n');
    const draw = () => {
      const s = q.value.trim().toLowerCase(), ff = f.value;
      const rows = itbx.rows.filter(r => { const st = itbx.status[r[4][zi]]; return (!ff || stLetter(st) === ff) && (!s || r[2].toLowerCase().includes(s) || r[1].includes(s)); });
      list.innerHTML = rows.slice(0, 300).map(r => { const st = itbx.status[r[4][zi]]; return `<div class="act"><span class="kb">${r[1]}</span><span class="nm">${esc(r[2])}</span>${stBadge(st)}</div>`; }).join('') || '<div class="act muted">Tidak ada kegiatan.</div>';
      n.textContent = `${nf(rows.length)} kegiatan${rows.length > 300 ? ' (300 pertama ditampilkan)' : ''}`;
    };
    q.oninput = draw; f.onchange = draw; draw();
  }
  function simTab(body, ctx, kode, jalan0) {
    const { B } = ctx; const pz = B.pz, itbx = B.itbx, b = ctx.bangunan;
    const kj = pz.mode === 'jalan' ? ['KOL', 'LOK', 'LING'] : pz.kelas_jalan;
    const j0 = pz.mode === 'jalan' && jalan0 === 'ART' ? 'KOL' : jalan0;
    const r0 = aturan(pz, kode, j0);
    if (!r0 || r0.kdb === null) { body.innerHTML = `<div class="notice">Sub-zona ${esc(kode)} tidak memiliki ketentuan KDB/KLB yang dapat disimulasikan (zona tidak untuk bangunan).</div>`; return; }
    const defL = ctx.simL || (b ? Math.max(Math.round(b.a / Math.max(0.2, r0.kdb / 100) * 1.05), r0.kav || 0) : 200);
    const defT = b ? Math.round(b.a) : Math.round(defL * r0.kdb / 100 * 0.8);
    const defLt = b ? b.lt : 2;
    body.innerHTML = `
      <p class="small muted" style="margin-top:0">Uji usulan bangunan terhadap ketentuan ${esc(kode)}. ${b ? 'Nilai awal diambil dari bangunan terpilih; luas kaveling diperkirakan, silakan sesuaikan dengan sertifikat.' : 'Masukkan luas kaveling sesuai sertifikat atau gambar deliniasi.'}</p>
      <label class="f">Luas kaveling / persil (m²)</label>
      <div class="row"><input type="number" id="s-L" value="${defL}" min="1">${ctx.onDraw ? '<button class="btn sm" id="s-draw" title="Gambar kaveling di peta">✎ Gambar</button>' : ''}</div>
      <label class="f">Kelas jalan di depan kaveling</label>
      <select id="s-j">${kj.map(j => `<option value="${j}" ${j === j0 ? 'selected' : ''}>${JALAN[j]}</option>`).join('')}</select>
      <div class="sim-grid">
        <div><label class="f">Luas tapak usulan (m²)</label><input type="number" id="s-tp" value="${defT}" min="0"></div>
        <div><label class="f">Jumlah lantai</label><input type="number" id="s-lt" value="${defLt}" min="1" max="40"></div>
        <div><label class="f">Tinggi per lantai (m)</label><input type="number" id="s-th" value="4" step="0.1" min="2.5"></div>
        <div><label class="f">Luas area hijau (m²)</label><input type="number" id="s-hj" value="${Math.max(0, Math.round(defL * (r0.kdh || 0) / 100 + 1))}" min="0"></div>
      </div>
      <label class="f">Kegiatan yang diusulkan (opsional, cek ITBX)</label>
      <div class="searchbox"><input type="search" id="s-keg" placeholder="Ketik nama kegiatan / KBLI…" autocomplete="off"><div class="res hidden" id="s-res"></div></div>
      <div id="s-kegsel" class="small" style="margin-top:4px"></div>
      <div id="s-out" style="margin-top:10px"></div>
      <div class="row" style="margin-top:10px">${ctx.onSim3D ? '<button class="btn green" id="s-3d">▲ Tampilkan massa 3D</button>' : ''}<button class="btn" id="s-max">Isi maksimum</button></div>`;
    let keg = null;
    const $ = id => body.querySelector(id);
    const inp = () => ({ L: +$('#s-L').value, tapak: +$('#s-tp').value, lantai: +$('#s-lt').value, tinggiLantai: +$('#s-th').value, hijau: +$('#s-hj').value, kegiatanStatus: keg ? keg.st : null, krb: ctx.pola.krb });
    const run = () => {
      const r = aturan(pz, kode, $('#s-j').value); const res = simulasi(r, inp(), ctx.wp, pz); ctx.lastSim = { res, inp: inp(), r };
      const v = res.val, L = res.lim;
      $('#s-out').innerHTML = `
        <div class="small" style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:6px"><span>Tapak <b>${nf(+$('#s-tp').value)} m²</b></span><span>Tinggi <b>${nf(v.TB, 1)} m</b></span><span>KLB <b>${nf(v.KLB, 2)}</b></span><span>Luas lantai <b>${nf(v.luasLantai)} m²</b></span></div>
        ${res.checks.map(c => `<div class="check"><span class="i ${c.ok === null ? 'na' : c.ok ? 'ok' : 'no'}">${c.ok === null ? '–' : c.ok ? '✓' : '✕'}</span><span>${c.t}</span></div>`).join('')}
        ${res.notes.length ? `<p class="tiny" style="color:#7a5600">${res.notes.join(' · ')}</p>` : ''}
        <div class="verdict ${res.ok ? 'ok' : 'no'}">${res.ok ? 'Usulan memenuhi seluruh ketentuan yang disimulasikan.' : 'Usulan belum memenuhi sebagian ketentuan.'}</div>
        <details class="box"><summary>Batas maksimum pada kaveling ini</summary><div class="small" style="margin-top:6px">
          Tapak maks: <b>${nf(L.tapakMax)} m²</b><br>Total luas lantai maks: <b>${L.lantaiMax === null ? '–' : nf(L.lantaiMax) + ' m²'}</b><br>
          Area hijau min: <b>${L.hijauMin === null ? '–' : nf(L.hijauMin) + ' m²'}</b><br>Jumlah lantai maks (dengan tapak usulan): <b>${L.lantaiMaksJml ?? '–'}</b></div></details>`;
      if (ctx.onSim) ctx.onSim(res, inp(), r);
    };
    ['#s-L', '#s-j', '#s-tp', '#s-lt', '#s-th', '#s-hj'].forEach(id => $(id).addEventListener('input', run));
    $('#s-max').onclick = () => {
      const r = aturan(pz, kode, $('#s-j').value); const L = +$('#s-L').value; const th = +$('#s-th').value || 4;
      const tp = Math.floor(L * r.kdb / 100); $('#s-tp').value = tp;
      const lt = Math.max(1, Math.min(r.klb ? Math.floor(r.klb * L / tp) : 1, r.tb ? Math.floor(r.tb / th) : 99)); $('#s-lt').value = lt;
      $('#s-hj').value = Math.ceil(L * (r.kdh || 0) / 100); run();
    };
    if ($('#s-3d')) $('#s-3d').onclick = () => { run(); ctx.onSim3D(ctx.lastSim); };
    if ($('#s-draw')) $('#s-draw').onclick = () => ctx.onDraw(area => { $('#s-L').value = Math.round(area); $('#s-hj').value = Math.ceil(area * (r0.kdh || 0) / 100); run(); });
    // pencarian kegiatan
    const q = $('#s-keg'), res = $('#s-res'), zi = itbx.zones.indexOf(kode);
    q.oninput = () => {
      const s = q.value.trim().toLowerCase(); if (s.length < 2 || zi < 0) { res.classList.add('hidden'); return; }
      const rows = itbx.rows.filter(r => r[2].toLowerCase().includes(s) || r[1].startsWith(s)).slice(0, 30);
      res.innerHTML = rows.map(r => `<div data-i="${r[0]}">${stBadge(itbx.status[r[4][zi]])} <span class="tiny muted">${r[1]}</span> ${esc(r[2])}</div>`).join('') || '<div class="muted">Tidak ditemukan</div>';
      res.classList.remove('hidden');
      res.querySelectorAll('[data-i]').forEach(d => d.onclick = () => {
        const r = itbx.rows.find(x => x[0] == d.dataset.i); keg = { nama: r[2], kbli: r[1], st: itbx.status[r[4][zi]] };
        $('#s-kegsel').innerHTML = `${stBadge(keg.st)} <b>${esc(keg.nama)}</b> (KBLI ${keg.kbli})<br><span class="tiny muted">${legendText(itbx, keg.st)}</span>`;
        res.classList.add('hidden'); q.value = ''; run();
      });
    };
    if (zi < 0) q.placeholder = 'Sub-zona tidak tercantum dalam matriks ITBX';
    run();
  }
  function strukturHTML(p) {
    return `<div class="info-head"><div class="big" style="background:#eef4fb;color:var(--blue)">STR</div><div class="t"><b>${esc(p.nm)}</b><span>${esc(SYS[p.sys] || '')}</span></div></div>
      <div class="panel-b">${kvs([['Nama objek', esc(p.nm)], ['Sistem', esc(SYS[p.sys] || p.sys)], ['Status jaringan (STSJRN)', p.st ? `${p.st} – ${STSJRN[p.st] || ''}` : '–'], ['Keterangan', esc(p.rm)], ['Sumber data', esc(p.sb)]])}
      <p class="tiny muted" style="margin-top:8px">Simbologi mengacu Permen ATR/BPN No. 14 Tahun 2021 (Tabel VII.16). Interpretasi kode STSJRN mengikuti urutan definisi pada Permen dan perlu dikonfirmasi dengan basis data.</p></div>`;
  }

  // ---------------- geometri kecil ----------------
  /** luas poligon (m²) dari ring [lng,lat] – proyeksi equirectangular lokal */
  function ringArea(ring) {
    const R = 6378137, lat0 = ring.reduce((s, c) => s + c[1], 0) / ring.length * Math.PI / 180, k = Math.cos(lat0);
    let a = 0; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0] * Math.PI / 180 * R * k, yi = ring[i][1] * Math.PI / 180 * R, xj = ring[j][0] * Math.PI / 180 * R * k, yj = ring[j][1] * Math.PI / 180 * R;
      a += (xj + xi) * (yj - yi);
    } return Math.abs(a / 2);
  }
  function toast(msg, ms = 2600) {
    let t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#0a2540;color:#fff;padding:10px 16px;border-radius:12px;z-index:5000;font-weight:600;font-size:13px;box-shadow:0 8px 24px rgba(0,0,0,.25);max-width:90vw;text-align:center'; document.body.appendChild(t); }
    t.textContent = msg; t.style.display = 'block'; clearTimeout(t._h); t._h = setTimeout(() => t.style.display = 'none', ms);
  }
  function footer() {
    const f = document.createElement('footer'); f.className = 'footer';
    f.innerHTML = `<div class="logos"><img src="${BASE}assets/img/logo-gdrc.png" alt="GDRC" style="height:40px"><img src="${BASE}assets/img/logo-unisba.png" alt="Unisba"><img src="${BASE}assets/img/logo-wonogiri.png" alt="Wonogiri"></div>
      WebGIS RDTR WP Perkotaan Jatisrono & Baturetno · Kabupaten Wonogiri<br>GDRC – Geospatial & Disaster Research Center · Universitas Islam Bandung · Pemerintah Kabupaten Wonogiri<br>
      <span class="tiny">Materi rancangan RDTR (bahan FGD 2, Desember 2026). Bukan produk hukum; informasi bersifat indikatif dan untuk keperluan diskusi perencanaan.</span>`;
    return f;
  }
  return { WP, JALAN, BASE, get wp() { return current; }, setWP, renderHeader, load, bundle, nf, rgb, hex, textOn, esc, aturan, simulasi, stLetter, stBadge, itbxStatus, itbxCounts, legendText,
    LINE, POINT, SYS, STSJRN, iconCanvas, RTRW, IHBI, infoPanel, ringArea, toast, footer, store };
})();
