/* =========================================================
   Peta 2D (MapLibre GL JS)
   ========================================================= */
RDTR.renderHeader('peta2d.html');
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const isMobile = () => matchMedia('(max-width:900px)').matches;
let POLA = null, POLA_BY_ID = {}, STR = null, RTRW_LOADED = false;
let B = null, SZ = null, map, bgIndex = [], bgLoaded = {}, bgFeatures = [], bgTimer = null, drawState = null, selCtx = null;

const BASEMAPS = {
  light: { tiles: ['a', 'b', 'c', 'd'].map(s => `https://${s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png`), attr: '© OpenStreetMap contributors © CARTO' },
  sat: { tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], attr: 'Imagery © Esri, Maxar, Earthstar Geographics' },
  osm: { tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], attr: '© OpenStreetMap contributors' },
};
const EMPTY = { type: 'FeatureCollection', features: [] };

function loading(on, t) { $('#loading').classList.toggle('hidden', !on); if (t) $('#loading-t').textContent = t; }

// ---------------- panels ----------------
function openPanel(id, on = true) { $('#' + id).classList.toggle('collapsed', !on); if (on && isMobile()) { $('#' + (id === 'lp' ? 'rp' : 'lp')).classList.add('collapsed'); } }
$$('[data-close]').forEach(b => b.onclick = () => { openPanel(b.dataset.close, false); if (b.dataset.close === 'rp') clearSel(); });
$('#fab-lp').onclick = () => openPanel('lp', true);
$$('[data-lt]').forEach(b => b.onclick = () => { $$('[data-lt]').forEach(x => x.classList.toggle('active', x === b)); $$('[data-lp]').forEach(p => p.classList.toggle('hidden', p.dataset.lp !== b.dataset.lt)); });
if (isMobile()) $('#lp').classList.add('collapsed');

// ---------------- map ----------------
map = new maplibregl.Map({
  container: 'map', center: [111.0, -7.9], zoom: 11, attributionControl: { compact: true }, preserveDrawingBuffer: true,
  style: {
    version: 8, glyphs: 'https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf',
    sources: Object.fromEntries(Object.entries(BASEMAPS).map(([k, v]) => [k, { type: 'raster', tiles: v.tiles, tileSize: 256, attribution: v.attr, maxzoom: 19 }])),
    layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#eef3f7' } },
      ...Object.keys(BASEMAPS).map(k => ({ id: 'bm-' + k, type: 'raster', source: k, layout: { visibility: k === 'light' ? 'visible' : 'none' } }))],
  },
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
map.on('mousemove', e => { $('#coord').textContent = `${e.lngLat.lat.toFixed(5)}, ${e.lngLat.lng.toFixed(5)} · z${map.getZoom().toFixed(1)}`; });

$$('#basemap button').forEach(b => b.onclick = () => {
  $$('#basemap button').forEach(x => x.classList.toggle('active', x === b));
  Object.keys(BASEMAPS).forEach(k => map.setLayoutProperty('bm-' + k, 'visibility', k === b.dataset.b ? 'visible' : 'none'));
});

function colorMatch(prop = 'kode', dark = 1) {
  const e = ['match', ['get', prop]];
  Object.entries(SZ).forEach(([k, v]) => e.push(k, RDTR.rgb(v.rgb.map(c => Math.round(c * dark)))));
  e.push('#cccccc'); return e;
}

map.on('load', async () => {
  SZ = await RDTR.load.subzona();
  // sumber kosong
  ['pola', 'blok', 'swp', 'batas', 'str', 'bgn', 'rtrw', 'sel', 'draw', 'pola-lbl', 'str-lbl'].forEach(s => map.addSource(s, { type: 'geojson', data: EMPTY, ...(s === 'pola' || s === 'bgn' ? { promoteId: 'id' } : {}) }));
  map.addLayer({ id: 'rtrw-fill', type: 'fill', source: 'rtrw', layout: { visibility: 'none' }, paint: { 'fill-color': rtrwMatch(), 'fill-opacity': 0.55 } });
  map.addLayer({ id: 'rtrw-line', type: 'line', source: 'rtrw', layout: { visibility: 'none' }, paint: { 'line-color': '#5b3b00', 'line-width': 0.8, 'line-dasharray': [3, 2] } });
  map.addLayer({ id: 'pola-fill', type: 'fill', source: 'pola', paint: { 'fill-color': colorMatch(), 'fill-opacity': 0.8 } });
  map.addLayer({ id: 'pola-line', type: 'line', source: 'pola', paint: { 'line-color': 'rgba(60,60,60,.55)', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.1, 16, 0.8] } });
  map.addLayer({ id: 'blok-line', type: 'line', source: 'blok', layout: { visibility: 'none' }, paint: { 'line-color': '#1e7fd0', 'line-width': 1.6, 'line-dasharray': [2, 1.5] } });
  map.addLayer({ id: 'swp-line', type: 'line', source: 'swp', paint: { 'line-color': '#0a2540', 'line-width': 2.2, 'line-dasharray': [4, 2] } });
  map.addLayer({ id: 'batas-line', type: 'line', source: 'batas', paint: { 'line-color': '#178a57', 'line-width': 3.5, 'line-opacity': 0.9 } });
  // bangunan
  map.addLayer({ id: 'bgn-fill', type: 'fill', source: 'bgn', minzoom: 13.5, paint: { 'fill-color': '#efe3c8', 'fill-opacity': 0.95, 'fill-outline-color': '#7b6a4a' } });
  map.addLayer({ id: 'bgn-ext', type: 'fill-extrusion', source: 'bgn', minzoom: 13.5, layout: { visibility: 'none' }, paint: { 'fill-extrusion-color': '#efe3c8', 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 0.92 } });
  // struktur
  map.addLayer({ id: 'str-line-case', type: 'line', source: 'str', filter: ['all', ['==', ['geometry-type'], 'LineString'], ['in', ['get', 'nm'], ['literal', ['Jalan Arteri Primer', 'Jalan Kolektor Primer']]]], paint: { 'line-color': '#222', 'line-width': ['+', lineProp('w'), 1.6] } });
  map.addLayer({ id: 'str-line', type: 'line', source: 'str', filter: ['==', ['geometry-type'], 'LineString'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': lineProp('c'), 'line-width': lineProp('w') } });
  // garis putus-putus via layer terpisah (dasharray tidak data-driven)
  map.addLayer({ id: 'str-line-dash', type: 'line', source: 'str', filter: ['all', ['==', ['geometry-type'], 'LineString'], ['in', ['get', 'nm'], ['literal', Object.keys(RDTR.LINE).filter(k => RDTR.LINE[k].d)]]], paint: { 'line-color': '#ffffff', 'line-width': ['*', lineProp('w'), 0.55], 'line-dasharray': [1.2, 1.6] } });
  Object.keys(RDTR.POINT).forEach(nm => map.addImage('ic-' + nm, RDTR.iconCanvas(nm, 2).getContext('2d').getImageData(0, 0, (RDTR.POINT[nm].z || 26) * 2, (RDTR.POINT[nm].z || 26) * 2), { pixelRatio: 2 }));
  map.addImage('ic-default', RDTR.iconCanvas('x', 2).getContext('2d').getImageData(0, 0, 52, 52), { pixelRatio: 2 });
  map.addLayer({ id: 'str-pt', type: 'symbol', source: 'str', filter: ['==', ['geometry-type'], 'Point'], layout: {
    'icon-image': ['coalesce', ['image', ['concat', 'ic-', ['get', 'nm']]], ['image', 'ic-default']], 'icon-allow-overlap': true, 'icon-size': ['interpolate', ['linear'], ['zoom'], 11, ['match', ['get', 'sys'], 'pusat', 0.75, 0.45], 15, 1],
    'symbol-sort-key': ['match', ['get', 'sys'], 'pusat', 0, 10],
  } });
  map.addLayer({ id: 'str-pt-label', type: 'symbol', source: 'str-lbl', minzoom: 13, filter: ['all', ['==', ['geometry-type'], 'Point'], ['==', ['get', 'sys'], 'pusat']], layout: { 'text-field': ['get', 'rm'], 'text-font': ['Noto Sans Medium'], 'text-size': 11, 'text-offset': [0, 1.6], 'text-anchor': 'top', 'text-max-width': 12 }, paint: { 'text-color': '#0a2540', 'text-halo-color': '#fff', 'text-halo-width': 1.4 } });
  map.addLayer({ id: 'pola-label', type: 'symbol', source: 'pola-lbl', minzoom: 14.5, layout: { 'text-field': ['get', 'kode'], 'text-font': ['Noto Sans Medium'], 'text-size': 10.5, 'symbol-placement': 'point', 'text-allow-overlap': false }, paint: { 'text-color': '#1d2b3a', 'text-halo-color': 'rgba(255,255,255,.85)', 'text-halo-width': 1.2 } }, 'bgn-fill');
  map.addLayer({ id: 'sel-fill', type: 'fill', source: 'sel', paint: { 'fill-color': '#1e7fd0', 'fill-opacity': 0.18 } });
  map.addLayer({ id: 'sel-line', type: 'line', source: 'sel', paint: { 'line-color': '#e3051b', 'line-width': 3 } });
  map.addLayer({ id: 'draw-fill', type: 'fill', source: 'draw', paint: { 'fill-color': '#2fb06f', 'fill-opacity': 0.25 } });
  map.addLayer({ id: 'draw-line', type: 'line', source: 'draw', paint: { 'line-color': '#178a57', 'line-width': 2.5, 'line-dasharray': [2, 1] } });
  map.addLayer({ id: 'draw-pt', type: 'circle', source: 'draw', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 5, 'circle-color': '#fff', 'circle-stroke-color': '#178a57', 'circle-stroke-width': 2 } });

  buildStrukturList();
  bindLayerControls();
  applyStrFilter();
  await loadWP(RDTR.wp);
  map.on('moveend', () => queueBuildings());
  map.on('click', onClick);
  ['pola-fill', 'bgn-fill', 'str-pt', 'str-line'].forEach(l => { map.on('mouseenter', l, () => map.getCanvas().style.cursor = 'pointer'); map.on('mouseleave', l, () => map.getCanvas().style.cursor = ''); });
});

function lineProp(p) {
  const e = ['match', ['get', 'nm']];
  Object.entries(RDTR.LINE).forEach(([k, v]) => e.push(k, p === 'c' ? RDTR.rgb(v.c) : v.w));
  e.push(p === 'c' ? '#777' : 1); return e;
}
function rtrwMatch() { const e = ['match', ['get', 'NAMOBJ']]; Object.entries(RDTR.RTRW).forEach(([k, v]) => e.push(k, RDTR.rgb(v))); e.push('#bbbbbb'); return e; }

// ---------------- WP ----------------
async function loadWP(wp) {
  loading(true, 'Memuat data ' + RDTR.WP[wp].nama + '…');
  clearSel(); openPanel('rp', false);
  B = await RDTR.bundle(wp);
  const [pola, blok, swp, batas, str, idx] = await Promise.all([RDTR.load.pola(wp), RDTR.load.blok(wp), RDTR.load.swp(wp), RDTR.load.batas(wp), RDTR.load.struktur(wp), RDTR.load.bgIndex(wp)]);
  // turunan: KDB maks per poligon untuk tema
  pola.features.forEach(f => { const r = RDTR.aturan(B.pz, f.properties.kode, f.properties.jalan); const m = r && r.kdb; f.properties.kdbr = m ? f.properties.kdbe / m : -1; });
  POLA = pola; STR = str; POLA_BY_ID = {}; pola.features.forEach(f => POLA_BY_ID[f.properties.id] = f);
  map.getSource('pola').setData(pola); map.getSource('pola-lbl').setData(labelPts(pola));
  map.getSource('str-lbl').setData({ type: 'FeatureCollection', features: str.features.filter(f => f.properties.sys === 'pusat') }); map.getSource('blok').setData(blok); map.getSource('swp').setData(swp); map.getSource('batas').setData(batas); map.getSource('str').setData(str);
  bgIndex = idx; bgLoaded = {}; bgFeatures = []; map.getSource('bgn').setData(EMPTY);
  buildLegend(); setTema(currentTema);
  const bb = B.stats.bbox; map.fitBounds([[bb[0], bb[1]], [bb[2], bb[3]]], { padding: isMobile() ? 20 : { left: 360, right: 40, top: 40, bottom: 40 }, duration: 800 });
  loading(false);
  setTimeout(queueBuildings, 900);
}
window.addEventListener('wpchange', e => loadWP(e.detail));

// ---------------- bangunan (lazy per blok) ----------------
function queueBuildings() { clearTimeout(bgTimer); bgTimer = setTimeout(loadVisibleBuildings, 250); }
async function loadVisibleBuildings() {
  if (!$('#l-bgn').checked || map.getZoom() < 13.5) return;
  const b = map.getBounds(); const wp = B.wp;
  const need = bgIndex.filter(i => !bgLoaded[i.file] && !(i.bbox[2] < b.getWest() || i.bbox[0] > b.getEast() || i.bbox[3] < b.getSouth() || i.bbox[1] > b.getNorth()));
  if (!need.length) return;
  loading(true, `Memuat bangunan ${need.length} blok…`);
  need.forEach(i => bgLoaded[i.file] = true);
  const res = await Promise.all(need.map(i => RDTR.load.bg(wp, i.file)));
  if (wp !== B.wp) return;
  res.forEach(fc => fc.features.forEach(f => {
    const p = f.properties, r = RDTR.aturan(B.pz, p.z, p.j);
    p.tb = r && r.tb ? r.tb : -1; p.ok = p.tb < 0 ? -1 : (p.h <= p.tb ? 1 : 0);
    bgFeatures.push(f);
  }));
  map.getSource('bgn').setData({ type: 'FeatureCollection', features: bgFeatures });
  loading(false);
}
let bgnMode = 'netral';
function setBgnMode(m) {
  bgnMode = m;
  let c = '#efe3c8', leg = '';
  if (m === 'zona') { c = colorMatch('z', 0.78); leg = 'Warna mengikuti sub-zona (lebih gelap dari poligon).'; }
  if (m === 'tinggi') { c = ['interpolate', ['linear'], ['get', 'h'], 3, '#e8f5ef', 5, '#8fd3b3', 8, '#2fb06f', 12, '#1460a8', 16, '#0a2540']; leg = '<span class="sw" style="background:#e8f5ef"></span> 3 m <span class="sw" style="background:#2fb06f"></span> 8 m <span class="sw" style="background:#1460a8"></span> 12 m <span class="sw" style="background:#0a2540"></span> ≥16 m'; }
  if (m === 'tb') { c = ['match', ['get', 'ok'], 1, '#2fb06f', 0, '#d64545', '#9aa7b4']; leg = '<span class="sw" style="background:#2fb06f"></span> ≤ TB maks <span class="sw" style="background:#d64545"></span> > TB maks <span class="sw" style="background:#9aa7b4"></span> tidak diatur'; }
  map.setPaintProperty('bgn-fill', 'fill-color', c); map.setPaintProperty('bgn-ext', 'fill-extrusion-color', c);
  $('#bgn-leg').innerHTML = leg;
}

// ---------------- kontrol layer ----------------
let currentTema = 'pola';
function setTema(t) {
  currentTema = t;
  let c = colorMatch();
  if (t === 'kdb') c = ['case', ['<', ['get', 'kdbr'], 0], '#d9dee3', ['step', ['get', 'kdbr'], '#e8f5ef', 0.25, '#a8dfc2', 0.5, '#4cbf86', 0.75, '#f2c14e', 1, '#d64545']];
  if (t === 'jalan') c = ['match', ['get', 'jalan'], 'ART', '#ff5100', 'KOL', '#ff8c00', 'LOK', '#9b5aff', '#9aa7b4'];
  map.setPaintProperty('pola-fill', 'fill-color', c);
  buildLegend();
}
function bindLayerControls() {
  const vis = (ids, on) => ids.forEach(id => map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'));
  $('#l-pola').onchange = e => vis(['pola-fill', 'pola-line'], e.target.checked);
  $('#o-pola').oninput = e => map.setPaintProperty('pola-fill', 'fill-opacity', e.target.value / 100);
  $('#l-label').onchange = e => vis(['pola-label'], e.target.checked);
  $('#l-swp').onchange = e => vis(['swp-line'], e.target.checked);
  $('#l-blok').onchange = e => vis(['blok-line'], e.target.checked);
  $('#l-wp').onchange = e => vis(['batas-line'], e.target.checked);
  $('#l-bgn').onchange = e => { vis(['bgn-fill'], e.target.checked && !$('#l-ext').checked); vis(['bgn-ext'], e.target.checked && $('#l-ext').checked); queueBuildings(); };
  $('#l-ext').onchange = e => { vis(['bgn-ext'], e.target.checked); vis(['bgn-fill'], !e.target.checked && $('#l-bgn').checked); if (e.target.checked) { map.easeTo({ pitch: 55, zoom: Math.max(map.getZoom(), 16) }); } else map.easeTo({ pitch: 0 }); };
  $('#l-rtrw').onchange = async e => {
    if (e.target.checked && !RTRW_LOADED) { loading(true, 'Memuat RTRW Kabupaten…'); map.getSource('rtrw').setData(await RDTR.load.rtrw()); RTRW_LOADED = true; loading(false); }
    vis(['rtrw-fill', 'rtrw-line'], e.target.checked); buildLegend();
  };
  $('#o-rtrw').oninput = e => map.setPaintProperty('rtrw-fill', 'fill-opacity', e.target.value / 100);
  $$('#tema button').forEach(b => b.onclick = () => { $$('#tema button').forEach(x => x.classList.toggle('active', x === b)); setTema(b.dataset.t); });
  $$('#bgn-mode button').forEach(b => b.onclick = () => { $$('#bgn-mode button').forEach(x => x.classList.toggle('active', x === b)); setBgnMode(b.dataset.m); });
  $('#t-home').onclick = () => { const bb = B.stats.bbox; map.fitBounds([[bb[0], bb[1]], [bb[2], bb[3]]], { padding: 40 }); };
  $('#t-loc').onclick = () => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => map.flyTo({ center: [p.coords.longitude, p.coords.latitude], zoom: 17 }), () => RDTR.toast('Lokasi tidak dapat diakses')) : RDTR.toast('Peramban tidak mendukung lokasi');
  $('#t-png').onclick = () => { const a = document.createElement('a'); a.download = `peta-rdtr-${B.wp}.png`; a.href = map.getCanvas().toDataURL('image/png'); a.click(); };
  // pencarian
  const q = $('#q'), res = $('#q-res');
  q.oninput = () => {
    const s = q.value.trim().toLowerCase(); if (s.length < 2) { res.classList.add('hidden'); return; }
    const out = [];
    const m = s.match(/^(-?\d+(\.\d+)?)\s*[, ]\s*(-?\d+(\.\d+)?)$/);
    if (m) out.push({ t: `Koordinat ${m[1]}, ${m[3]}`, go: () => map.flyTo({ center: [+m[3], +m[1]], zoom: 17 }) });
    const pola = POLA;
    const agg = {};
    pola.features.forEach(f => {
      const p = f.properties; const keys = [['Desa ' + p.desa, p.desa], ['Blok ' + p.blok, p.blok], [`${p.kode} – ${SZ[p.kode]?.nama}`, p.kode + ' ' + (SZ[p.kode]?.nama || '')]];
      keys.forEach(([label, v]) => { if (String(v).toLowerCase().includes(s)) { (agg[label] = agg[label] || []).push(f); } });
    });
    Object.entries(agg).slice(0, 12).forEach(([label, fs]) => out.push({ t: `${label} <span class="tiny muted">(${fs.length} poligon)</span>`, go: () => fitFeatures(fs) }));
    res.innerHTML = out.map((o, i) => `<div data-i="${i}">${o.t}</div>`).join('') || '<div class="muted">Tidak ditemukan</div>';
    res.classList.remove('hidden');
    res.querySelectorAll('[data-i]').forEach(d => d.onclick = () => { out[d.dataset.i].go(); res.classList.add('hidden'); if (isMobile()) openPanel('lp', false); });
  };
}
function fitFeatures(fs) {
  let b = [180, 90, -180, -90];
  const walk = c => typeof c[0] === 'number' ? (b = [Math.min(b[0], c[0]), Math.min(b[1], c[1]), Math.max(b[2], c[0]), Math.max(b[3], c[1])]) : c.forEach(walk);
  fs.forEach(f => walk(f.geometry.coordinates));
  map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: 60, maxZoom: 17 });
}
function buildStrukturList() {
  $('#str-list').innerHTML = Object.entries(RDTR.SYS).map(([k, t]) => `<label class="lyr"><input type="checkbox" data-sys="${k}" ${['pusat', 'transportasi'].includes(k) ? 'checked' : ''}> ${t}</label>`).join('');
  $$('#str-list input').forEach(i => i.onchange = applyStrFilter);
}
function applyStrFilter() {
  const on = [...$$('#str-list input')].filter(i => i.checked).map(i => i.dataset.sys);
  const f = ['in', ['get', 'sys'], ['literal', on]];
  map.setFilter('str-line', ['all', ['==', ['geometry-type'], 'LineString'], f]);
  map.setFilter('str-line-case', ['all', ['==', ['geometry-type'], 'LineString'], f, ['in', ['get', 'nm'], ['literal', ['Jalan Arteri Primer', 'Jalan Kolektor Primer']]]]);
  map.setFilter('str-line-dash', ['all', ['==', ['geometry-type'], 'LineString'], f, ['in', ['get', 'nm'], ['literal', Object.keys(RDTR.LINE).filter(k => RDTR.LINE[k].d)]]]);
  map.setFilter('str-pt', ['all', ['==', ['geometry-type'], 'Point'], f]);
  map.setFilter('str-pt-label', ['all', ['==', ['geometry-type'], 'Point'], ['==', ['get', 'sys'], 'pusat'], f]);
  buildLegend();
}
let hidden = new Set();
function buildLegend() {
  if (!B) return;
  let h = '';
  if (currentTema === 'pola') {
    const rows = B.stats.subzona.slice().sort((a, b) => (SZ[a.kode].jenis + a.kode).localeCompare(SZ[b.kode].jenis + b.kode));
    let lastJ = '';
    rows.forEach(r => {
      const m = SZ[r.kode];
      if (m.jenis !== lastJ) { h += `<div class="lg-h" style="font-weight:800;font-size:12px;color:var(--navy);margin:10px 0 4px">ZONA ${m.jenis.toUpperCase()}</div>`; lastJ = m.jenis; }
      h += `<div class="legend-item ${hidden.has(r.kode) ? 'off' : ''}" data-k="${r.kode}"><span class="sw" style="background:${RDTR.rgb(m.rgb)}"></span><span class="code">${r.kode}</span><span>${m.nama}</span><span class="ha">${RDTR.nf(r.luas_ha, 1)} ha</span></div>`;
    });
  } else if (currentTema === 'kdb') {
    h += `<p class="small"><b>Rasio KDB eksisting terhadap KDB maksimum</b> (tapak bangunan ÷ luas poligon, dibanding ketentuan).</p>` +
      [['#e8f5ef', '< 25%'], ['#a8dfc2', '25–50%'], ['#4cbf86', '50–75%'], ['#f2c14e', '75–100%'], ['#d64545', '> 100% (melampaui)'], ['#d9dee3', 'KDB tidak diatur']].map(([c, t]) => `<div class="legend-item"><span class="sw" style="background:${c}"></span>${t}</div>`).join('');
  } else {
    h += `<p class="small"><b>Kelas jalan acuan poligon</b> (jalan tertinggi yang bersinggungan).</p>` + [['#ff5100', 'Arteri'], ['#ff8c00', 'Kolektor'], ['#9b5aff', 'Lokal'], ['#9aa7b4', 'Lingkungan']].map(([c, t]) => `<div class="legend-item"><span class="sw" style="background:${c}"></span>Jalan ${t}</div>`).join('');
  }
  // struktur
  const on = [...$$('#str-list input')].filter(i => i.checked).map(i => i.dataset.sys);
  const str = STR ? STR.features : [];
  const seen = {};
  str.forEach(f => { if (on.includes(f.properties.sys)) seen[f.properties.nm] = f.geometry.type; });
  if (Object.keys(seen).length) {
    h += `<div style="font-weight:800;font-size:12px;color:var(--navy);margin:14px 0 4px">STRUKTUR RUANG</div>`;
    Object.entries(seen).forEach(([nm, g]) => {
      if (g === 'Point' && RDTR.POINT[nm]) h += `<div class="legend-item"><img src="${RDTR.iconCanvas(nm, 1).toDataURL()}" style="width:20px;height:20px"> ${nm}</div>`;
      else if (RDTR.LINE[nm]) h += `<div class="legend-item"><span class="ln" style="display:inline-block;width:24px;height:${Math.max(2, RDTR.LINE[nm].w)}px;background:${RDTR.rgb(RDTR.LINE[nm].c)};${RDTR.LINE[nm].d ? 'background-image:repeating-linear-gradient(90deg,transparent 0 6px,#fff 6px 9px)' : ''}"></span> ${nm}</div>`;
    });
  }
  if ($('#l-rtrw').checked) {
    h += `<div style="font-weight:800;font-size:12px;color:var(--navy);margin:14px 0 4px">POLA RUANG RTRW (Perda 2/2020)</div>` + Object.entries(RDTR.RTRW).map(([k, v]) => `<div class="legend-item"><span class="sw" style="background:${RDTR.rgb(v)}"></span>${k}</div>`).join('');
  }
  $('#legend').innerHTML = h;
  $$('#legend [data-k]').forEach(d => d.onclick = () => { const k = d.dataset.k; hidden.has(k) ? hidden.delete(k) : hidden.add(k); applyHidden(); buildLegend(); });
}
function applyHidden() {
  const f = hidden.size ? ['!', ['in', ['get', 'kode'], ['literal', [...hidden]]]] : null;
  ['pola-fill', 'pola-line', 'pola-label'].forEach(l => map.setFilter(l, f));
}

// ---------------- klik & info ----------------
function clearSel() { if (map && map.getSource('sel')) map.getSource('sel').setData(EMPTY); }
function onClick(e) {
  if (drawState) return;
  const pad = isMobile() ? 8 : 4;
  const box = [[e.point.x - pad, e.point.y - pad], [e.point.x + pad, e.point.y + pad]];
  const layers = ['str-pt', 'bgn-fill', 'bgn-ext', 'str-line', 'pola-fill'].filter(l => map.getLayer(l) && map.getLayoutProperty(l, 'visibility') !== 'none');
  const fs = map.queryRenderedFeatures(box, { layers });
  if (!fs.length) return;
  const f = fs[0];
  let ctx = { wp: B.wp, B };
  if (f.layer.id.startsWith('bgn')) {
    const p = f.properties; const pf = POLA_BY_ID[p.pid + 1];
    ctx.bangunan = p; ctx.pola = pf ? pf.properties : null;
    const gf = bgFeatures.find(x => x.properties.id === p.id);
    map.getSource('sel').setData(gf || f.toJSON());
    ctx.bgnGeom = gf && gf.geometry;
  } else if (f.layer.id.startsWith('str')) {
    ctx.struktur = f.properties; ctx.pola = null;
    const under = map.queryRenderedFeatures(e.point, { layers: ['pola-fill'] });
    if (under.length) ctx.polaUnder = under[0].properties;
    map.getSource('sel').setData(f.toJSON());
  } else {
    const pf = POLA_BY_ID[f.properties.id];
    ctx.pola = pf.properties; map.getSource('sel').setData(pf);
  }
  if (!ctx.pola && !ctx.struktur) return;
  ctx.onDraw = startDraw;
  selCtx = ctx;
  RDTR.infoPanel($('#info'), ctx);
  openPanel('rp', true);
}

// ---------------- gambar kaveling ----------------
function startDraw(cb) {
  drawState = { pts: [], cb };
  $('#drawbar').classList.remove('hidden'); map.getCanvas().style.cursor = 'crosshair';
  map.doubleClickZoom.disable();
  if (isMobile()) openPanel('rp', false);
  RDTR.toast('Klik pada peta untuk menambahkan titik batas kaveling');
}
function drawRender() {
  const p = drawState.pts, fs = p.map(c => ({ type: 'Feature', geometry: { type: 'Point', coordinates: c } }));
  if (p.length >= 3) fs.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[...p, p[0]]] } });
  else if (p.length === 2) fs.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: p } });
  map.getSource('draw').setData({ type: 'FeatureCollection', features: fs });
}
map.on('click', e => { if (!drawState) return; drawState.pts.push([e.lngLat.lng, e.lngLat.lat]); drawRender(); });
map.on('dblclick', e => { if (drawState) { e.preventDefault(); finishDraw(); } });
function finishDraw() {
  if (!drawState) return;
  const p = drawState.pts; const cb = drawState.cb; drawState = null;
  $('#drawbar').classList.add('hidden'); map.getCanvas().style.cursor = ''; map.doubleClickZoom.enable();
  if (p.length >= 3) { const a = RDTR.ringArea([...p, p[0]]); RDTR.toast(`Luas kaveling digambar: ${RDTR.nf(a)} m²`); cb(a); }
  openPanel('rp', true);
}
$('#draw-done').onclick = finishDraw;
$('#draw-cancel').onclick = () => { drawState = null; $('#drawbar').classList.add('hidden'); map.getSource('draw').setData(EMPTY); map.doubleClickZoom.enable(); openPanel('rp', true); };

/** titik label terpisah dari sumber poligon (kegagalan unduh font tidak menghapus poligon) */
function labelPts(fc) {
  return { type: 'FeatureCollection', features: fc.features.filter(f => f.properties.luas > 300).map(f => {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    let best = polys[0], ba = 0; polys.forEach(p => { const a = RDTR.ringArea(p[0]); if (a > ba) { ba = a; best = p; } });
    const xs = best[0].map(c => c[0]), ys = best[0].map(c => c[1]);
    return { type: 'Feature', properties: { kode: f.properties.kode }, geometry: { type: 'Point', coordinates: [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2] } };
  }) };
}
