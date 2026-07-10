# 9. Laporan Analisis Data Science & Geospasial

Dokumen ini menjabarkan metodologi analitis, pemodelan data science, dan analisis geospasial yang diterapkan pada sistem **MBG Bandung Dashboard** untuk mengoptimalkan distribusi Makan Bergizi Gratis di Kota Bandung.

---

## 9.1 Arsitektur Analitik & Sumber Data (Datasets)

Sistem ini mengawinkan data transaksional relasional (dari PostgreSQL) dengan hasil pemodelan data science statis (dari berkas CSV). Kolaborasi data ini memungkinkan visualisasi interaktif berbasis pengambilan keputusan (*data-driven decision making*).

Tabel berikut merangkum dataset analitik yang diintegrasikan ke dalam sistem (`src/context/DataWarehouse.jsx`):

| Nama Dataset | Format | Sumber & Deskripsi | Peran dalam Data Science |
| :--- | :--- | :--- | :--- |
| **`perbaikan_metrik.csv`** | CSV | Hasil kalkulasi optimasi rute logistik SPPG. | Menilai efisiensi, produktivitas, dan kerawanan macet. |
| **`outlier_sekolah.csv`** | CSV | Deteksi sekolah penerima dengan deviasi distribusi ekstrim. | Mengidentifikasi titik kritis kegagalan waktu antar (*SLA*). |
| **`jarak_optimal.csv`** | CSV | Urutan rute terpendek hasil komputasi VRP/TSP. | Sebagai data pembanding efisiensi rute. |
| **`fsva.csv`** | CSV | *Food Security and Vulnerability Atlas* Kota Bandung. | Menganalisis korelasi status ketahanan gizi wilayah. |
| **`buruan_sae.csv`** | CSV | Data urban farming lokal Kota Bandung. | Menganalisis potensi suplai bahan baku pangan terdekat. |

---

## 9.2 Analisis Optimasi Rute (Vehicle Routing Problem - VRP)

Operasional dapur umum (SPPG) menuju sekolah-sekolah penerima dimodelkan sebagai **Vehicle Routing Problem (VRP)** dengan kendala kapasitas kendaraan (*Capacitated VRP*) dan jendela waktu (*Time Windows*).

### Parameter Optimasi Rute:
*   **Total Jarak Optimal (KM):** Komputasi jarak terpendek melewati rute jalan raya (bukan garis lurus) untuk mengefisienkan bahan bakar kendaraan pengantar.
*   **Estimasi Waktu Tempuh (Menit):** Dihitung berdasarkan kecepatan rata-rata jalan raya Bandung yang disesuaikan dengan **Indeks Kerawanan Macet**.
*   **Urutan Rute:** Menentukan sekolah mana yang harus dikunjungi terlebih dahulu (misal: `Sekolah A -> Sekolah B -> Sekolah C`) guna menghindari penumpukan antrean pengiriman.
*   **Efisiensi Distribusi:** Rasio antara rasio jumlah porsi makanan yang diantar dengan jarak tempuh kumulatif.

---

## 9.3 Analisis Statistik Anomali & Outlier Spasial

Salah satu syarat mutlak MONEV program gizi adalah **kesegaran makanan**. Makanan hangat harus sampai ke siswa sebelum jam makan siang dimulai. Oleh karena itu, deviasi jarak atau waktu yang terlalu ekstrem dikategorikan sebagai **Outlier Spasial**.

Di dalam kode `DataWarehouse.jsx` (baris 321-337), sistem menghitung ambang batas anomali secara dinamis dari data relasi riil menggunakan pendekatan statistik sebaran normal:

$$\text{Outlier Threshold} = \mu + 1.5 \times \sigma$$

Di mana:
*   $\mu$ (`avgJarakKm`): Rata-rata jarak pengantaran saat ini.
*   $\sigma$ (`stdJarakKm`): Standar deviasi jarak pengantaran.
*   **Ambang Batas Outlier (1.5 Deviasi Standar):** Sekolah dengan jarak distribusi melebihi nilai ambang batas ini secara otomatis diklasifikasikan sebagai *outlier* spasial (`outlierData`).

### Dampak Keputusan:
Sekolah yang terdeteksi sebagai outlier (dapat dilihat di data `outlier_sekolah.csv`) perlu mendapat perhatian khusus, seperti pemindahan tugas distribusi ke SPPG alternatif terdekat, atau penggunaan kendaraan motor berinsulasi gizi guna menembus kemacetan.

---

## 9.4 Analisis Korelasi Ketahanan Pangan (FSVA)

Data *Food Security and Vulnerability Atlas* (FSVA) digunakan untuk memetakan tingkat kerawanan pangan di tingkat Kelurahan/Kecamatan Kota Bandung.

### Skema Peta Kerentanan:
*   **FSVA Layer (Peta Tematik):** Kelurahan dikelompokkan ke dalam zona warna merah (Sangat Rentan/Prawaspada Gizi) hingga hijau (Sangat Tahan Pangan).
*   **Analisis Overlay:** Dengan menumpuk (*overlaying*) titik lokasi SPPG baru dan sekolah sasaran di atas peta FSVA, MONEV dapat menganalisis apakah penempatan titik-titik SPPG sudah tepat sasaran menyasar wilayah dengan status gizi rendah.

---

## 9.5 Analisis Rantai Pasok Lokal (Buruan Sae Integration)

Program ketahanan pangan lokal Kota Bandung (**Buruan Sae** - urban farming) diintegrasikan untuk menekan biaya logistik pengiriman bahan baku dan memberdayakan pertanian perkotaan.

### Pemanfaatan Data:
1.  **Pemetaan Kedekatan Geografis (Radius Closeness):** Menggunakan rumus *Haversine* untuk menghitung jarak terdekat antara lahan Buruan Sae dengan dapur SPPG.
2.  **Kesesuaian Komoditas:** Menganalisis kapasitas produksi lokal (misal: sayuran hijau, cabai, tomat) terhadap kebutuhan bahan baku harian SPPG (`sppg_bahan_baku`). Hal ini mengurangi emisi karbon dari pengiriman pangan jarak jauh.
