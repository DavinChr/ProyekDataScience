# Perangkat Lunak Optimasi Logistik MBG Kota Bandung

Dashboard berbasis web (Streamlit) untuk mengoptimasi distribusi makanan Program **Makan Bergizi Gratis (MBG)** di Kota Bandung, dari **SPPG** (Satuan Pelayanan Pemenuhan Gizi) ke sekolah sasaran.

## Modul

### 1. Optimasi Rute (CVRPTW)

Menyusun rute dan jadwal kendaraan logistik dari SPPG ke sekolah sasaran sesuai penugasan DKPP Kota Bandung. Yang diperhitungkan:

- **Waktu tempuh jalan riil:** jaringan jalan OpenStreetMap, rute terpendek Dijkstra.
- **Jam makan siswa (*time windows*):** dua sesi, yaitu **Jam Makan 1** (pagi) dan **Jam Makan 2** (siang).
- **Kualitas makanan matang:** maksimal 180 menit sejak selesai dimasak, termasuk waktu pendinginan.
- **Kapasitas kendaraan berbeda-beda:** Blind Van, Mobil Boks Niaga, Sepeda Motor Roda Tiga, dan Sepeda Motor Roda Dua.
- **Split-delivery dan multi-trip:** satu sekolah dapat diantar beberapa kali, dan satu kendaraan dapat melakukan beberapa trip.
- **Antrean muat:** hanya ada satu dok muat di SPPG, jadi kendaraan dimuat bergantian.

### 2. Optimasi Lokasi-Alokasi (CPMP)

Mencari klaster sekolah sasaran untuk sebuah SPPG berdasarkan kapasitas produksi (**2.500 / 3.000 porsi**) dan radius layanan (**6 km**). Hasilnya:

- dibandingkan dengan penugasan DKPP, dikelompokkan menjadi sekolah yang sama, sekolah baru, dan sekolah yang dilepas;
- divalidasi dengan simulasi rute kendaraan.

### Visualisasi peta

Peta memakai OpenStreetMap dan menampilkan:

- rute setiap kendaraan, lengkap dengan panah arah dan animasi aliran;
- filter per sesi dan per trip;
- **batas wilayah Kelurahan** yang berkaitan dengan elemen di peta (arahkan kursor ke wilayah untuk melihat nama Kelurahan dan Kecamatannya).

## Struktur folder

```
├── dashboard_ta.py                  # Kode utama aplikasi (seluruh modul)
├── Data_Logistik_MBG_Final.csv      # Dataset hasil prapemrosesan data DKPP (11 September 2026)
├── Data_Yayasan_SPPG.csv            # Pemetaan Nama SPPG -> Nama Yayasan pengelola
├── cache/
│   └── batas_kelurahan_kota_bandung.geojson   # Batas 151 Kelurahan Kota Bandung (OpenStreetMap)
├── requirements.txt                 # Daftar library Python
└── README.md
```

Struktur kode di dalam `dashboard_ta.py` dijelaskan pada komentar di bagian paling atas file (BAGIAN 0–11).

## Cara menjalankan

Prasyarat: **Python 3.11 atau lebih baru** (dikembangkan dengan Python 3.13).

1. Clone repository ini:
   ```bash
   git clone https://github.com/ProZeLL/Perangkat-Lunak-Optimasi-Logistik-MBG.git
   cd Perangkat-Lunak-Optimasi-Logistik-MBG
   ```
2. (Disarankan) buat virtual environment:
   ```bash
   python -m venv .venv
   ```
   Lalu aktifkan:
   - **Windows:** `.venv\Scripts\activate`
   - **macOS/Linux:** `source .venv/bin/activate`
3. Pasang library yang dibutuhkan:
   ```bash
   pip install -r requirements.txt
   ```
4. Jalankan aplikasi:
   ```bash
   streamlit run dashboard_ta.py
   ```
   Aplikasi terbuka di browser pada alamat `http://localhost:8501`.

## Cara memakai

1. Pada **Menu Utama**, pilih modul **Optimasi Rute** atau **Optimasi Lokasi-Alokasi**.
2. Di sidebar, atur:
   - **SPPG**;
   - **kapasitas produksi** (khusus modul CPMP);
   - **jumlah, jenis, dan kapasitas kendaraan**;
   - (opsional) **Parameter Operasional**.
3. Klik **Jalankan Optimasi**.
4. Lihat hasilnya:
   - peta rute;
   - tabel **Daftar Sekolah Sasaran**, **Log Perjalanan Kendaraan**, dan **Matriks Waktu Tempuh**;
   - khusus modul CPMP, **analisis perbandingan DKPP vs CPMP**.

## Catatan penting

- **Butuh koneksi internet** untuk menampilkan peta (OpenStreetMap) dan mengunduh jaringan jalan.
- **Waktu unduh jaringan jalan:** setiap area SPPG yang baru pertama kali dihitung diunduh dari server Overpass, dengan waktu maksimal sekitar ±3 menit. Hasilnya disimpan di `cache/jaringan_jalan_per_area/`, sehingga pemanggilan berikutnya hanya butuh beberapa detik.
- **Cadangan bila Overpass penuh:** perhitungan sementara memakai jarak garis lurus × 1,3, dan muncul peringatan di halaman. Klik **Jalankan Optimasi** lagi beberapa saat kemudian.
- **Folder `cache/` tidak di-commit** (kecuali batas Kelurahan), karena ukurannya bisa ratusan MB dan akan dibuat ulang otomatis.

## Parameter default

Nilai default berasal dari hasil survei lapangan dan dapat diubah di sidebar **Parameter Operasional**:

| Parameter | Nilai default |
|---|---|
| Waktu mulai pemuatan Sesi 1 / Sesi 2 | 07:30 / 11:00 |
| Kecepatan rata-rata kendaraan | 20 km/jam |
| Waktu loading / unloading | 0,67 detik per porsi |
| Waktu parkir & manuver | 3 menit per sekolah |
| Waktu pendinginan makanan | 20 menit |
| Batas waktu kritis kualitas makanan | 180 menit |
| Maksimal titik singgah | 4 sekolah per trip |
| Porsi sesi siang (Jam Makan 2) | 50% dari jumlah siswa |
| Jam makan default (bila data kosong) | 09:30 |

## Sumber data

- **Data penugasan SPPG → sekolah sasaran:** DKPP Kota Bandung (versi 11 September 2026), setelah melalui prapemrosesan (pembersihan nama, pencocokan, dan verifikasi koordinat).
- **Peta dasar, jaringan jalan, dan batas wilayah Kelurahan:** © kontributor [OpenStreetMap](https://www.openstreetmap.org/copyright), dengan lisensi ODbL.
