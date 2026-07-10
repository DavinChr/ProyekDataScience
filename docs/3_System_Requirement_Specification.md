# 3. System Requirement Specification (SRS)

Dokumen ini menjabarkan fungsionalitas (kebutuhan fungsional) tingkat tinggi dari sistem MBG Bandung Dashboard berdasarkan implementasi *endpoint* (rute) dan modul di *backend*.

## 3.1 Manajemen Pengguna dan Akses (Autentikasi)
Sistem memiliki modul otentikasi yang mengatur siapa saja yang berhak masuk ke *dashboard*.
1. **Login System:** Pengguna dapat melakukan login menggunakan kombinasi *Username* dan *Password*.
2. **Sesi Keamanan:** Sistem menerbitkan *JSON Web Token (JWT)* yang bertindak sebagai paspor akses berbatas waktu (*Session Management*).
3. **Reset Sandi:** Administrator (atau script internal) memiliki fungsionalitas untuk mereset kata sandi pengguna secara *bulk* atau individual ke bentuk semula dengan aman (algoritma hashing).

## 3.2 Modul Master Data Operasional (SPPG)
Sentra Pengolahan Pangan Gizi (SPPG) adalah komponen inti logistik.
1. **CRUD SPPG:** Pengguna dengan otorisasi dapat Menambah (Create), Membaca (Read), Mengubah (Update), dan Menghapus (Delete) profil SPPG.
2. **Penjadwalan SPPG:** Menyimpan data waktu operasional (`waktu_masak`, waktu distribusi) setiap dapur.
3. **Manajemen Kelengkapan SPPG:** SPPG dapat ditautkan ke Sertifikat higienitas (*Many-to-Many*) dan kebutuhan Bahan Baku rata-rata.
4. **Audit Perubahan:** Setiap kali *field* penting pada SPPG diubah, sistem secara implisit mencatat nilai sebelum (*valSebelum*) dan sesudah (*valSesudah*) ke dalam tabel logging (`log_sppg`).

## 3.3 Modul Manajemen Titik Penerima (Sasaran)
Titik Sasaran adalah representasi sekolah atau lokasi penerima manfaat.
1. **CRUD Sasaran:** Sistem melayani penambahan dan perubahan data titik penerima.
2. **Mapping ke SPPG:** Menautkan Sasaran (kebutuhan agregat porsi) kepada satu SPPG yang bertanggung jawab mendistribusikannya.
3. **Audit Perubahan:** Serupa dengan SPPG, manipulasi data Sasaran memicu rekam jejak otomatis ke `log_sasaran` guna mencegah kecurangan data logistik.

## 3.4 Fungsionalitas Spasial dan Wilayah (Location)
1. **Geocoding & Administratif:** Sistem menyimpan rujukan spasial administrasi wilayah (Kecamatan dan Kelurahan). Saat pembuatan SPPG/Sasaran, *user* diwajibkan menyematkan referensi kelurahan.
2. **Representasi Koordinat:** Koordinat Latitude dan Longitude (*floating point* akurasi tinggi) wajib disertakan untuk keperluan lokalisasi di peta interaktif.

## 3.5 Fungsionalitas Pelaporan dan Impor/Ekspor
Untuk keperluan kemudahan administrasi massal.
1. **Dashboard & Metrik:** Modul khusus yang merangkum perhitungan (agregasi) jumlah SPPG aktif, jumlah Sasaran yang terlayani, dan total kapasitas porsi.
2. **Import/Export Data:** Fungsionalitas pembacaan format `.xlsx` / `.csv` (menggunakan *ExcelJS/xlsx module*) untuk menginput ratusan data SPPG atau Sasaran secara massal. Begitu pula fungsi untuk mengunduh laporan status saat ini dalam wujud *spreadsheet*.
