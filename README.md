# WebGIS RDTR Kabupaten Wonogiri

WebGIS 2D/3D Rencana Detail Tata Ruang **WP Perkotaan Jatisrono** dan **WP Perkotaan Baturetno**, Kabupaten Wonogiri.
GDRC – Geospatial & Disaster Research Center · Universitas Islam Bandung · Pemerintah Kabupaten Wonogiri.

**Fitur:** peta pola & struktur ruang (simbologi Permen ATR/BPN 14/2021), overlay RTRW, persil bangunan 3D (Cesium), informasi peraturan zonasi (ITBX, intensitas, tata bangunan, sarpras, ketentuan khusus), simulasi KDB–KLB–KDH–TB, serta analisis dan skenario perencanaan. Tampilan responsif untuk PC, tablet, dan ponsel.

Struktur data, proses, dan tampilan dijelaskan di [`docs/STRUKTUR_WEBGIS.md`](docs/STRUKTUR_WEBGIS.md).

## Menjalankan secara lokal

Situs ini statis (HTML + JS + GeoJSON). Jalankan server lokal dari folder ini:

```bash
python -m http.server 8000
# buka http://localhost:8000
```

(Membuka `index.html` langsung dengan klik ganda tidak akan memuat data karena pembatasan `fetch` pada `file://`.)

## Publikasi ke GitHub Pages

1. Buat repositori baru di GitHub, mis. `webgis-rdtr-wonogiri`.
2. Unggah seluruh isi folder ini (termasuk `.nojekyll`):
   ```bash
   git init
   git add .
   git commit -m "WebGIS RDTR Wonogiri"
   git branch -M main
   git remote add origin https://github.com/<akun>/webgis-rdtr-wonogiri.git
   git push -u origin main
   ```
3. Di GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)`** → Save.
4. Situs tersedia di `https://<akun>.github.io/webgis-rdtr-wonogiri/` dalam 1–2 menit.

Ukuran total ±50 MB; tidak ada berkas > 100 MB, sehingga aman untuk GitHub tanpa Git LFS.

## Pustaka (CDN jsDelivr, tanpa kunci API)

| Pustaka | Versi | Dipakai di |
|---|---|---|
| MapLibre GL JS | 4.7.1 | Peta 2D, peta mini analisis |
| CesiumJS | 1.123.0 | Peta 3D (tanpa token Cesium ion; terrain elipsoid) |
| Chart.js | 4.4.4 | Grafik zonasi & analisis |
| Font Plus Jakarta Sans | Google Fonts | Tipografi |

Peta dasar: CARTO Positron, Esri World Imagery, OpenStreetMap (atribusi tercantum di peta). Label peta memakai font glyph Protomaps.

## Struktur folder

```
index.html  peta2d.html  peta3d.html  zonasi.html  analisis.html
assets/css/style.css
assets/js/common.js      # status WP, header, pemuat data, PZ, simulasi, simbologi
assets/js/map2d.js  map3d.js  zonasi.js  analisis.js  home.js
assets/img/              # logo GDRC, Unisba, Wonogiri
data/subzona.json
data/<jatisrono|baturetno>/pola_ruang.geojson, struktur.geojson, blok.geojson, swp.geojson,
                           batas_wp.geojson, pz.json, itbx.json, stats.json, bangunan/*.geojson
data/rtrw/pola_ruang_rtrw.geojson, overlay_rdtr_rtrw.json
tools/                   # skrip Python pengolah data (GeoPandas)
docs/STRUKTUR_WEBGIS.md
```

## Memperbarui data

Bila GeoJSON atau dokumen PZ diperbarui:

```bash
pip install geopandas pyogrio openpyxl pdfplumber python-pptx
python tools/pipeline_geo.py "<folder CLAUDE>/GIS" data jatisrono baturetno rtrw
npx mapshaper data/rtrw/pola_ruang_rtrw.geojson -simplify 2.5% keep-shapes -filter-slivers min-area=5000m2 -clean -o precision=0.00001 force data/rtrw/pola_ruang_rtrw.geojson
python tools/pipeline_pz.py "<folder CLAUDE>/Dokumen" data
```

## Catatan

- Materi bersumber dari rancangan RDTR (bahan FGD 2, 10 Desember 2026) dan **bukan produk hukum**; hasil simulasi dan analisis bersifat indikatif.
- Tinggi bangunan berasal dari data 2.5D (Google Open Buildings) pada data yang disiapkan; jumlah lantai diestimasi 4 m/lantai.
- Interpretasi kode `STSJRN` (1 = rencana baru, 2 = pengembangan eksisting, 3 = eksisting) mengikuti urutan definisi Permen ATR/BPN 14/2021 dan perlu dikonfirmasi dengan basis data.
