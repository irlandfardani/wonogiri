/* =========================================================
   Peta 3D (CesiumJS – tanpa token Cesium ion)
   ========================================================= */
RDTR.renderHeader('peta3d.html');
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const isMobile = () => matchMedia('(max-width:900px)').matches;
const C = Cesium;
let B = null, SZ = null, POLA = null, POLA_BY_ID = {}, polaPrim = null, batasPrim = null, strColl = {}, bgIndex = [], blocks = {}, BG = {}, sel = null, simEnts = [];
let colorMode = 'zona', heightMode = 'eks', polaAlpha = 0.7;
const MAX_BLOCKS = () => window.__all ? 999 : (isMobile() ? 8 : 60);
const AUTO_CAP = () => isMobile() ? 4 : 9;

function loading(on, t) { $('#loading').classList.toggle('hidden', !on); if (t) $('#loading-t').textContent = t; }
function openPanel(id, on = true) { $('#' + id).classList.toggle('collapsed', !on); if (on && isMobile()) $('#' + (id === 'lp' ? 'rp' : 'lp')).classList.add('collapsed'); }
$$('[data-close]').forEach(b => b.onclick = () => { openPanel(b.dataset.close, false); if (b.dataset.close === 'rp') unselect(); });
$('#fab-lp').onclick = () => openPanel('lp', true);
$$('[data-lt]').forEach(b => b.onclick = () => { $$('[data-lt]').forEach(x => x.classList.toggle('active', x === b)); $$('[data-lp]').forEach(p => p.classList.toggle('hidden', p.dataset.lp !== b.dataset.lt)); });
if (isMobile()) $('#lp').classList.add('collapsed');

// ---------------- viewer ----------------
const IMG = {
  light: () => new C.UrlTemplateImageryProvider({ url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png', subdomains: 'abcd', maximumLevel: 19, credit: '© OpenStreetMap contributors © CARTO' }),
  sat: () => new C.UrlTemplateImageryProvider({ url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', maximumLevel: 19, credit: 'Imagery © Esri' }),
  osm: () => new C.UrlTemplateImageryProvider({ url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maximumLevel: 19, credit: '© OpenStreetMap contributors' }),
};
const viewer = new C.Viewer('cesium', {
  baseLayer: new C.ImageryLayer(IMG.light()), terrainProvider: new C.EllipsoidTerrainProvider(),
  baseLayerPicker: false, geocoder: false, homeButton: false, sceneModePicker: false, navigationHelpButton: false, animation: false, timeline: false,
  fullscreenButton: false, infoBox: false, selectionIndicator: false, requestRenderMode: true, maximumRenderTimeChange: Infinity,
  msaaSamples: isMobile() ? 1 : 4,
});
const scene = viewer.scene;
scene.globe.baseColor = C.Color.fromCssColorString('#eef3f7');
scene.globe.showGroundAtmosphere = false;
scene.fog.enabled = false;
scene.screenSpaceCameraController.minimumZoomDistance = 20;
scene.light = new C.DirectionalLight({ direction: new C.Cartesian3(0.35, -0.6, -0.72), intensity: 2.2 });
const R = () => scene.requestRender();
$$('#basemap button').forEach(b => b.onclick = () => {
  $$('#basemap button').forEach(x => x.classList.toggle('active', x === b));
  const layers = viewer.imageryLayers; layers.removeAll(); layers.addImageryProvider(IMG[b.dataset.b]()); R();
});

// ---------------- util geometri ----------------
function rings(geom) { // -> array of polygons [outer, holes...] in [lng,lat]
  if (geom.type === 'Polygon') return [geom.coordinates];
  if (geom.type === 'MultiPolygon') return geom.coordinates;
  return [];
}
function hier(poly) {
  const flat = r => C.Cartesian3.fromDegreesArray(r.slice(0, -1).flat());
  return new C.PolygonHierarchy(flat(poly[0]), poly.slice(1).map(h => new C.PolygonHierarchy(flat(h))));
}
const zoneColor = (k, a = 1) => { const m = SZ[k]; return m ? new C.Color(m.rgb[0] / 255, m.rgb[1] / 255, m.rgb[2] / 255, a) : new C.Color(0.8, 0.8, 0.8, a); };
const NEUTRAL = C.Color.fromCssColorString('#f1e7d0');
const hRamp = h => { const s = [[3, '#e8f5ef'], [5, '#8fd3b3'], [8, '#2fb06f'], [12, '#1460a8'], [16, '#0a2540']]; let c = s[0][1]; s.forEach(([v, col]) => { if (h >= v) c = col; }); return C.Color.fromCssColorString(c); };
function bColor(p) {
  if (colorMode === 'netral') return NEUTRAL;
  if (colorMode === 'tinggi') return hRamp(heightOf(p));
  if (colorMode === 'tb') return p.ok < 0 ? C.Color.fromCssColorString('#9aa7b4') : (heightOf(p) <= p.tb + 1e-6 ? C.Color.fromCssColorString('#2fb06f') : C.Color.fromCssColorString('#d64545'));
  const z = zoneColor(p.z); return C.Color.lerp(z, C.Color.WHITE, 0.12, new C.Color());
}
function heightOf(p) { return heightMode === 'max' && p.tb > 0 ? Math.max(p.h, p.tb) : p.h; }

// ---------------- pola ruang ----------------
function buildPola() {
  if (polaPrim) scene.primitives.remove(polaPrim);
  const inst = [];
  POLA.features.forEach(f => rings(f.geometry).forEach((poly, i) => {
    try {
      inst.push(new C.GeometryInstance({
        id: 'p:' + f.properties.id,
        geometry: new C.PolygonGeometry({ polygonHierarchy: hier(poly), height: 0, vertexFormat: C.PerInstanceColorAppearance.VERTEX_FORMAT, granularity: C.Math.RADIANS_PER_DEGREE }),
        attributes: { color: C.ColorGeometryInstanceAttribute.fromColor(zoneColor(f.properties.kode, polaAlpha)) },
      }));
    } catch (e) { /* lewati geometri rusak */ }
  }));
  polaPrim = scene.primitives.add(new C.Primitive({ geometryInstances: inst, appearance: new C.PerInstanceColorAppearance({ flat: true, translucent: true }), asynchronous: true, releaseGeometryInstances: true, allowPicking: true }));
  polaPrim.show = $('#l-pola').checked;
  polaPrim.readyPromise ? polaPrim.readyPromise.then(R) : setTimeout(R, 1500);
}
function setPolaAlpha(a) {
  polaAlpha = a;
  if (!polaPrim || !polaPrim.ready) return;
  POLA.features.forEach(f => { const at = polaPrim.getGeometryInstanceAttributes('p:' + f.properties.id); if (at) at.color = C.ColorGeometryInstanceAttribute.toValue(zoneColor(f.properties.kode, a)); });
  R();
}
async function buildBatas(wp) {
  if (batasPrim) scene.primitives.remove(batasPrim);
  const [wpb, swp] = await Promise.all([RDTR.load.batas(wp), RDTR.load.swp(wp)]);
  batasPrim = new C.PolylineCollection();
  const add = (fc, color, w) => fc.features.forEach(f => rings(f.geometry).forEach(poly => poly.forEach(r => batasPrim.add({ positions: C.Cartesian3.fromDegreesArrayHeights(r.flatMap(c => [c[0], c[1], 1.2])), width: w, material: C.Material.fromType('Color', { color }) }))));
  add(swp, C.Color.fromCssColorString('#0a2540').withAlpha(0.8), 2);
  add(wpb, C.Color.fromCssColorString('#178a57'), 4);
  scene.primitives.add(batasPrim); batasPrim.show = $('#l-batas').checked; R();
}

// ---------------- struktur ----------------
async function buildStruktur(wp) {
  Object.values(strColl).forEach(o => { scene.primitives.remove(o.lines); scene.primitives.remove(o.bb); scene.primitives.remove(o.lb); });
  strColl = {};
  const str = await RDTR.load.struktur(wp);
  const img = {};
  Object.keys(RDTR.SYS).forEach(s => {
    strColl[s] = { lines: scene.primitives.add(new C.PolylineCollection()), bb: scene.primitives.add(new C.BillboardCollection({ scene })), lb: scene.primitives.add(new C.LabelCollection({ scene })) };
  });
  str.features.forEach(f => {
    const p = f.properties, o = strColl[p.sys]; if (!o) return;
    const g = f.geometry;
    if (g.type === 'Point') {
      img[p.nm] = img[p.nm] || RDTR.iconCanvas(p.nm, 2);
      const pos = C.Cartesian3.fromDegrees(g.coordinates[0], g.coordinates[1], 2);
      o.bb.add({ position: pos, image: img[p.nm], scale: p.sys === 'pusat' ? 0.62 : 0.48, verticalOrigin: C.VerticalOrigin.BOTTOM, disableDepthTestDistance: Number.POSITIVE_INFINITY, id: { str: p }, pixelOffset: new C.Cartesian2(0, -4) });
      if (p.sys === 'pusat' && p.rm) o.lb.add({ position: pos, text: p.rm.split(';')[0], font: '700 12px "Plus Jakarta Sans",sans-serif', fillColor: C.Color.fromCssColorString('#0a2540'), outlineColor: C.Color.WHITE, outlineWidth: 3, style: C.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new C.Cartesian2(0, -44), verticalOrigin: C.VerticalOrigin.BOTTOM, disableDepthTestDistance: Number.POSITIVE_INFINITY, distanceDisplayCondition: new C.DistanceDisplayCondition(0, 9000) });
    } else {
      const st = RDTR.LINE[p.nm] || { c: [120, 120, 120], w: 1 };
      const lines = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
      lines.forEach(l => o.lines.add({ positions: C.Cartesian3.fromDegreesArrayHeights(l.flatMap(c => [c[0], c[1], 1.5])), width: Math.max(1.5, st.w * 1.1), material: st.d ? C.Material.fromType('PolylineDash', { color: C.Color.fromBytes(...st.c), dashLength: 12 }) : C.Material.fromType('Color', { color: C.Color.fromBytes(...st.c) }), id: { str: p } }));
    }
  });
  applyStr();
}
function applyStr() {
  const on = [...$$('#str-list input')].filter(i => i.checked).map(i => i.dataset.sys);
  Object.entries(strColl).forEach(([s, o]) => { o.lines.show = o.bb.show = o.lb.show = on.includes(s); });
  buildLegend(); R();
}

// ---------------- bangunan ----------------
function blockKey(i) { return i.file; }
function buildBlock(i, fc) {
  const old = blocks[i.file]; if (old && old.prim) scene.primitives.remove(old.prim);
  const inst = [];
  fc.features.forEach(f => {
    const p = f.properties; BG[p.id] = { p, g: f.geometry, blk: i.file };
    rings(f.geometry).forEach(poly => {
      inst.push(new C.GeometryInstance({
        id: 'b:' + p.id,
        geometry: new C.PolygonGeometry({ polygonHierarchy: hier(poly), height: 0.25, extrudedHeight: heightOf(p), vertexFormat: C.PerInstanceColorAppearance.VERTEX_FORMAT }),
        attributes: { color: C.ColorGeometryInstanceAttribute.fromColor(bColor(p)) },
      }));
    });
  });
  const prim = scene.primitives.add(new C.Primitive({ geometryInstances: inst, appearance: new C.PerInstanceColorAppearance({ translucent: false, closed: true }), asynchronous: true, releaseGeometryInstances: true, shadows: C.ShadowMode.DISABLED }));
  prim.show = $('#l-bgn').checked;
  blocks[i.file] = { prim, fc, i, t: Date.now() };
  const wait = () => prim.ready ? R() : setTimeout(wait, 200); wait();
}
async function loadBlocks(list) {
  const wp = B.wp;
  const need = list.filter(i => !blocks[i.file]);
  if (!need.length) return;
  loading(true, `Membangun bangunan 3D (${need.length} blok)…`);
  need.forEach(i => blocks[i.file] = { pending: true, i, t: Date.now() });
  for (const i of need) {
    const fc = await RDTR.load.bg(wp, i.file);
    if (wp !== B.wp) return;
    fc.features.forEach(f => { const p = f.properties, r = RDTR.aturan(B.pz, p.z, p.j); p.tb = r && r.tb ? r.tb : -1; p.ok = p.tb < 0 ? -1 : (p.h <= p.tb ? 1 : 0); });
    buildBlock(i, fc);
  }
  // batasi jumlah blok di ponsel
  const loaded = Object.values(blocks).filter(b => b.prim);
  if (loaded.length > MAX_BLOCKS()) {
    const cam = viewer.camera.positionCartographic, cx = C.Math.toDegrees(cam.longitude), cy = C.Math.toDegrees(cam.latitude);
    loaded.sort((a, b) => dist(b.i, cx, cy) - dist(a.i, cx, cy)).slice(0, loaded.length - MAX_BLOCKS()).forEach(b => { scene.primitives.remove(b.prim); delete blocks[b.i.file]; });
  }
  loading(false); stat(); R();
}
function dist(i, x, y) { const cx = (i.bbox[0] + i.bbox[2]) / 2, cy = (i.bbox[1] + i.bbox[3]) / 2; return Math.hypot(cx - x, cy - y); }
function stat() {
  const n = Object.values(blocks).filter(b => b.prim).reduce((s, b) => s + b.i.n, 0);
  $('#bgn-stat').textContent = `${RDTR.nf(n)} bangunan dari ${RDTR.nf(B.stats.n_bangunan)} dimuat (${Object.values(blocks).filter(b => b.prim).length}/${bgIndex.length} blok)`;
}
let camTimer;
function onCamera() {
  clearTimeout(camTimer);
  camTimer = setTimeout(() => {
    if (!B || !$('#l-bgn').checked) return;
    const h = viewer.camera.positionCartographic.height; if (h > 9000) return;
    const rect = viewer.camera.computeViewRectangle(); if (!rect) return;
    const w = C.Math.toDegrees(rect.west), e = C.Math.toDegrees(rect.east), s = C.Math.toDegrees(rect.south), n = C.Math.toDegrees(rect.north);
    const cam = viewer.camera.positionCartographic, cx = C.Math.toDegrees(cam.longitude), cy = C.Math.toDegrees(cam.latitude);
    const vis = bgIndex.filter(i => !(i.bbox[2] < w || i.bbox[0] > e || i.bbox[3] < s || i.bbox[1] > n)).sort((a, b) => dist(a, cx, cy) - dist(b, cx, cy)).slice(0, AUTO_CAP());
    loadBlocks(vis);
  }, 350);
}
viewer.camera.percentageChanged = 0.15;
viewer.camera.changed.addEventListener(onCamera);
viewer.camera.moveEnd.addEventListener(onCamera);
function recolor() {
  Object.values(blocks).forEach(b => {
    if (!b.prim || !b.prim.ready) return;
    b.fc.features.forEach(f => { const at = b.prim.getGeometryInstanceAttributes('b:' + f.properties.id); if (at) at.color = C.ColorGeometryInstanceAttribute.toValue(bColor(f.properties)); });
  });
  if (sel && sel.type === 'b') highlight(sel.id, true);
  legendBgn(); R();
}
function rebuildHeights() { Object.values(blocks).forEach(b => b.prim && buildBlock(b.i, b.fc)); legendBgn(); }
function legendBgn() {
  let h = '';
  if (colorMode === 'zona') h = 'Warna bangunan = warna sub-zona tempat bangunan berdiri.';
  if (colorMode === 'tinggi') h = '<span class="sw" style="background:#e8f5ef"></span> 3 m <span class="sw" style="background:#2fb06f"></span> 8 m <span class="sw" style="background:#1460a8"></span> 12 m <span class="sw" style="background:#0a2540"></span> ≥16 m';
  if (colorMode === 'tb') h = '<span class="sw" style="background:#2fb06f"></span> ≤ TB maks <span class="sw" style="background:#d64545"></span> > TB maks <span class="sw" style="background:#9aa7b4"></span> tidak diatur';
  if (heightMode === 'max') h += '<br><b>Skenario terbangun maksimum:</b> tinggi bangunan dinaikkan ke TB maks sub-zona (bangunan yang sudah lebih tinggi tetap).';
  $('#bgn-leg').innerHTML = h;
}

// ---------------- pemilihan ----------------
const HL = C.Color.fromCssColorString('#ffd400');
function highlight(id, on) {
  const b = BG[id]; if (!b) return; const blk = blocks[b.blk]; if (!blk || !blk.prim || !blk.prim.ready) return;
  const at = blk.prim.getGeometryInstanceAttributes('b:' + id); if (at) at.color = C.ColorGeometryInstanceAttribute.toValue(on ? HL : bColor(b.p)); R();
}
function unselect() { if (sel && sel.type === 'b') highlight(sel.id, false); sel = null; }
const handler = new C.ScreenSpaceEventHandler(scene.canvas);
handler.setInputAction(ev => {
  const picked = scene.pick(ev.position);
  if (!C.defined(picked)) return;
  const id = picked.id;
  let ctx = { wp: B.wp, B };
  if (id && typeof id === 'object' && id.str) {
    ctx.struktur = id.str; ctx.pola = null;
  } else if (typeof id === 'string' && id.startsWith('b:')) {
    const bid = +id.slice(2); const b = BG[bid]; if (!b) return;
    unselect(); sel = { type: 'b', id: bid }; highlight(bid, true);
    ctx.bangunan = b.p; ctx.pola = POLA_BY_ID[b.p.pid + 1] && POLA_BY_ID[b.p.pid + 1].properties; ctx.bgnGeom = b.g;
  } else if (typeof id === 'string' && id.startsWith('p:')) {
    unselect(); const f = POLA_BY_ID[+id.slice(2)]; if (!f) return; ctx.pola = f.properties; sel = { type: 'p', id: f.properties.id, f };
    const cart = scene.pickPosition(ev.position) || viewer.camera.pickEllipsoid(ev.position);
    if (cart) { const cg = C.Cartographic.fromCartesian(cart); ctx.clickLL = [C.Math.toDegrees(cg.longitude), C.Math.toDegrees(cg.latitude)]; }
  } else return;
  ctx.onSim3D = sim => showMass(ctx, sim);
  RDTR.infoPanel($('#info'), ctx);
  openPanel('rp', true);
}, C.ScreenSpaceEventType.LEFT_CLICK);

// ---------------- massa simulasi ----------------
function clearMass() { simEnts.forEach(e => viewer.entities.remove(e)); simEnts = []; $('#v-clear').classList.add('hidden'); R(); }
$('#v-clear').onclick = clearMass;
function scaleRing(ring, k, c) { return ring.map(p => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]); }
function centroid(ring) { let x = 0, y = 0; ring.slice(0, -1).forEach(p => { x += p[0]; y += p[1]; }); const n = ring.length - 1; return [x / n, y / n]; }
function squareAt(c, area) {
  const s = Math.sqrt(area) / 2, dLat = s / 110574, dLng = s / (111320 * Math.cos(c[1] * Math.PI / 180));
  return [[c[0] - dLng, c[1] - dLat], [c[0] + dLng, c[1] - dLat], [c[0] + dLng, c[1] + dLat], [c[0] - dLng, c[1] + dLat], [c[0] - dLng, c[1] - dLat]];
}
function showMass(ctx, sim) {
  clearMass();
  const { res, inp, r } = sim; const tapak = inp.tapak, L = inp.L, H = inp.lantai * inp.tinggiLantai;
  let ring, cen;
  if (ctx.bgnGeom) { const outer = rings(ctx.bgnGeom)[0][0]; cen = centroid(outer); const a = RDTR.ringArea(outer); ring = scaleRing(outer, Math.sqrt(Math.max(tapak, 1) / a), cen); }
  else { cen = ctx.clickLL || [B.stats.center[0], B.stats.center[1]]; ring = squareAt(cen, Math.max(tapak, 1)); }
  const kav = ctx.bgnGeom ? scaleRing(ring, Math.sqrt(L / Math.max(tapak, 1)), cen) : squareAt(cen, L);
  const env = ctx.bgnGeom ? scaleRing(ring, Math.sqrt(res.lim.tapakMax / Math.max(tapak, 1)), cen) : squareAt(cen, res.lim.tapakMax);
  if (ctx.bangunan) highlight(ctx.bangunan.id, false);
  const P = rr => C.Cartesian3.fromDegreesArray(rr.slice(0, -1).flat());
  simEnts.push(viewer.entities.add({ polygon: { hierarchy: P(kav), height: 0.3, material: C.Color.fromCssColorString('#ffffff').withAlpha(0.55), outline: false } }));
  simEnts.push(viewer.entities.add({ polyline: { positions: C.Cartesian3.fromDegreesArrayHeights(kav.flatMap(c => [c[0], c[1], 0.5])), width: 3, material: new C.PolylineDashMaterialProperty({ color: C.Color.fromCssColorString('#e8a317') }) } }));
  if (r.tb) simEnts.push(viewer.entities.add({ polygon: { hierarchy: P(env), height: 0.4, extrudedHeight: r.tb, material: C.Color.fromCssColorString('#1e7fd0').withAlpha(0.16), outline: true, outlineColor: C.Color.fromCssColorString('#1e7fd0') } }));
  simEnts.push(viewer.entities.add({ polygon: { hierarchy: P(ring), height: 0.5, extrudedHeight: H, material: C.Color.fromCssColorString(res.ok ? '#2fb06f' : '#d64545').withAlpha(0.9), outline: true, outlineColor: C.Color.WHITE } }));
  for (let k = 1; k < inp.lantai; k++) simEnts.push(viewer.entities.add({ polyline: { positions: C.Cartesian3.fromDegreesArrayHeights(ring.flatMap(c => [c[0], c[1], k * inp.tinggiLantai])), width: 1.5, material: C.Color.WHITE.withAlpha(0.8) } }));
  simEnts.push(viewer.entities.add({ position: C.Cartesian3.fromDegrees(cen[0], cen[1], H + 3), label: { text: `${inp.lantai} lt · ${RDTR.nf(H, 1)} m · KLB ${RDTR.nf(res.val.KLB, 2)}`, font: '700 13px "Plus Jakarta Sans",sans-serif', fillColor: C.Color.WHITE, showBackground: true, backgroundColor: C.Color.fromCssColorString(res.ok ? '#178a57' : '#b83232'), verticalOrigin: C.VerticalOrigin.BOTTOM, disableDepthTestDistance: Number.POSITIVE_INFINITY } }));
  $('#v-clear').classList.remove('hidden');
  viewer.camera.flyTo({ destination: C.Cartesian3.fromDegrees(cen[0] - 0.0012, cen[1] - 0.0016, 120), orientation: { heading: C.Math.toRadians(30), pitch: C.Math.toRadians(-32) }, duration: 1.2 });
  if (isMobile()) openPanel('rp', false);
  R();
}

// ---------------- kamera ----------------
function flyWP(dur = 1.5, top = false) {
  const bb = B.stats.bbox;
  if (top) return viewer.camera.flyTo({ destination: C.Rectangle.fromDegrees(...bb), duration: dur });
  const c = B.stats.center;
  viewer.camera.flyTo({ destination: C.Cartesian3.fromDegrees(c[0], c[1] - 0.06, 5200), orientation: { heading: 0, pitch: C.Math.toRadians(-42) }, duration: dur });
}
$('#v-home').onclick = () => flyWP(1.2);
$('#v-top').onclick = () => { const c = viewer.camera.positionCartographic; const p = viewer.camera.pickEllipsoid(new C.Cartesian2(scene.canvas.clientWidth / 2, scene.canvas.clientHeight / 2)); const t = p ? C.Cartographic.fromCartesian(p) : c; viewer.camera.flyTo({ destination: C.Cartesian3.fromRadians(t.longitude, t.latitude, Math.min(c.height * 1.6, 6000)), orientation: { heading: 0, pitch: C.Math.toRadians(-90) }, duration: 1 }); };
$('#v-tilt').onclick = () => { const p = viewer.camera.pickEllipsoid(new C.Cartesian2(scene.canvas.clientWidth / 2, scene.canvas.clientHeight / 2)); if (!p) return; const t = C.Cartographic.fromCartesian(p); viewer.camera.flyTo({ destination: C.Cartesian3.fromRadians(t.longitude, t.latitude - 0.0000045 * 400, 330), orientation: { heading: 0, pitch: C.Math.toRadians(-35) }, duration: 1 }); };

// ---------------- kontrol ----------------
$('#str-list').innerHTML = Object.entries(RDTR.SYS).map(([k, t]) => `<label class="lyr"><input type="checkbox" data-sys="${k}" ${['pusat', 'transportasi'].includes(k) ? 'checked' : ''}> ${t}</label>`).join('');
$$('#str-list input').forEach(i => i.onchange = applyStr);
$('#l-pola').onchange = e => { if (polaPrim) polaPrim.show = e.target.checked; R(); };
$('#o-pola').oninput = e => setPolaAlpha(e.target.value / 100);
$('#l-batas').onchange = e => { if (batasPrim) batasPrim.show = e.target.checked; R(); };
$('#l-bgn').onchange = e => { Object.values(blocks).forEach(b => b.prim && (b.prim.show = e.target.checked)); if (e.target.checked) onCamera(); R(); };
$$('#bgn-color button').forEach(b => b.onclick = () => { $$('#bgn-color button').forEach(x => x.classList.toggle('active', x === b)); colorMode = b.dataset.m; recolor(); });
$$('#bgn-h button').forEach(b => b.onclick = () => { $$('#bgn-h button').forEach(x => x.classList.toggle('active', x === b)); heightMode = b.dataset.h; rebuildHeights(); recolor(); });
$('#load-all').onclick = () => { if (isMobile() && !confirm('Memuat seluruh bangunan dapat memberatkan ponsel. Lanjutkan?')) return; loadBlocksAll(); };
async function loadBlocksAll() { window.__all = true; await loadBlocks(bgIndex); }

function buildLegend() {
  if (!B) return;
  let h = '<div style="font-weight:800;font-size:12px;color:var(--navy);margin:4px 0">POLA RUANG</div>';
  B.stats.subzona.slice().sort((a, b) => b.luas_ha - a.luas_ha).forEach(r => { const m = SZ[r.kode]; h += `<div class="legend-item"><span class="sw" style="background:${RDTR.rgb(m.rgb)}"></span><span class="code">${r.kode}</span><span>${m.nama}</span><span class="ha">${RDTR.nf(r.nb)} bgn</span></div>`; });
  const on = [...$$('#str-list input')].filter(i => i.checked).map(i => i.dataset.sys);
  h += '<div style="font-weight:800;font-size:12px;color:var(--navy);margin:12px 0 4px">STRUKTUR RUANG</div>';
  Object.entries(RDTR.POINT).forEach(([nm]) => { h += `<div class="legend-item"><img src="${RDTR.iconCanvas(nm, 1).toDataURL()}" style="width:20px;height:20px"> ${nm}</div>`; });
  ['Jalan Arteri Primer', 'Jalan Kolektor Primer', 'Jalan Lokal Primer', 'Jalan Lingkungan Primer'].forEach(nm => h += `<div class="legend-item"><span style="display:inline-block;width:24px;height:${RDTR.LINE[nm].w}px;background:${RDTR.rgb(RDTR.LINE[nm].c)}"></span> ${nm}</div>`);
  $('#legend').innerHTML = h;
}

// ---------------- WP ----------------
async function loadWP(wp) {
  loading(true, 'Memuat ' + RDTR.WP[wp].nama + '…');
  clearMass(); unselect(); openPanel('rp', false);
  Object.values(blocks).forEach(b => b.prim && scene.primitives.remove(b.prim)); blocks = {}; BG = {}; window.__all = false;
  SZ = SZ || await RDTR.load.subzona();
  B = await RDTR.bundle(wp);
  POLA = await RDTR.load.pola(wp); POLA_BY_ID = {}; POLA.features.forEach(f => POLA_BY_ID[f.properties.id] = f);
  bgIndex = await RDTR.load.bgIndex(wp);
  buildPola(); await buildBatas(wp); await buildStruktur(wp);
  buildLegend(); legendBgn(); stat();
  loading(false);
  flyWP(2);
  // muat blok terdekat ke pusat pelayanan utama
  setTimeout(onCamera, 2300);
}
window.addEventListener('wpchange', e => loadWP(e.detail));
loadWP(RDTR.wp);
