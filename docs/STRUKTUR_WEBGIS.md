# Struktur WebGIS RDTR Kabupaten Wonogiri

WP Perkotaan Jatisrono (WP VI) dan WP Perkotaan Baturetno (WP V), dalam satu platform dengan tab WP.

Dokumen ini menjelaskan struktur **data**, **proses**, dan **tampilan** WebGIS.

```mermaid
flowchart LR
  subgraph DATA["1 · DATA SUMBER"]
    A1[Pola Ruang WP<br/>GeoJSON Permen 14/2021]
    A2[Struktur Ruang<br/>pusat & 9 sistem jaringan]
    A3[Bangunan + tinggi 2.5D<br/>Open Buildings]
    A4[RTRW Kab. Wonogiri<br/>Perda 2/2020]
    A5[ITBX xlsx · Intensitas · Tata Bangunan<br/>Sarpras · Ketentuan Khusus]
  end
  subgraph PROSES["2 · PROSES (tools/*.py)"]
    P1[Validasi & kode sub-zona]
    P2[Gabung bangunan terpotong zona<br/>+ penetapan sub-zona]
    P3[Kelas jalan terdekat]
    P4[KDB/KLB eksisting per poligon]
    P5[Simplifikasi & pemecahan per blok]
    P6[Overlay RDTR × RTRW]
    P7[pz.json & itbx.json]
  end
  subgraph WEB["3 · TAMPILAN (GitHub Pages)"]
    W1[Beranda]
    W2[Peta 2D · MapLibre]
    W3[Peta 3D · Cesium]
    W4[Peraturan Zonasi]
    W5[Analisis & Skenario]
  end
  A1-->P1-->P4
  A3-->P2-->P3-->P4-->P5
  A2-->P5
  A4-->P6
  A5-->P7
  P5-->W2 & W3
  P6-->W5
  P7-->W2 & W3 & W4 & W5
  P4-->W5
```

## 1. Data

| Data | Sumber (folder `CLAUDE/`) | Keluaran web (`data/<wp>/`) | Isi utama |
|---|---|---|---|
| Rencana pola ruang | `GIS/<WP>/JSON/Rencana_Pola_Ruang.geojson` | `pola_ruang.geojson` | `kode` (R-3, K-2 …), `NAMOBJ`, `swp`, `blok`, `desa`, `luas` (m²), `jalan` (kelas jalan acuan), `nb` (jumlah bangunan), `tp` (tapak m²), `kdbe`/`klbe` (KDB/KLB eksisting), `lp2b`, `krb`, `kkop`, `cagbud`, `tpz` |
| Batas SWP, blok, WP | turunan pola ruang | `swp.geojson`, `blok.geojson`, `batas_wp.geojson` | batas hasil *dissolve* |
| Rencana struktur ruang | `Rencana_Pengembangan_Pusat_Pelayanan`, `Rencana_Jaringan_*`, `Rencana_Infrastruktur_*` | `struktur.geojson` | `sys` (pusat, transportasi, energi, telekomunikasi, sda, airminum, drainase, limbah, sampah, lainnya), `nm` (NAMOBJ), `st` (STSJRN), `rm`, `sb` |
| Persil bangunan | `ketinggianbangunandanpola_<wp>.json` | `bangunan/b_<BLOK>.geojson` + `bangunan/index.json` | `id`, `h` (tinggi m), `lt` (est. lantai, 4 m/lantai), `a` (tapak m²), `z` (sub-zona), `j` (kelas jalan terdekat), `dj` (jarak ke jalan), `k` (LP2B), `pid` (poligon zona), `d` (desa) |
| RTRW Kabupaten | `GIS/RTRW/JSON/rtrwkabupatenwonogiri.geojson` (216 MB) | `data/rtrw/pola_ruang_rtrw.geojson` (≈6 MB) | `NAMOBJ`, `jenis`, `kec`, `krb`, `kp2b` |
| Overlay RDTR × RTRW | hasil proses | `data/rtrw/overlay_rdtr_rtrw.json` | luas (ha) per pasangan sub-zona × kawasan RTRW |
| Peraturan zonasi | Lampiran V.A/V.B/V.C (Jatisrono), Bahan Tayang FGD 2 (Baturetno), matriks ITBX xlsx | `pz.json` | intensitas (KDB, KLB, KDH, KTB, kaveling min), tata bangunan (TB, GSB, JAB, JBS, JBB), sarpras minimal, ketentuan khusus |
| Matriks ITBX | `Matriks ITBX KBLI 2025 … JATISRONO_R5.xlsx`, `Ketentuan Kegiatan … (ITBX) WP Perkotaan Baturetno.xlsx` | `itbx.json` | `zones`, `legend` (I, T1–T5, B1–B6, X), `kategori`, `status` (kamus), `rows` [no, KBLI, kegiatan, kategori, status per sub-zona] |
| Statistik | hasil proses | `stats.json` | luas per sub-zona, bangunan, histogram tinggi, agregat blok × sub-zona × kelas jalan (untuk skenario) |
| Daftar sub-zona & warna | Permen ATR/BPN 14/2021 Tabel VII.17 | `data/subzona.json` | kode, nama, zona, lindung/budi daya, RGB |

### Catatan perbedaan ketentuan antar-WP

- **Jatisrono**: intensitas dan tata bangunan **dibedakan menurut kelas jalan** (Kolektor/Lokal/Lingkungan). Sistem memakai jalan tertinggi yang bersinggungan dengan poligon (untuk poligon) atau jalan terdekat (untuk bangunan). Jalan arteri diperlakukan sebagai kolektor (tidak ada kolom arteri pada lampiran).
- **Baturetno**: intensitas **tunggal per sub-zona** (bahan FGD 2). GSB per kelas jalan: arteri 7 m, kolektor 5 m, lokal 3 m, lingkungan 2 m (aturan ½ Rumija + 1 m bila Rumija > 8 m).
- Kode IPAL di Jatisrono mengikuti dokumen WP: **PL-3** (di Permen 14/2021 IPAL = PL-4).
- Matriks ITBX Baturetno belum memuat sub-zona HK (Pertahanan dan Keamanan).

## 2. Proses

Skrip ada di `tools/` (Python 3 + GeoPandas). Urutan:

1. `pipeline_geo.py <folder GIS> <folder data> [jatisrono] [baturetno] [rtrw]`
   - Proyeksi kerja UTM 49S (EPSG:32749) untuk luas dan jarak.
   - Pola ruang: `make_valid`, penetapan `kode` sub-zona dari `NAMOBJ`, luas, kode SWP/blok (poligon tanpa blok diisi dari tetangga terdekat), **kelas jalan acuan** (buffer 12 m terhadap jaringan jalan, kelas tertinggi).
   - Bangunan: data asal terpotong oleh batas zona (76.449 → **46.881** bangunan Jatisrono; 64.964 → **40.342** Baturetno) sehingga **digabung kembali berdasarkan `id` Open Buildings**; serpihan < 4 m² dibuang; sub-zona ditetapkan dari titik representatif; kelas jalan terdekat; estimasi lantai = tinggi ÷ 4 m.
   - Agregat per poligon: jumlah bangunan, tapak, luas lantai, KDB/KLB eksisting.
   - Simplifikasi: pola 0,4 m; bangunan 0,15 m; koordinat 6 desimal (±0,1 m).
   - Bangunan dipecah **per blok** agar dimuat bertahap (lazy loading) sesuai area pandang.
   - RTRW: simplifikasi topologis (mapshaper 2,5%) + overlay dengan RDTR.
2. `pipeline_pz.py <folder Dokumen> <folder data>` – membaca tabel pptx FGD 2, lampiran PDF, dan xlsx ITBX menjadi `pz.json` dan `itbx.json`.

## 3. Tampilan

| Halaman | Fungsi | Pustaka |
|---|---|---|
| `index.html` Beranda | ringkasan dua WP, komposisi pola ruang, pusat pelayanan, tautan cepat | – |
| `peta2d.html` Peta 2D | pola ruang (warna Permen), tema KDB eksisting & kelas jalan, batas SWP/blok, 10 sistem struktur ruang dengan simbol Permen, bangunan (netral/sub-zona/tinggi/kesesuaian TB, 2.5D), overlay RTRW, pencarian, klik → panel informasi, simulasi + gambar kaveling, simpan gambar | MapLibre GL JS 4.7 |
| `peta3d.html` Peta 3D | tapak pola ruang, bangunan extrusion berwarna sub-zona, mode warna, **skenario terbangun maksimum (TB)**, struktur ruang (garis & ikon), klik → informasi, **massa simulasi 3D** (hijau/merah + amplop TB) | CesiumJS 1.123 (tanpa token Ion) |
| `zonasi.html` Peraturan Zonasi | matriks ITBX (cari, filter kategori & status), ringkasan I/T/B/X per sub-zona, intensitas, tata bangunan, sarpras minimal, ketentuan khusus, kode T/B | Chart.js 4.4 |
| `analisis.html` Analisis & Skenario | komposisi pola ruang, IHBI/RTH, kesesuaian bangunan (TB, zona berpembatasan, KDB per poligon), overlay RDTR×RTRW, **skenario** Eksisting/Moderat/Optimal/Kustom → daya tampung, air, limbah, sampah, listrik, sarana SNI, peta per blok | Chart.js, MapLibre |

### Panel informasi (klik pola ruang / bangunan)

Tab: **Bangunan** (bila klik bangunan) · **Zonasi** · **Intensitas** · **Tata Bangunan** · **Kegiatan (ITBX)** · **Simulasi** · **Sarpras** · **Ketentuan Khusus**.

### Simulasi intensitas

Masukan: luas kaveling (atau gambar di peta), kelas jalan, luas tapak, jumlah lantai, tinggi per lantai, luas hijau, kegiatan KBLI (opsional).
Pemeriksaan: KDB, KLB, KDH, tinggi maksimum, kaveling minimum, tapak + hijau ≤ 100%, status ITBX.
Penyesuaian otomatis: **T2 Jatisrono** (KDB −10% dari aturan dasar) dan **ketentuan khusus rawan banjir Baturetno** (KDH +10%).

### Responsif

- ≥ 900 px: panel kiri (layer) & kanan (informasi) mengambang.
- < 900 px: menu hamburger, tab WP di bawah header, panel menjadi *bottom sheet*, bangunan 3D dibatasi jumlah bloknya.
