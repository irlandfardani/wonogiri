/* Halaman Peraturan Zonasi: ITBX, intensitas, tata bangunan, sarpras, ketentuan khusus */
RDTR.renderHeader('zonasi.html');
document.querySelector('main').appendChild(RDTR.footer());
const $ = s => document.querySelector(s);
const { nf, esc, stBadge, stLetter } = RDTR;
let B, tab = 'itbx', chart;

async function init(wp) {
  B = await RDTR.bundle(wp);
  $('#ttl').textContent = 'Peraturan Zonasi · ' + RDTR.WP[wp].nama;
  $('#sub').textContent = `${B.itbx.rows.length.toLocaleString('id-ID')} kegiatan KBLI 2025 · ${B.itbx.zones.length} sub-zona · ${Object.keys(B.pz.intensitas).length} sub-zona dengan ketentuan intensitas`;
  $('#src').textContent = 'Sumber: ' + B.pz.sumber + '. Materi rancangan – bukan produk hukum.';
  render();
}
document.querySelectorAll('#ztabs button').forEach(b => b.onclick = () => { document.querySelectorAll('#ztabs button').forEach(x => x.classList.toggle('active', x === b)); tab = b.dataset.z; render(); });
window.addEventListener('wpchange', e => init(e.detail));
init(RDTR.wp);

function zoneHead(k) { const m = B.sz[k]; return m ? `<span class="sw" style="background:${RDTR.rgb(m.rgb)}"></span>` : ''; }
function render() {
  const el = $('#zbody');
  if (chart) { chart.destroy(); chart = null; }
  if (tab === 'itbx') return itbxMatrix(el);
  if (tab === 'ringkas') return ringkas(el);
  if (tab === 'int') return intensitas(el);
  if (tab === 'tb') return tataBangunan(el);
  if (tab === 'sar') return sarpras(el);
  if (tab === 'ket') return ketsus(el);
  if (tab === 'kode') return kode(el);
}

// ---------------- matriks ITBX ----------------
let page = 0;
function itbxMatrix(el) {
  const it = B.itbx;
  el.innerHTML = `
    <div class="grid g4 keep2" style="align-items:end">
      <div><label class="f">Cari kegiatan / KBLI</label><input type="search" id="mq" placeholder="mis. warung, 47111, bengkel"></div>
      <div><label class="f">Kategori KBLI</label><select id="mk"><option value="">Semua kategori</option>${it.kategori.map((k, i) => `<option value="${i}">${esc(k)}</option>`).join('')}</select></div>
      <div><label class="f">Sub-zona acuan filter</label><select id="mz"><option value="">–</option>${it.zones.map(z => `<option>${z}</option>`).join('')}</select></div>
      <div><label class="f">Status pada sub-zona acuan</label><select id="ms"><option value="">Semua</option><option value="I">I – Diizinkan</option><option value="T">T – Terbatas</option><option value="B">B – Bersyarat</option><option value="X">X – Tidak diizinkan</option></select></div>
    </div>
    <div class="small" style="margin:10px 0;display:flex;gap:10px;flex-wrap:wrap">${['I', 'T1', 'B1', 'X'].map(s => `<span>${stBadge(s)} ${s === 'I' ? 'Diizinkan' : s === 'X' ? 'Tidak diizinkan' : s[0] === 'T' ? 'Terbatas (T1–T5)' : 'Bersyarat (B1–B6)'}</span>`).join('')}<span class="muted">· Arahkan kursor ke sel untuk keterangan kode.</span></div>
    <div class="matrix-wrap"><table class="matrix" id="mt"></table></div>
    <div class="pager"><span class="small muted" id="mn"></span><button class="btn sm" id="pp">‹ Sebelumnya</button><button class="btn sm" id="pn">Berikutnya ›</button></div>`;
  const draw = () => {
    const q = $('#mq').value.trim().toLowerCase(), k = $('#mk').value, z = $('#mz').value, s = $('#ms').value, zi = it.zones.indexOf(z);
    const rows = it.rows.filter(r => (!q || r[2].toLowerCase().includes(q) || r[1].includes(q)) && (k === '' || r[3] == k) && (!s || zi < 0 || stLetter(it.status[r[4][zi]]) === s));
    const per = 60, pages = Math.max(1, Math.ceil(rows.length / per)); page = Math.min(page, pages - 1);
    const show = rows.slice(page * per, page * per + per);
    $('#mt').innerHTML = `<thead><tr><th class="sticky">Kegiatan (KBLI 2025)</th>${it.zones.map(z => `<th class="zh" title="${esc(B.sz[z]?.nama || z)}">${zoneHead(z)} ${z}</th>`).join('')}</tr></thead>
      <tbody>${show.map(r => `<tr><td class="sticky"><span class="tiny muted">${r[1]}</span> ${esc(r[2])}</td>${r[4].map(si => { const st = it.status[si]; const l = stLetter(st); return `<td class="c st-${l}" title="${esc(st)}: ${esc(st.split(',').map(c => it.legend[c] || '').join(' | '))}">${esc(st === '-' ? '–' : st)}</td>`; }).join('')}</tr>`).join('')}</tbody>`;
    $('#mn').textContent = `${nf(rows.length)} kegiatan · halaman ${page + 1}/${pages}`;
    $('#pp').disabled = page === 0; $('#pn').disabled = page >= pages - 1;
  };
  ['#mq', '#mk', '#mz', '#ms'].forEach(id => $(id).addEventListener('input', () => { page = 0; draw(); }));
  $('#pp').onclick = () => { page--; draw(); }; $('#pn').onclick = () => { page++; draw(); };
  draw();
}

// ---------------- ringkasan ----------------
function ringkas(el) {
  const it = B.itbx;
  const counts = it.zones.map(z => RDTR.itbxCounts(it, z));
  el.innerHTML = `<p class="small muted" style="margin-top:0">Jumlah kegiatan per status ITBX pada setiap sub-zona. Klik batang untuk membuka daftar kegiatan sub-zona tersebut.</p>
    <div class="chart-box" style="height:${Math.max(320, it.zones.length * 22)}px"><canvas id="ch"></canvas></div><div id="zlist" style="margin-top:14px"></div>`;
  chart = new Chart($('#ch'), {
    type: 'bar', data: { labels: it.zones.map(z => `${z} · ${B.sz[z]?.nama || ''}`), datasets: [
      { label: 'I – Diizinkan', data: counts.map(c => c.I), backgroundColor: '#2fb06f' },
      { label: 'T – Terbatas', data: counts.map(c => c.T), backgroundColor: '#f2c14e' },
      { label: 'B – Bersyarat', data: counts.map(c => c.B), backgroundColor: '#1e7fd0' },
      { label: 'X – Tidak diizinkan', data: counts.map(c => c.X), backgroundColor: '#e06666' }] },
    options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { position: 'top' }, tooltip: { mode: 'index' } }, scales: { x: { stacked: true, grid: { color: '#eef2f6' } }, y: { stacked: true, ticks: { font: { size: 11 } } } },
      onClick: (e, a) => { if (a.length) listZone(it.zones[a[0].index]); } },
  });
  listZone(it.zones[0]);
}
function listZone(z) {
  const it = B.itbx, zi = it.zones.indexOf(z), m = B.sz[z];
  const by = { I: [], T: [], B: [] };
  it.rows.forEach(r => { const st = it.status[r[4][zi]], l = stLetter(st); if (by[l]) by[l].push([r, st]); });
  $('#zlist').innerHTML = `<h3 style="font-size:16px">${zoneHead(z)} ${z} – ${esc(m?.nama || '')}</h3><div class="grid g3">${[['I', 'Diizinkan'], ['T', 'Diizinkan terbatas'], ['B', 'Diizinkan bersyarat']].map(([l, t]) => `
    <div class="card"><div class="card-h"><span class="st st-${l}">${l}</span><b>${t}</b><span class="muted small" style="margin-left:auto">${nf(by[l].length)}</span></div>
    <div class="act-list" style="border:0;max-height:320px">${by[l].map(([r, st]) => `<div class="act"><span class="kb">${r[1]}</span><span class="nm">${esc(r[2])}</span>${l !== 'I' ? stBadge(st) : ''}</div>`).join('') || '<div class="act muted">–</div>'}</div></div>`).join('')}</div>`;
}

// ---------------- intensitas ----------------
function codesSorted() { return Object.keys(B.pz.intensitas).sort((a, b) => (B.sz[a]?.jenis || '').localeCompare(B.sz[b]?.jenis || '') || a.localeCompare(b, 'id', { numeric: true })); }
function cell(v, d = 0, suf = '') { return v === null || v === undefined ? '–' : nf(v, d) + suf; }
function intensitas(el) {
  const pz = B.pz, ks = codesSorted();
  if (pz.mode === 'jalan') {
    const J = ['KOL', 'LOK', 'LING'];
    el.innerHTML = `<p class="small muted" style="margin-top:0">Ketentuan intensitas WP Jatisrono dibedakan menurut kelas jalan (Kolektor / Lokal / Lingkungan).</p><div style="overflow:auto"><table class="t">
      <thead><tr><th rowspan="2">Sub-zona</th>${['KDB maks (%)', 'KLB maks', 'KDH min (%)', 'KTB maks'].map(h => `<th colspan="3" style="text-align:center">${h}</th>`).join('')}<th rowspan="2">Kaveling min (m²)</th></tr>
      <tr>${[0, 1, 2, 3].map(() => J.map(j => `<th class="num">${RDTR.JALAN[j].replace('Jalan ', '')}</th>`).join('')).join('')}</tr></thead>
      <tbody>${ks.map(k => { const I = pz.intensitas[k]; return `<tr><td>${zoneHead(k)} <b>${k}</b> ${esc(B.sz[k]?.nama || '')}</td>${[['kdb', 0], ['klb', 2], ['kdh', 0], ['ktb', 2]].map(([p, d]) => J.map(j => `<td class="num">${cell(I[j][p], d)}</td>`).join('')).join('')}<td class="num">${cell(I.LING.kav)}</td></tr>`; }).join('')}</tbody></table></div>`;
  } else {
    el.innerHTML = `<div style="overflow:auto"><table class="t"><thead><tr><th>Sub-zona</th><th class="num">KDB maks (%)</th><th class="num">KLB maks</th><th class="num">KDH min (%)</th><th class="num">Tinggi maks (m)</th></tr></thead>
      <tbody>${ks.map(k => { const I = pz.intensitas[k]; return `<tr><td>${zoneHead(k)} <b>${k}</b> ${esc(B.sz[k]?.nama || '')}</td><td class="num">${cell(I.kdb)}</td><td class="num">${cell(I.klb, 2)}</td><td class="num">${cell(I.kdh)}</td><td class="num">${cell(I.tb)}</td></tr>`; }).join('')}</tbody></table></div>`;
  }
  el.innerHTML += `<div class="chart-box sm" style="margin-top:18px"><canvas id="ch"></canvas></div>`;
  const get = (k, p) => { const r = RDTR.aturan(pz, k, 'LOK'); return r ? r[p] : null; };
  const kk = ks.filter(k => get(k, 'kdb'));
  chart = new Chart($('#ch'), { type: 'bar', data: { labels: kk, datasets: [
    { label: 'KDB maks (%)', data: kk.map(k => get(k, 'kdb')), backgroundColor: '#1e7fd0', yAxisID: 'y' },
    { label: 'KDH min (%)', data: kk.map(k => get(k, 'kdh')), backgroundColor: '#2fb06f', yAxisID: 'y' },
    { label: 'KLB maks', data: kk.map(k => get(k, 'klb')), type: 'line', borderColor: '#0a2540', backgroundColor: '#0a2540', yAxisID: 'y2' }] },
    options: { maintainAspectRatio: false, plugins: { title: { display: true, text: pz.mode === 'jalan' ? 'Perbandingan intensitas (acuan jalan lokal)' : 'Perbandingan intensitas per sub-zona' } }, scales: { y: { max: 100, title: { display: true, text: '%' } }, y2: { position: 'right', grid: { display: false }, title: { display: true, text: 'KLB' } } } } });
}
function tataBangunan(el) {
  const pz = B.pz, ks = codesSorted();
  if (pz.mode === 'jalan') {
    const J = ['KOL', 'LOK', 'LING'];
    el.innerHTML = `<div style="overflow:auto"><table class="t"><thead><tr><th rowspan="2">Sub-zona</th>${['TB maks (m)', 'GSB min (m)', 'JAB min (m)', 'JBS min (m)'].map(h => `<th colspan="3" style="text-align:center">${h}</th>`).join('')}</tr>
      <tr>${[0, 1, 2, 3].map(() => J.map(j => `<th class="num">${RDTR.JALAN[j].replace('Jalan ', '')}</th>`).join('')).join('')}</tr></thead>
      <tbody>${ks.map(k => { const I = pz.intensitas[k]; return `<tr><td>${zoneHead(k)} <b>${k}</b> ${esc(B.sz[k]?.nama || '')}</td>${[['tb', 0], ['gsb', 2], ['jab', 0], ['jbs', 0]].map(([p, d]) => J.map(j => `<td class="num">${cell(I[j][p], d)}</td>`).join('')).join('')}</tr>`; }).join('')}</tbody></table></div>
      <ul class="clean small" style="margin-top:12px">${pz.catatan_tb.map(c => `<li>${esc(c)}</li>`).join('')}</ul>
      <table class="t" style="max-width:420px;margin-top:10px"><tr><th>Kelas jalan</th><th>Rumija</th><th>GSB dari as</th></tr>${pz.gsb_tabel.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</table>`;
  } else {
    el.innerHTML = `<div style="overflow:auto"><table class="t"><thead><tr><th>Sub-zona</th><th class="num">Tinggi maks (m)</th><th class="num">JAB min (m)</th><th class="num">JBS min (m)</th><th class="num">JBB min (m)</th></tr></thead>
      <tbody>${ks.map(k => { const I = pz.intensitas[k]; return `<tr><td>${zoneHead(k)} <b>${k}</b> ${esc(B.sz[k]?.nama || '')}</td><td class="num">${cell(I.tb)}</td><td class="num">${cell(I.jab)}</td><td class="num">${cell(I.jbs)}</td><td class="num">${cell(I.jbb)}</td></tr>`; }).join('')}</tbody></table></div>
      <p class="small" style="margin-top:12px"><b>Garis Sempadan Bangunan:</b> ${esc(pz.gsb_aturan)}</p>`;
  }
}
function sarpras(el) {
  const s = B.pz.sarpras;
  if (!s || !Object.keys(s).length) { el.innerHTML = '<div class="notice">Ketentuan prasarana dan sarana minimal WP ini pada bahan FGD 2 tersaji sebagai gambar, sehingga belum dapat ditampilkan sebagai teks. Silakan merujuk dokumen lampiran resmi.</div>'; return; }
  const cols = ['Jaringan Pejalan Kaki', 'Ruang Terbuka Hijau', 'Prasarana Lingkungan', 'Prasarana Pendukung'];
  el.innerHTML = `<div style="overflow:auto"><table class="t"><thead><tr><th style="min-width:160px">Sub-zona</th>${cols.map(c => `<th style="min-width:220px">${c}</th>`).join('')}</tr></thead>
    <tbody>${codesSorted().filter(k => s[k]).map(k => `<tr><td>${zoneHead(k)} <b>${k}</b><br><span class="small">${esc(B.sz[k]?.nama || '')}</span></td>${cols.map(c => `<td class="small">${(esc(s[k][c] || '–')).replace(/ •/g, '<br>•')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function ketsus(el) {
  el.innerHTML = `<div class="grid g2">${Object.values(B.pz.ketsus).map(k => `<div class="card"><div class="card-h"><b>${esc(k.judul)}</b></div><div class="card-b"><ul class="clean small">${k.isi.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div>`).join('')}</div>`;
}
function kode(el) {
  el.innerHTML = `<table class="t" style="max-width:900px">${Object.entries(B.itbx.legend).map(([k, v]) => `<tr><td style="width:60px">${stBadge(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>`;
}
