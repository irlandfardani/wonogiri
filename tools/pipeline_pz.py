"""Bangun pz.json & itbx.json per WP dari dokumen RDTR (xlsx, pptx FGD 2, Lampiran V.C)."""
import sys, os, json, re
import openpyxl, pdfplumber
from pptx import Presentation
sys.path.insert(0, os.path.dirname(__file__))
from subzona import SUBZONA

DOK = sys.argv[1]; OUT = sys.argv[2]
PPTX = os.path.join(DOK, 'Umum', 'BAHAN TAYANG FGD 2 RDTR WONOGIRI 10 DESEMBER 2026.pptx')
prs = Presentation(PPTX)

def slide_tables(n):
    s = prs.slides[n - 1]
    return [[[c.text.replace('\n', ' ').strip() for c in r.cells] for r in sh.table.rows] for sh in s.shapes if sh.has_table]

def slide_texts(n):
    s = prs.slides[n - 1]
    return [sh.text_frame.text for sh in s.shapes if sh.has_text_frame]

def num(v):
    v = (v or '').strip().replace('%', '').replace(',', '.')
    if v in ('', '-'): return None
    try: return float(v)
    except ValueError: return None

def bullets(t):
    return [x.strip(' ;') for x in t.split('\n') if x.strip()]

meta = {k: {'kode': v[0], 'nama': v[1], 'zona': v[2], 'jenis': v[3], 'rgb': v[4]} for k, v in SUBZONA.items()}
meta_by_kode = {v['kode']: v for v in meta.values()}

# ------------------------------------------------------------------ JATISRONO
def jatisrono():
    t37 = slide_tables(37)[0]; t38 = slide_tables(38)[0]
    codes = t37[3][2:]
    cls = {'Jalan Kolektor': 'KOL', 'Jalan Lokal': 'LOK', 'Jalan Lingkungan': 'LING'}
    keymap37 = {'KDB': 'kdb', 'KLB': 'klb', 'KDH': 'kdh', 'KTB': 'ktb', 'Luas Kaveling': 'kav'}
    keymap38 = {'TB': 'tb', 'GSB': 'gsb', 'JAB': 'jab', 'JBS': 'jbs'}
    I = {c: {'KOL': {}, 'LOK': {}, 'LING': {}} for c in codes}
    def fill(tab, keymap):
        cur = None
        for r in tab[4:]:
            lab = r[0]
            for k, v in keymap.items():
                if lab.startswith(k): cur = v
            if cur is None: continue
            jl = cls.get(r[1])
            vals = r[2:]
            for c, v in zip(codes, vals):
                if jl: I[c][jl][cur] = num(v)
                else:
                    for j in I[c]: I[c][j][cur] = num(v)
    fill(t37, keymap37); fill(t38, keymap38)
    # kode IPAL di dokumen Jatisrono = PL-3
    # sarpras minimal (Lampiran V.C)
    sar = {}
    with pdfplumber.open(os.path.join(DOK, 'Jatisrono', 'LAMPIRAN V.C - Ketentuan Prasarana dan Sarana Minimal_R5.pdf')) as p:
        rows = []
        for pg in p.pages:
            for tb in pg.extract_tables():
                for r in tb: rows.append([(c or '').strip() for c in r])
    cur = None
    for r in rows:
        name = (r[0] or r[1] or '').replace('\n', ' ')
        cells = [c for c in r[2:] if c]
        m = re.search(r'\(([A-Z]{1,3}(?:-\s?\d)?)\)', name.replace('RTH- ', 'RTH-'))
        if m and m.group(1).replace(' ', '') in meta_by_kode:
            cur = m.group(1).replace(' ', '')
            vals = [c for c in r[3:] if c is not None]
            # kolom: pejalan, rth, lingkungan, pendukung pada indeks 3,6,9,12 (format tabel)
            sar[cur] = [(r[ix] if len(r) > ix else '').replace('\n', ' ') for ix in (2, 5, 8, 11)]
        elif cur and not m and any(cells) and 'KETENTUAN' not in ' '.join(cells) and 'Jaringan Pejalan' not in ' '.join(cells):
            for i, ix in enumerate([2, 5, 8, 11]):
                if len(r) > ix and r[ix]: sar[cur][i] = (sar[cur][i] + ' ' + r[ix].replace('\n', ' ')).strip()
        elif name.startswith('Zona') and '(' not in name:
            pass
    # KPI baris tanpa nama di halaman 1 → baris "Zona Kawasan Peruntukan Industri (KPI)" diikuti baris kosong
    sarpras = {}
    for k, v in sar.items():
        sarpras[k] = {'Jaringan Pejalan Kaki': v[0], 'Ruang Terbuka Hijau': v[1], 'Prasarana Lingkungan': v[2], 'Prasarana Pendukung': v[3]}
    tx46 = slide_texts(46); tx47 = slide_texts(47)
    lp2b = [t for t in tx46 if t.startswith('Dilarang')][0]
    krb1 = [t for t in tx46 if t.startswith('diperbolehkan')][0]
    teb = [t for t in tx47 if t.startswith('diperbolehkan terbatas')][0]
    krb2 = [t for t in tx47 if t.startswith('Penyediaan')][0]
    ketsus = {
        'LP2B': {'judul': 'Lahan Pertanian Pangan Berkelanjutan (LP2B)', 'isi': bullets(lp2b)},
        'KRB': {'judul': 'Kawasan Rawan Bencana', 'isi': bullets(krb1) + [x for x in bullets(krb2) if x not in bullets(krb1)]},
        'TEB': {'judul': 'Tempat Evakuasi Bencana', 'isi': bullets(teb)},
    }
    catatan = ['GSB diukur dari as jalan dan paling sedikit sebesar ½ lebar Ruang Milik Jalan ditambah 1 meter.',
               'Bangunan deret atau kopel pada sub-zona R-3, K-2, dan K-3 dapat menerapkan JBS 0 m pada sisi yang berimpit, dengan dinding pembatas tahan api.',
               'Ketentuan TB, GSB, JAB, JBS memperhatikan keamanan, kesehatan, kenyamanan dan keserasian dengan lingkungan.']
    return {'mode': 'jalan', 'kelas_jalan': ['KOL', 'LOK', 'LING'], 'intensitas': I, 'sarpras': sarpras, 'ketsus': ketsus,
            'catatan_tb': catatan,
            'gsb_tabel': [['Kolektor', '17 m', '9,5 m'], ['Lokal', '11,5 m', '6,75 m'], ['Lingkungan', '4 m', '3 m']],
            'sumber': 'Lampiran V.A & V.B Rancangan Perbup RDTR WP Perkotaan Jatisrono 2027–2047 (R5); Lampiran V.C; Bahan Tayang FGD 2 (10 Des 2026)',
            'tujuan': 'Mewujudkan Wilayah Perencanaan Perkotaan Jatisrono sebagai Pusat Pelayanan Kawasan berbasis Agribisnis, dan Perdagangan-Jasa yang berdaya saing dan berkelanjutan',
            'pusat': ['Pusat Pelayanan Kota/Kawasan Perkotaan: Desa Gunungsari – pusat perdagangan jasa dan pelayanan skala kawasan',
                      'Sub Pusat Pelayanan: Slogohimo, Sidoharjo, dan Jatiroto – pusat pemerintahan, perdagangan jasa dan pelayanan skala kecamatan',
                      'Pusat Lingkungan Kelurahan/Desa – pusat pelayanan permukiman dan pertanian']}

# ------------------------------------------------------------------ BATURETNO
def baturetno():
    t17 = slide_tables(17)[0]; t18 = slide_tables(18)[0]
    I = {}
    for r in t17[1:]:
        if not r[0].isdigit(): continue
        k = r[3].strip()
        I[k] = {'kdb': num(r[4]), 'klb': num(r[5]), 'kdh': num(r[6]), 'ktb': None, 'kav': None}
    gsb_rule = None
    for r in t18[1:]:
        if not r[0].isdigit(): continue
        k = r[3].strip()
        if r[5] and len(r[5]) > 20: gsb_rule = r[5]
        I.setdefault(k, {})
        I[k].update({'tb': num(r[4]), 'jab': num(r[6]), 'jbs': num(r[7]), 'jbb': num(r[8])})
    tx20 = [t for t in slide_texts(20) if t.startswith('Dilarang')][0]
    tx21 = [t for t in slide_texts(21) if t.startswith('Ketentuan khusus')][0]
    tx22 = [t for t in slide_texts(22) if t.startswith('Untuk kawasan')][0]
    tx23 = [t for t in slide_texts(23) if t.startswith('ketentuan khusus')][0]
    def sect(t):
        out = [];
        for x in t.split('\n'):
            x = x.strip()
            if x: out.append(x)
        return out
    ketsus = {
        'LP2B': {'judul': 'Lahan Pertanian Pangan Berkelanjutan (LP2B)', 'isi': sect(tx20)},
        'KRB': {'judul': 'Kawasan Rawan Bencana (Banjir, Banjir Bandang, Tanah Longsor)', 'isi': sect(tx21)},
        'SMP': {'judul': 'Sempadan Sungai', 'isi': sect(tx22)},
        'TEB': {'judul': 'Tempat Evakuasi Bencana', 'isi': sect(tx23)},
    }
    gsb = {'ART': 7, 'KOL': 5, 'LOK': 3, 'LING': 2}
    return {'mode': 'tunggal', 'kelas_jalan': ['ART', 'KOL', 'LOK', 'LING'], 'intensitas': I, 'gsb_kelas': gsb,
            'gsb_aturan': 'GSB mengacu Permen ATR/BPN No. 11 Tahun 2021: jika Rumija > 8 m, GSB = (0,5 × Rumija) + 1; jika Rumija ≤ 8 m, GSB = 0,5 × Rumija. Nilai minimum per kelas jalan (Permen PUPR No. 5 Tahun 2023, sistem jaringan jalan primer): Arteri 7 m, Kolektor 5 m, Lokal 3 m, Lingkungan 2 m.',
            'sarpras': {}, 'ketsus': ketsus,
            'sumber': 'Bahan Tayang FGD 2 RDTR WP Perkotaan Baturetno (10 Des 2026) – Ketentuan Intensitas & Tata Bangunan; Matriks ITBX WP Perkotaan Baturetno',
            'tujuan': 'Mewujudkan ruang WP Perkotaan Baturetno sebagai kawasan perkotaan inklusif dengan optimalisasi ekonomi yang berdaya saing, terintegrasi, berkualitas, dan berkelanjutan',
            'tema_swp': {'A': 'Pusat Perdagangan dan Pelayanan Perkotaan – perdagangan dan jasa, fasilitas umum/sosial kota, hunian tinggi-sedang, simpul transportasi lokal',
                         'B': 'Wilayah transisi / sabuk hijau (green belt) – perdagangan jasa & fasilitas lingkungan, hunian sedang-rendah',
                         'C': 'Kawasan penyangga (buffer zone) – pertanian tanaman pangan, hortikultura, hunian kepadatan rendah'},
            'pusat': ['Pusat Pelayanan Kota/Kawasan Perkotaan: Desa Baturetno',
                      'Sub Pusat Pelayanan: Desa Talunombo dan Kelurahan Giritontro',
                      'Pusat Lingkungan Kelurahan/Desa: 16 desa/kelurahan']}

# ------------------------------------------------------------------ ITBX
def itbx_jatisrono():
    wb = openpyxl.load_workbook(os.path.join(DOK, 'Jatisrono', 'Matriks ITBX KBLI 2025 - RDTR WP PERKOTAAN JATISRONO_R5.xlsx'), data_only=True)
    ws = wb['ITBX JATISRONO KBLI 2025']
    rows = list(ws.iter_rows(values_only=True))
    zones = [str(c).strip() for c in rows[5][3:25]]
    leg = {}
    for r in wb['KETENTUAN KEGIATAN'].iter_rows(values_only=True):
        if r[1] and r[2]: leg[str(r[1]).strip()] = str(r[2]).strip()
    return parse_itbx(rows[6:], zones, leg, lambda r: (r[0], r[1], r[2], r[3:25]), lambda r: r[0] if isinstance(r[0], str) and r[1] is None else None)

def itbx_baturetno():
    wb = openpyxl.load_workbook(os.path.join(DOK, 'Baturetno', 'Ketentuan Kegiatan dan Penggunaan Lahan (ITBX) WP Perkotaan Baturetno.xlsx'), data_only=True)
    ws = wb.worksheets[0]
    rows = list(ws.iter_rows(values_only=True))
    zones = [str(c).strip() for c in rows[6][4:30]]
    leg = {}; started = False
    for r in rows:
        if r[1] == 'KETENTUAN KEGIATAN': started = True; continue
        if started and r[1] and r[2]: leg[str(r[1]).strip()] = str(r[2]).strip()
    def get(r):
        if r[1] is not None and str(r[1]).strip().isdigit():
            return (int(r[1]), str(r[3]).zfill(5) if r[3] else '', r[2], r[4:30])
        return None
    def cat(r):
        if r[1] is None and r[2] and not r[3] and isinstance(r[2], str) and r[2].isupper(): return r[2]
        return None
    out = parse_itbx(rows[7:], zones, leg, lambda r: get(r) or (None,), cat)
    return out

def parse_itbx(rows, zones, leg, getter, catget):
    cats = []; data = []; dic = []; dmap = {}
    for r in rows:
        if r is None or all(c is None for c in r): continue
        c = catget(r)
        if c:
            cats.append(c.strip().title() if c.isupper() else c.strip()); continue
        g = getter(r)
        if g[0] is None or not isinstance(g[0], (int, float)) and not str(g[0]).isdigit(): continue
        no, kbli, nama, st = g
        codes = []
        for s in st:
            s = (str(s).strip().replace(' ', '') if s else '-')
            if s not in dmap: dmap[s] = len(dic); dic.append(s)
            codes.append(dmap[s])
        data.append([int(no), str(kbli).zfill(5), str(nama).strip(), max(0, len(cats) - 1), codes])
    zones = [z.replace(' ', '') for z in zones]
    return {'zones': zones, 'legend': leg, 'kategori': cats, 'status': dic, 'rows': data}

os.makedirs(OUT, exist_ok=True)
json.dump({'subzona': meta_by_kode}, open(os.path.join(OUT, 'subzona.json'), 'w'), ensure_ascii=False)
for wp, fpz, fit in [('jatisrono', jatisrono, itbx_jatisrono), ('baturetno', baturetno, itbx_baturetno)]:
    pz = fpz(); it = fit()
    json.dump(pz, open(os.path.join(OUT, wp, 'pz.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    json.dump(it, open(os.path.join(OUT, wp, 'itbx.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    print(wp, 'pz kode:', sorted(pz['intensitas']), 'sarpras:', sorted(pz['sarpras']))
    print(wp, 'itbx zones', it['zones'], 'rows', len(it['rows']), 'kat', len(it['kategori']), 'status', len(it['status']), 'legend', list(it['legend']))
