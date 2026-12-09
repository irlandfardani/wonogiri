"""Pipeline data spasial RDTR Wonogiri -> data web (GeoJSON ringan).
Jalankan: python3 pipeline_geo.py <src_root> <out_root>
"""
import sys, os, json, glob, math, time
import numpy as np, pandas as pd, geopandas as gpd
from shapely import set_precision
from shapely.geometry import mapping
sys.path.insert(0, os.path.dirname(__file__))
from subzona import SUBZONA

SRC = sys.argv[1]; OUT = sys.argv[2]
UTM = 'EPSG:32749'
FLOOR_H = 4.0
WPS = {
  'jatisrono': {'dir': 'Jatisrono', 'bgn': 'ketinggianbangunandanpola_jatisrono.json', 'nama': 'WP Perkotaan Jatisrono', 'kode': 'VI'},
  'baturetno': {'dir': 'Baturetno', 'bgn': 'ketinggianbangunandanpola_baturetno.json', 'nama': 'WP Perkotaan Baturetno', 'kode': 'V'},
}
ROADCLS = {'Jalan Arteri Primer': 'ART', 'Jalan Kolektor Primer': 'KOL', 'Jalan Lokal Primer': 'LOK', 'Jalan Lingkungan Primer': 'LING'}
ROADRANK = {'ART': 4, 'KOL': 3, 'LOK': 2, 'LING': 1}

STRUKTUR_FILES = [
 ('pusat', 'Pusat Pelayanan', ['Rencana_Pengembangan_Pusat_Pelayanan']),
 ('transportasi', 'Jaringan Transportasi', ['Rencana_Jaringan_Transportasi', 'Rencana_Infrastruktur_Transportasi']),
 ('energi', 'Jaringan Energi', ['Rencana_Jaringan_Energi', 'Rencana_Infrastruktur_Energi']),
 ('telekomunikasi', 'Jaringan Telekomunikasi', ['Rencana_Jaringan_Telekomunikasi', 'Rencana_Infrastruktur_Telekomunikasi']),
 ('sda', 'Jaringan Sumber Daya Air', ['Rencana_Jaringan_Sumber_Daya_Air', 'Rencana_Infrastruktur_Sumber_Daya_Air']),
 ('airminum', 'Jaringan Air Minum', ['Rencana_Jaringan_Air_Minum', 'Rencana_Infrastruktur_Air_Minum']),
 ('drainase', 'Jaringan Drainase', ['Rencana_Jaringan_Drainase', 'Rencana_Infrastruktur_Drainase']),
 ('limbah', 'Jaringan Air Limbah & B3', ['Rencana_Jaringan_Pengelolaan_Air_Limbah_dan_Pengelolaan_Limbah_Bahan_Berbahaya_dan_Beracun__B3_', 'Rencana_Infrastruktur_Pengelolaan_Air_Limbah_dan_Pengelolaan_Limbah_Bahan_Berbahaya_dan_Beracun__B3_']),
 ('sampah', 'Jaringan Persampahan', ['Rencana_Jaringan_Persampahan']),
 ('lainnya', 'Prasarana Lainnya (Evakuasi & Pejalan Kaki)', ['Rencana_Jaringan_Prasarana_Lainnya', 'Rencana_Infrastruktur_Prasarana_Lainnya']),
]

def rnd(v, n=2):
    try:
        if v is None or (isinstance(v, float) and math.isnan(v)): return None
        return round(float(v), n)
    except Exception: return None

def clean(s):
    if s is None or (isinstance(s, float) and math.isnan(s)): return ''
    s = str(s).strip()
    return '' if s in ('Tidak Ada', '-', ' ') else s

def write_geojson(gdf, path, props, prec=6):
    """tulis GeoJSON ringkas (koordinat dibulatkan)."""
    g = gdf.to_crs(4326)
    geoms = set_precision(g.geometry.values, 10 ** -prec)
    feats = []
    for geom, (_, row) in zip(geoms, g.iterrows()):
        if geom is None or geom.is_empty: continue
        p = {k: (row[k] if not (isinstance(row[k], float) and math.isnan(row[k])) else None) for k in props}
        feats.append({'type': 'Feature', 'geometry': mapping(geom), 'properties': p})
    fc = {'type': 'FeatureCollection', 'features': feats}
    with open(path, 'w') as f:
        json.dump(fc, f, separators=(',', ':'), ensure_ascii=False)
    return os.path.getsize(path)

def kode_blok(wp, swp, blk):
    swp = str(swp).replace('SWP', '').strip()
    blk = str(blk).strip()
    if wp == 'jatisrono':
        # 'BLOK VI.D.4'
        b = blk.replace('BLOK', '').strip()
        return b, swp
    return f'V.{swp}.{blk}', swp

def process_wp(wp, cfg):
    t0 = time.time()
    d = os.path.join(SRC, cfg['dir'], 'JSON')
    od = os.path.join(OUT, wp); os.makedirs(os.path.join(od, 'bangunan'), exist_ok=True)
    # ---------- jalan
    roads = gpd.read_file(os.path.join(d, 'Rencana_Jaringan_Transportasi.geojson')).to_crs(UTM)
    roads['cls'] = roads['NAMOBJ'].map(ROADCLS).fillna('LING')
    roads['rank'] = roads['cls'].map(ROADRANK)
    roads = roads[roads.geometry.notna() & ~roads.geometry.is_empty]

    # ---------- pola ruang
    pola = gpd.read_file(os.path.join(d, 'Rencana_Pola_Ruang.geojson')).to_crs(UTM)
    pola = pola[pola.geometry.notna()].copy()
    pola['geometry'] = pola.geometry.make_valid()
    pola = pola.explode(index_parts=False)
    pola = pola[pola.geom_type.isin(['Polygon', 'MultiPolygon'])]
    pola = pola.dissolve(by='OBJECTID', aggfunc='first').reset_index()
    unknown = set(pola['NAMOBJ']) - set(SUBZONA)
    print(wp, 'subzona tak dikenal:', unknown)
    pola['kode'] = pola['NAMOBJ'].map(lambda n: SUBZONA[n][0])
    pola['luas'] = pola.geometry.area
    pola['pid'] = np.arange(len(pola))
    bl = pola.apply(lambda r: kode_blok(wp, r['KODSWP'], r['KODBLK']), axis=1)
    pola['blok'] = [b for b, s in bl]; pola['swp'] = [s for b, s in bl]
    bad = pola['blok'].astype(str).str.contains('nan|None')
    if bad.any():
        good = pola[~bad]
        nn = gpd.sjoin_nearest(pola[bad][['pid', 'geometry']], good[['blok', 'swp', 'geometry']]).drop_duplicates('pid').set_index('pid')
        pola.loc[bad, 'blok'] = pola.loc[bad, 'pid'].map(nn['blok']).values
        pola.loc[bad, 'swp'] = pola.loc[bad, 'pid'].map(nn['swp']).values
        print(wp, 'blok kosong diisi dari tetangga:', int(bad.sum()))
    # kelas jalan: jalan kelas tertinggi yang bersinggungan (buffer 12 m), selain itu terdekat
    pb = gpd.GeoDataFrame({'pid': pola['pid']}, geometry=pola.geometry.buffer(12), crs=UTM)
    j = gpd.sjoin(pb, roads[['rank', 'geometry']], predicate='intersects')
    best = j.groupby('pid')['rank'].max()
    near = gpd.sjoin_nearest(pola[['pid', 'geometry']], roads[['rank', 'geometry']], max_distance=300).groupby('pid')['rank'].max()
    inv = {v: k for k, v in ROADRANK.items()}
    pola['jalan'] = pola['pid'].map(best).fillna(pola['pid'].map(near)).fillna(1).astype(int).map(inv)

    # ---------- bangunan
    bg = gpd.read_file(os.path.join(d, cfg['bgn']), columns=['id', 'height', 'NAMOBJ', 'WADMKD', 'LP2B_2', 'KRB_03'])
    bg = bg[bg.geometry.notna()].to_crs(UTM)
    bg['geometry'] = bg.geometry.make_valid().buffer(0.01)
    # satu bangunan terpotong batas zona -> gabungkan kembali berdasar id Open Buildings
    bg['LP2B_2'] = bg['LP2B_2'].astype(str)
    bg = bg.dissolve(by='id', aggfunc={'height': 'max', 'WADMKD': 'first', 'LP2B_2': 'max', 'KRB_03': 'first'}).reset_index(drop=True)
    bg['geometry'] = bg.geometry.buffer(-0.01)
    bg = bg[bg.geom_type.isin(['Polygon', 'MultiPolygon'])].copy()
    bg['a'] = bg.geometry.area
    bg = bg[bg['a'] >= 4].copy()  # buang serpihan < 4 m2
    bg['h'] = bg['height'].clip(lower=2.5).round(1)
    cen = gpd.GeoDataFrame({'bi': np.arange(len(bg))}, geometry=bg.geometry.representative_point().values, crs=UTM)
    sj = gpd.sjoin(cen, pola[['pid', 'geometry']], predicate='within').drop_duplicates('bi').set_index('bi')['pid']
    bg['pid'] = pd.Series(np.arange(len(bg))).map(sj).values
    # bangunan di luar poligon -> terdekat
    miss = bg['pid'].isna().values
    if miss.any():
        nn = gpd.sjoin_nearest(cen[miss], pola[['pid', 'geometry']], max_distance=50).drop_duplicates('bi').set_index('bi')['pid']
        idx = np.where(miss)[0]
        bg.loc[bg.index[idx], 'pid'] = pd.Series(idx).map(nn).values
    bg = bg[bg['pid'].notna()].copy(); bg['pid'] = bg['pid'].astype(int)
    pk = pola.set_index('pid')
    bg['z'] = bg['pid'].map(pk['kode']); bg['blok'] = bg['pid'].map(pk['blok'])
    # kelas jalan bangunan = jalan terdekat
    cen2 = gpd.GeoDataFrame({'bi': np.arange(len(bg))}, geometry=bg.geometry.representative_point().values, crs=UTM)
    nr = gpd.sjoin_nearest(cen2, roads[['cls', 'rank', 'geometry']], max_distance=400, distance_col='dj')
    nr = nr.sort_values('rank', ascending=False).drop_duplicates('bi').set_index('bi')
    bg['j'] = pd.Series(np.arange(len(bg))).map(nr['cls']).fillna('LING').values
    bg['dj'] = pd.Series(np.arange(len(bg))).map(nr['dj']).fillna(999).round(0).values
    bg['lt'] = np.maximum(1, np.round(bg['h'] / FLOOR_H)).astype(int)
    bg['k'] = np.where(bg['LP2B_2'].astype(str).str.contains('K0'), 1, 0)
    bg['a'] = bg['a'].round(0)
    bg['id'] = np.arange(1, len(bg) + 1)
    bg['d'] = bg['WADMKD'].astype(str).str.replace('Desa ', '').str.replace('Kelurahan ', 'Kel. ')

    # ---------- agregat per poligon pola
    bg['lantai'] = bg['a'] * bg['lt']
    bg['hun'] = (bg['a'] >= 30).astype(int)
    ag = bg.groupby('pid').agg(nb=('id', 'size'), nh=('hun', 'sum'), tp=('a', 'sum'), ll=('lantai', 'sum'), hx=('h', 'max'))
    pola = pola.join(ag, on='pid')
    for c in ['nb', 'nh', 'tp', 'll']: pola[c] = pola[c].fillna(0)
    pola['hx'] = pola['hx'].fillna(0)
    pola['kdbe'] = (pola['tp'] / pola['luas'] * 100).round(1)
    pola['klbe'] = (pola['ll'] / pola['luas']).round(2)

    # ---------- tulis pola ruang (sederhanakan 0.4 m)
    pw = pola.copy()
    pw['geometry'] = pw.geometry.simplify(0.4, preserve_topology=True)
    pw['luas'] = pw['luas'].round(0)
    pw['tp'] = pw['tp'].round(0)
    pw['desa'] = pw['WADMKD'].astype(str).str.replace('Desa ', '').str.replace('Kelurahan ', 'Kel. ')
    pw['kec'] = pw['WADMKC'].astype(str).str.replace('Kecamatan ', '')
    pw['lp2b'] = pw['LP2B_2'].map(clean)
    pw['krb'] = pw['KRB_03'].map(clean)
    pw['kkop'] = pw['KKOP_1'].map(clean)
    pw['cagbud'] = pw['CAGBUD'].map(clean)
    pw['tpz'] = pw['TPZ_00'].map(clean)
    pw['sbl'] = pw['KODSBL'].map(clean)
    pw['id'] = pw['pid'] + 1
    props = ['id', 'kode', 'NAMOBJ', 'swp', 'blok', 'sbl', 'desa', 'kec', 'luas', 'jalan', 'nb', 'tp', 'kdbe', 'klbe', 'hx', 'lp2b', 'krb', 'kkop', 'cagbud', 'tpz']
    pw = pw.rename(columns={})
    sz = write_geojson(pw, os.path.join(od, 'pola_ruang.geojson'), props)
    print(wp, 'pola', len(pw), round(sz / 1e6, 2), 'MB')

    # batas blok (dissolve) & batas WP
    blk = pola.dissolve(by='blok', aggfunc={'swp': 'first', 'luas': 'sum'}).reset_index()
    blk['geometry'] = blk.geometry.buffer(0.5).buffer(-0.5).simplify(2)
    blk['luas_ha'] = (blk.geometry.area / 1e4).round(2)
    write_geojson(blk, os.path.join(od, 'blok.geojson'), ['blok', 'swp', 'luas_ha'])
    swpg = pola.dissolve(by='swp').reset_index()
    swpg['geometry'] = swpg.geometry.buffer(1).buffer(-1).simplify(3)
    swpg['luas_ha'] = (swpg.geometry.area / 1e4).round(2)
    write_geojson(swpg, os.path.join(od, 'swp.geojson'), ['swp', 'luas_ha'])
    wpb = gpd.GeoDataFrame({'wp': [cfg['nama']]}, geometry=[pola.geometry.buffer(1).union_all().buffer(-1).simplify(3)], crs=UTM)
    write_geojson(wpb, os.path.join(od, 'batas_wp.geojson'), ['wp'])

    # ---------- bangunan per blok
    bg['geometry'] = bg.geometry.simplify(0.15, preserve_topology=True)
    index = []
    for b, sub in bg.groupby('blok'):
        fn = 'b_' + b.replace('.', '_') + '.geojson'
        s = write_geojson(sub, os.path.join(od, 'bangunan', fn), ['id', 'h', 'lt', 'a', 'z', 'j', 'dj', 'k', 'pid', 'd'], prec=6)
        bb = sub.to_crs(4326).total_bounds
        index.append({'blok': b, 'file': fn, 'n': int(len(sub)), 'bbox': [round(x, 5) for x in bb], 'mb': round(s / 1e6, 2)})
    json.dump(index, open(os.path.join(od, 'bangunan', 'index.json'), 'w'), indent=0)
    print(wp, 'bangunan', len(bg), 'total MB', round(sum(i['mb'] for i in index), 1))

    # ---------- struktur ruang
    feats = []
    for key, label, files in STRUKTUR_FILES:
        for fb in files:
            p = os.path.join(d, fb + '.geojson')
            if not os.path.exists(p): continue
            g = gpd.read_file(p)
            if len(g) == 0: continue
            g = g[g.geometry.notna()].to_crs(UTM)
            g['geometry'] = g.geometry.simplify(0.5)
            g = g.to_crs(4326)
            g['geometry'] = set_precision(g.geometry.values, 1e-6)
            for _, r in g.iterrows():
                if r.geometry is None or r.geometry.is_empty: continue
                feats.append({'type': 'Feature', 'geometry': mapping(r.geometry), 'properties': {
                    'sys': key, 'nm': r['NAMOBJ'], 'st': int(r['STSJRN']) if pd.notna(r.get('STSJRN')) else None,
                    'rm': clean(r.get('REMARK')), 'sb': clean(r.get('SBDATA'))}})
    with open(os.path.join(od, 'struktur.geojson'), 'w') as f:
        json.dump({'type': 'FeatureCollection', 'features': feats}, f, separators=(',', ':'), ensure_ascii=False)
    print(wp, 'struktur', len(feats), round(os.path.getsize(os.path.join(od, 'struktur.geojson')) / 1e6, 2), 'MB')

    # ---------- statistik untuk analisis
    pola4326 = pola.to_crs(4326)
    b = pola4326.total_bounds
    stats = {
        'wp': wp, 'nama': cfg['nama'], 'kode_wp': cfg['kode'],
        'bbox': [round(x, 5) for x in b], 'center': [round((b[0] + b[2]) / 2, 5), round((b[1] + b[3]) / 2, 5)],
        'luas_ha': round(pola['luas'].sum() / 1e4, 2),
        'n_poligon': int(len(pola)), 'n_bangunan': int(len(bg)),
        'h_mean': round(float(bg['h'].mean()), 2), 'h_max': round(float(bg['h'].max()), 1),
        'tapak_ha': round(float(bg['a'].sum()) / 1e4, 2),
        'desa': sorted(bg['d'].dropna().unique().tolist()),
        'swp': sorted(pola['swp'].unique().tolist()), 'blok': sorted(pola['blok'].unique().tolist()),
    }
    # per subzona
    rows = []
    for k, s in pola.groupby('kode'):
        bb = bg[bg['z'] == k]
        rows.append({'kode': k, 'luas_ha': round(s['luas'].sum() / 1e4, 3), 'n_pol': int(len(s)),
                     'nb': int(len(bb)), 'tapak_m2': round(float(bb['a'].sum()), 0), 'lantai_m2': round(float((bb['a'] * bb['lt']).sum()), 0),
                     'h_mean': round(float(bb['h'].mean()), 2) if len(bb) else 0, 'h_max': round(float(bb['h'].max()), 1) if len(bb) else 0})
    stats['subzona'] = rows
    # per blok x subzona (untuk skenario)
    rows = []
    for (bk, k, jl), s in pola.groupby(['blok', 'kode', 'jalan']):
        rows.append({'blok': bk, 'kode': k, 'jalan': jl, 'luas_m2': round(s['luas'].sum(), 0), 'nb': int(s['nb'].sum()), 'nh': int(s['nh'].sum()),
                     'tapak_m2': round(s['tp'].sum(), 0), 'lantai_m2': round(s['ll'].sum(), 0)})
    stats['blok_subzona'] = rows
    # tinggi bangunan histogram
    hb = np.histogram(bg['h'], bins=[0, 4, 8, 12, 16, 20, 100])[0]
    stats['hist_tinggi'] = {'bins': ['<4 m', '4–8 m', '8–12 m', '12–16 m', '16–20 m', '>20 m'], 'n': hb.tolist()}
    hl = bg['lt'].clip(upper=5).value_counts().sort_index()
    stats['hist_lantai'] = {str(int(k)) + (' +' if k == 5 else ''): int(v) for k, v in hl.items()}
    # bangunan per kelas jalan dan subzona untuk kesesuaian tinggi (dihitung di klien dari pz)
    hz = bg.groupby(['z', 'j']).apply(lambda s: np.histogram(s['h'], bins=np.arange(0, 41, 1))[0].tolist()).reset_index()
    stats['h_by_zj'] = [{'z': r['z'], 'j': r['j'], 'hist': r[0]} for _, r in hz.iterrows()]
    stats['desa_count'] = bg['d'].value_counts().to_dict()
    json.dump(stats, open(os.path.join(od, 'stats.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    print(wp, 'selesai', round(time.time() - t0), 's')
    return pola

def process_rtrw(polas):
    p = os.path.join(SRC, 'RTRW', 'JSON', 'rtrwkabupatenwonogiri.geojson')
    r = gpd.read_file(p).to_crs(UTM)
    r['geometry'] = r.geometry.make_valid()
    r = r[r.geom_type.isin(['Polygon', 'MultiPolygon', 'GeometryCollection'])]
    r['geometry'] = r.geometry.simplify(8, preserve_topology=True)
    r['kec'] = r['WADMKC'].astype(str).str.replace('Kec. ', '')
    r['krb'] = r['KRB_03'].map(clean)
    r['kp2b'] = r['KP2B_2'].map(lambda v: 'Ya' if str(v) == '1' else '')
    r['luas'] = r['LUASHA'].round(2)
    r['jenis'] = r['JNSRPR'].map({1: 'Kawasan Lindung', 2: 'Kawasan Budi Daya'})
    os.makedirs(os.path.join(OUT, 'rtrw'), exist_ok=True)
    s = write_geojson(r, os.path.join(OUT, 'rtrw', 'pola_ruang_rtrw.geojson'), ['NAMOBJ', 'jenis', 'kec', 'krb', 'kp2b', 'luas', 'NOTHPR'], prec=5)
    print('rtrw', len(r), round(s / 1e6, 2), 'MB')
    # overlay RDTR x RTRW per WP
    rr = gpd.read_file(p, columns=['NAMOBJ']).to_crs(UTM)
    rr['geometry'] = rr.geometry.make_valid().buffer(0)
    out = {}
    for wp, pola in polas.items():
        bb = pola.total_bounds
        sub = rr.cx[bb[0]:bb[2], bb[1]:bb[3]]
        ov = gpd.overlay(pola[['kode', 'geometry']], sub[['NAMOBJ', 'geometry']], how='intersection', keep_geom_type=True)
        ov['ha'] = ov.geometry.area / 1e4
        t = ov.groupby(['kode', 'NAMOBJ'])['ha'].sum().round(3).reset_index()
        out[wp] = t.to_dict('records')
        print(wp, 'overlay rows', len(t))
    json.dump(out, open(os.path.join(OUT, 'rtrw', 'overlay_rdtr_rtrw.json'), 'w'), ensure_ascii=False)

if __name__ == '__main__':
    polas = {}
    only = sys.argv[3:] if len(sys.argv) > 3 else list(WPS) + ['rtrw']
    for wp, cfg in WPS.items():
        if wp in only: polas[wp] = process_wp(wp, cfg)
    if 'rtrw' in only:
        if not polas:
            for wp, cfg in WPS.items():
                g = gpd.read_file(os.path.join(SRC, cfg['dir'], 'JSON', 'Rencana_Pola_Ruang.geojson')).to_crs(UTM)
                g['geometry'] = g.geometry.make_valid(); g['kode'] = g['NAMOBJ'].map(lambda n: SUBZONA[n][0]); polas[wp] = g
        process_rtrw(polas)
