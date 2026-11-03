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

## 9.3 Analisis Statistik Penentuan Beban Layanan & Deteksi Outlier Spasial

Salah satu syarat mutlak MONEV program gizi Makan Bergizi Gratis (MBG) adalah **keandalan operasional dapur (SPPG)** dan **kesegaran makanan (*food safety SLA*)**. Untuk mengidentifikasi ketimpangan beban kerja dapur dan jalur pengantaran yang rawan melampaui batas waktu, sistem mengimplementasikan tiga pendekatan analitik komparatif: **Metrik Standar Deviasi**, **Metrik Interquartile Range (IQR)**, dan **Metrik Gradien Kontinu**.

---

### 9.3.1 Metrik Standar Deviasi ($\mu \pm k\sigma$)

#### A. Konsep Statistik
Metrik Standar Deviasi adalah metode statistik **parametrik** yang mengasumsikan sebaran beban kerja mengikuti atau mendekati **Distribusi Normal (Kurva Lonceng Gauss / *Bell Curve*)**.
*   **Mean / Rata-rata ($\mu$):** Titik pusat gravitasi distribusi populasi.
    $$\mu = \frac{1}{N} \sum_{i=1}^{N} x_i = 1.738{,}93 \text{ siswa/porsi}$$
*   **Standar Deviasi ($\sigma$):** Ukuran dispersi seberapa jauh beban masing-masing dapur menyimpang dari rata-rata kota.
    $$\sigma = \sqrt{\frac{1}{N-1} \sum_{i=1}^{N} (x_i - \mu)^2} = 695{,}44 \text{ siswa/porsi}$$
*   **Aturan Empiris (*Empirical Rule 68-95-99.7%*):**
    *   $\approx 68{,}27\%$ data berada dalam rentang $[\mu - 1\sigma, \mu + 1\sigma]$ (Zona Optimal / Wajar).
    *   $\approx 95{,}45\%$ data berada dalam rentang $[\mu - 2\sigma, \mu + 2\sigma]$.
    *   Ambang batas kritis ditetapkan pada **$1{,}5\sigma$** ($\mu + 1{,}5\sigma = 2.782{,}08$ porsi), di mana probabilitas terjadinya beban di luar nilai ini hanya sebesar $\approx 6{,}68\%$ jika data berdistribusi normal murni.

#### B. Mengapa Menggunakan Metrik Ini?
1.  **Standarisasi Manajerial Pemerintahan:** Parameter rata-rata ($\mu$) dan deviasi ($\sigma$) sangat mudah dipahami dan dikomunikasikan kepada pemangku kebijakan publik (DKPP / Dinas Pendidikan).
2.  **Identifikasi Deviasi Simetris:** Memungkinkan pemisahan dua masalah operasional sekaligus:
    *   **Underload ($< \mu - 1\sigma = 1.043{,}49$ porsi):** Dapur mubazir kapasitas, biaya sewa/peralatan tidak optimal.
    *   **Optimal ($\mu \pm 1\sigma = [1.043{,}49 - 2.434{,}36]$ porsi):** Kapasitas kerja seimbang.
    *   **Overload ($> \mu + 1\sigma = 2.434{,}36$ porsi):** Dapur tertekan, staf kelelahan, risiko masakan basi.
    *   **Overload Kritis ($> \mu + 1{,}5\sigma = 2.782{,}08$ porsi):** Kondisi darurat pemindahan rute pengantaran.

#### C. Gambar Visualisasi Distribusi Normal vs Data Riil
Visualisasi berikut memperlihatkan konsep teoritis kurva Gauss disandingkan dengan histogram empiris 232 SPPG Kota Bandung:

![Konsep & Distribusi Statistik Metrik Standar Deviasi](../analisis/output_bersih/chart_distribusi_standar_deviasi_beban.png)

*Gambar 9.1: (Kiri) Pembagian zona teoritis berdasarkan deviasi standar; (Kanan) Kesesuaian distribusi empiris 232 SPPG riil Kota Bandung.*

#### D. Contoh Data Beban SPPG & Rekapitulasi per Kecamatan
Berdasarkan data operasional 232 SPPG aktif di 30 Kecamatan Kota Bandung:
*   **Optimal ($\mu \pm 1\sigma$):** 164 SPPG (70,7%)
*   **Overload ($> \mu + 1\sigma$):** 32 SPPG (13,8%)
*   **Underload ($< \mu - 1\sigma$):** 36 SPPG (15,5%)

##### Tabel Rekapitulasi Status Beban per Kecamatan (30 Kecamatan):
| Kecamatan | SPPG Optimal | SPPG Overload (>2.434 porsi) | SPPG Underload (<1.043 porsi) | Total SPPG | Keterangan Wilayah |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Coblong** | 5 | **5** | 0 | 10 | 🚨 50% SPPG Overload Kritis |
| **Batununggal** | 3 | **3** | 3 | 9 | ⚠ Ketimpangan ekstrim internal kecamatan |
| **Lengkong** | 5 | **3** | 1 | 9 | Beban sekolah inti kota tinggi |
| **Mandalajati** | 1 | **3** | 0 | 4 | 🚨 75% SPPG Overload |
| **Ujungberung** | 4 | **3** | 0 | 7 | Terdapat beban terberat se-Kota Bandung |
| **Cibeunying Kaler** | 6 | **2** | 0 | 8 | Tekanan populasi sekolah padat |
| **Cibiru** | 5 | **2** | 5 | 12 | Ideal untuk redistribusi internal |
| **Bojongloa Kidul** | 1 | **2** | 0 | 3 | Defisit dapur penyangga |
| **Andir** | 8 | 1 | 3 | 12 | Sebagian besar seimbang |
| **Arcamanik** | 3 | 1 | 6 | 10 | Potensi SPPG penerima redistribusi |
| **Babakan Ciparay** | 8 | 1 | 1 | 10 | Relatif stabil |
| **Bandung Kulon** | 14 | 1 | 2 | 17 | Kapasitas tersebar luas |
| **Bojongloa Kaler** | 3 | 1 | 0 | 4 | Dekat ambang batas atas |
| **Cicendo** | 7 | 1 | 1 | 9 | Terdistribusi baik |
| **Gedebage** | 4 | 1 | 0 | 5 | Pertumbuhan sekolah baru |
| **Kiaracondong** | 6 | 1 | 2 | 9 | Padat penduduk |
| **Rancasari** | 7 | 1 | 0 | 8 | Stabil |
| **13 Kecamatan Lainnya** | 64 | **0** | 12 | 76 | Seluruh SPPG aman/optimal |
| **Total Kota Bandung** | **164** | **32** | **36** | **232** | — |

![Visualisasi Agregasi Beban SPPG per Kecamatan](../analisis/output_bersih/chart_agregasi_beban_kecamatan_batang.png)

*Gambar 9.2: Visualisasi diagram batang bertumpuk (Stacked Bar Chart) agregasi beban SPPG per kecamatan di Kota Bandung (30 kecamatan) membandingkan komposisi status beban Metode Standar Deviasi vs Metode IQR dengan Buffer Toleransi.*

##### 10 SPPG dengan Beban Porsi Tertinggi (Kandidat Utama Redistribusi):
| Nama SPPG | Kecamatan | Total Siswa Dilayani | Selisih thd Rata-rata ($\mu$) | Status 1 StdDev | Status 1.5 StdDev |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **SPPG Ujungberung Pasanggrahan** | Ujungberung | **3.619** | +1.880 porsi | 🚨 Overload | 🚨 Kritis (>2.782) |
| **SPPG Ujungberung Pasanggrahan 2** | Ujungberung | **3.573** | +1.834 porsi | 🚨 Overload | 🚨 Kritis (>2.782) |
| **SPPG Cibeunying Kaler Cigadung** | Cibeunying Kaler | **3.371** | +1.632 porsi | 🚨 Overload | 🚨 Kritis (>2.782) |
| **SPPG Lengkong Lingkar Selatan** | Lengkong | **3.212** | +1.473 porsi | 🚨 Overload | 🚨 Kritis (>2.782) |
| **SPPG Coblong Cipaganti** | Coblong | **3.181** | +1.442 porsi | 🚨 Overload | 🚨 Kritis (>2.782) |
| **SPPG Coblong Lebak Gede 2** | Coblong | **2.999** | +1.260 porsi | 🚨 Overload | 🚨 Kritis (>2.782) |
| **SPPG Ujungberung Pasir Endah** | Ujungberung | **2.929** | +1.190 porsi | 🚨 Overload | 🚨 Kritis (>2.782) |
| **SPPG Cibeunying Kaler Cihaur Geulis** | Cibeunying Kaler | **2.909** | +1.170 porsi | 🚨 Overload | 🚨 Kritis (>2.782) |
| **SPPG Mandalajati Pasir Impun 1** | Mandalajati | **2.907** | +1.168 porsi | 🚨 Overload | 🚨 Kritis (>2.782) |
| **SPPG Coblong Sekeloa 2** | Coblong | **2.905** | +1.166 porsi | 🚨 Overload | 🚨 Kritis (>2.782) |

---

### 9.3.2 Metrik IQR (Interquartile Range) & Boxplot Toleransi

#### A. Konsep Statistik
Metrik Interquartile Range adalah pendekatan statistik **non-parametrik** berbasis posisi urutan data (*ranking order*). Metode ini mengeliminasi kelemahan rata-rata ($\mu$) dan standar deviasi ($\sigma$) yang rentan bias akibat keberadaan pencilan ekstrim.
*   **Kuartil Bawah ($Q_1$ / Persentil 25%):** Nilai batas di mana 25% data berada di bawahnya ($Q_1 = 1.321{,}50$ porsi).
*   **Median ($Q_2$ / Persentil 50%):** Nilai tengah data urut ($Q_2 = 1.819{,}00$ porsi).
*   **Kuartil Atas ($Q_3$ / Persentil 75%):** Nilai batas di mana 75% data berada di bawahnya ($Q_3 = 2.179{,}00$ porsi).
*   **Rentang Interkuartil ($IQR$):**
    $$IQR = Q_3 - Q_1 = 2.179{,}00 - 1.321{,}50 = 857{,}50 \text{ porsi}$$

#### B. Mengapa Menggunakan Metrik IQR dengan Zona Toleransi?
1.  **Kelemahan Tukey Outlier Klasik ($1{,}5 \times IQR$):**
    Formula deteksi outlier konvensional Tukey menempatkan pagar atas (*Upper Fence*) pada:
    $$\text{Tukey Upper Fence} = Q_3 + 1{,}5 \times IQR = 2.179 + (1{,}5 \times 857{,}5) = 3.465{,}25 \text{ porsi}$$
    Batas ini **terlalu longgar** untuk keperluan logistik MBG karena hanya mendeteksi 2 SPPG teratas (Pasanggrahan 1 & 2), padahal dapur dengan beban 2.800–3.300 porsi sudah mengalami penurunan kualitas layanan yang signifikan.
2.  **Inovasi Formula IQR Toleransi ($0{,}5 \times IQR$):**
    Sistem merancang zona transisi bertingkat untuk mengakomodasi fleksibilitas operasional:
    *   **Batas Overload Kritis:** $Q_3 + 0{,}5 \times IQR = 2.607{,}75 \text{ porsi}$
    *   **Zona Waspada (Beban Tinggi):** Antara $Q_3$ s.d. $(Q_3 + 0{,}5 \times IQR) = [2.179{,}00 - 2.607{,}75] \text{ porsi}$
    *   **Zona Optimal:** Antara $Q_1$ s.d. $Q_3 = [1.321{,}50 - 2.179{,}00] \text{ porsi}$
    *   **Zona Underload Ringan:** Antara $(Q_1 - 0{,}5 \times IQR)$ s.d. $Q_1 = [892{,}75 - 1.321{,}50] \text{ porsi}$
    *   **Zona Underload Kritis:** $< Q_1 - 0{,}5 \times IQR = 892{,}75 \text{ porsi}$

#### C. Contoh Boxplot & Visualisasi Sebaran
Visualisasi Boxplot komparatif dan peta klasifikasi wilayah memperlihatkan struktur kuartil serta pencilan statistik:

![Boxplot Deteksi Outlier Komparatif Multi-Metode](../analisis/output_bersih/chart_boxplot_outlier_beban_sppg.png)

*Gambar 9.3: Boxplot deteksi pencilan beban SPPG komparatif antara Baseline $1\sigma$, Toleransi IQR, dan Tukey Outlier dilengkapi sebaran titik jitter data riil.*

![Visualisasi Metode IQR Toleransi](../analisis/output_bersih/chart_metode_iqr_toleransi.png)

*Gambar 9.4: Distribusi frekuensi kategori dan peta sebaran geografis SPPG berbasis Metode IQR Toleransi.*

#### D. Contoh Hasil Komparasi Antara Baseline vs IQR Toleransi:
| Kategori Status Beban | Baseline (1 Std Dev) | Metode 1 (IQR Toleransi) | Karakteristik Operasional |
| :--- | :---: | :---: | :--- |
| **Overload Kritis** | — | **20 SPPG** | Dapur saturasi penuh, butuh redistribusi darurat |
| **Waspada (Beban Tinggi)** | — | **37 SPPG** | Masih mampu mengatasi, namun dilarang penambahan sekolah |
| **Overload (> $\mu + 1\sigma$)** | **32 SPPG** | — | Tercampur antara waspada dan kritis |
| **Optimal** | **164 SPPG** | **117 SPPG** | Zona kerja ideal gizi seimbang |
| **Underload Ringan** | — | **28 SPPG** | Siap menerima tambahan sasaran sekolah |
| **Underload Kritis** | — | **30 SPPG** | Efisiensi sangat rendah (<893 porsi), prioritas dimerger/diisi |
| **Underload (< $\mu - 1\sigma$)** | **36 SPPG** | — | Belum membedakan tingkat kekritisan utilisasi |
| **Total SPPG** | **232** | **232** | — |

---

### 9.3.3 Metrik Gradien (Continuous Function & Rantai Pasok)

#### A. Konsep Statistik: Dari Pemotongan Kaku (*Hard Cut-off*) ke Fungsi Kontinu
Metode kategori kaku (seperti *Overload vs Tidak Overload* atau *Masuk Radius vs Luar Radius*) memiliki kelemahan inheren yang disebut **Efek Tebing (*Cliff Effect*)**:
*   Dapur berbeban $2.433$ porsi dilabeli *Aman*, sedangkan dapur berbeban $2.435$ porsi langsung dicap *Overload*.
*   Kebun penyuplai berjarak $3{,}05$ km ditolak mentah-mentah 0% karena ambang batas kaku 3 km, padahal selisihnya hanya 50 meter.

Metrik Gradien mengonversi batasan fisik menjadi **fungsi bobot kontinu ($0{,}0 \to 1{,}0$)** yang melandai (*smooth transition*), menyerupai logika *Fuzzy Membership Function*.

#### B. Implementasi 1: Continuous Overload Score ($0{,}0 \to 1{,}0$)
Metrik ini mengukur derajat stres beban SPPG secara kontinu tanpa sekat kategori artifisial:
$$\text{Skor Overload Kontinu}(x) = \begin{cases} 0{,}0, & \text{jika } x \le Q_3 \\ \frac{x - Q_3}{\text{Max}(x) - Q_3}, & \text{jika } x > Q_3 \end{cases}$$
Di mana $Q_3 = 2.179$ porsi dan $\text{Max}(x) = 3.619$ porsi.

##### Keunggulan Manajerial:
Setiap SPPG mendapatkan skor numerik spesifik. Tim dinas dapat langsung memfilter SPPG dengan `Skor > 0.70` untuk intervensi minggu pertama, `0.40 - 0.70` untuk pengawasan triwulan, dan `<= 0.0` untuk operasional mandiri.

![Visualisasi Skor Gradien Kontinu](../analisis/output_bersih/chart_metode_skor_kontinu.png)

*Gambar 9.5: (Kiri) Kurva respon skor kontinu mulai naik dari $Q_3$ menuju beban maksimum; (Kanan) Peta panas kontinu (Continuous Heatmap) sebaran beban SPPG Kota Bandung.*

#### C. Implementasi 2: Model Gradien Toleransi Suplai Bahan Baku (Buruan Sae $\to$ SPPG)
Untuk menghubungkan lahan pertanian kota (**Buruan Sae**) dengan dapur SPPG, sistem membandingkan dua pendekatan model:
1.  **Model Hard Cut-off (3 km):**
    $$\text{Bobot}(d) = \begin{cases} 1{,}0, & d \le 3{,}0 \text{ km} \\ 0{,}0, & d > 3{,}0 \text{ km} \end{cases}$$
2.  **Model Gradien Toleransi (3 s.d. 5 km):**
    $$\text{Bobot}(d) = \begin{cases} 1{,}0, & d \le 3{,}0 \text{ km} \\ 1{,}0 - \frac{d - 3{,}0}{5{,}0 - 3{,}0}, & 3{,}0 < d \le 5{,}0 \text{ km} \\ 0{,}0, & d > 5{,}0 \text{ km} \end{cases}$$

![Komparasi Model Jarak Suplai Buruan Sae](../analisis/output_bersih/chart_komparasi_gradien_buruan_sae.png)

*Gambar 9.6: Perbandingan fungsi bobot penyerapan logistik terhadap jarak dan dampaknya terhadap sebaran tingkat pemenuhan pasokan sayuran (*coverage rate*).*

#### D. Contoh Hasil Uji Coba: Model Hard Cut-off vs Gradien Toleransi
Berdasarkan pemodelan 232 SPPG terhadap 200+ titik kebun urban farming Buruan Sae di Kota Bandung:

| Indikator Logistik Pasokan | Model Hard Cut-off (Batas Kaku 3 km) | Model Gradien Toleransi (Ideal $\le$3 km, Melandai s.d. 5 km) | Peningkatan Kinerja |
| :--- | :---: | :---: | :---: |
| **Total Koneksi Rantai Pasok Terbentuk** | 13.512 relasi | **30.239 relasi** | **+16.727 relasi (+123,8%)** |
| **Rata-rata Tingkat Pasokan Terpenuhi (*Coverage*)** | 38,4% | **58,1%** | **+19,7% ketahanan pangan** |
| **SPPG dengan Pasokan Lokal Tertutup 100%** | 42 SPPG | **89 SPPG** | **+47 SPPG mandiri pangan** |
| **Defisit Rata-rata Sayur per SPPG** | 48,2 kg/hari | **21,6 kg/hari** | **Penurunan defisit 55,2%** |
| **Sensitivitas Batas (*Cliff Effect*)** | Sangat rentan | Sangat fleksibel & adaptif | Logistik lebih realistis |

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
2.  **Kesesuaian Komoditas:** Menganalisis kapasitas produksi lokal (sayuran hijau, cabai, tomat) terhadap kebutuhan bahan baku harian SPPG (`sppg_bahan_baku`). Model Gradien Toleransi (3–5 km) terbukti menyerap tambahan pasokan lokal sebesar **+16.727 relasi logistik**, menekan jejak karbon dari pengiriman luar kota.
3.  **Algoritma Edge Rewiring (Rekomendasi Pemindahan Sekolah):** Menggunakan optimasi graf untuk memindahkan sekolah terluar dari 32 SPPG Overload ke 36 SPPG Underload terdekat tanpa melanggar batas kapasitas baru.

