# 8. Analisis Desain Teknis & Manajemen Risiko

Dokumen ini menjelaskan latar belakang pemilihan teknologi (*Tech Stack Rationale*), pemahaman struktural alur kerja *backend*, hingga pemetaan titik-titik kerawanan (kendala teknis) dalam ekosistem MBG Bandung Dashboard.

## 8.1 Alasan Pemilihan Stack Teknologi (Tech Stack Rationale)

Mengapa proyek ini dibangun dengan PostgreSQL, Node.js, Vite, dan React?
1. **PostgreSQL (Database):**
   *   *Alasan:* PostgreSQL mendukung ekstensi (seperti `PostGIS`) dan tipe data spasial. Meskipun saat ini koordinat disimpan sebagai `NUMERIC`, fondasi PostgreSQL membuatnya *future-proof* jika kelak sistem perlu melakukan kueri radius geodesi spasial (*spatial distance calculation*) yang masif secara native.
   *   *Stabilitas:* Sifat relasional ketat (*ACID compliant*) krusial untuk logistik (seperti kalkulasi porsi, *Foreign Key Constraint* SPPG-Sasaran) ketimbang *NoSQL* yang *schema-less*.
2. **Node.js + Express (Backend):**
   *   *Alasan:* *Non-blocking I/O* pada Node.js membuatnya sangat mumpuni dalam menghandle permintaan konkuren (banyak pengguna mengakses secara bersamaan). Eksekusinya menggunakan bahasa JavaScript (*Unified Stack*).
3. **React + Vite (Frontend):**
   *   *Alasan React:* Berbasis komponen (Component-Based) mempermudah daur ulang elemen antarmuka. Ekosistem React juga memiliki dukungan paling matang untuk *library* peta 3D seperti `react-map-gl` dan `deck.gl`.
   *   *Alasan Vite:* *Build tool* generasi baru ini mengeleminasi waktu tunggu (*Hot Module Replacement* / HMR) lambat yang sering ditemui pada Webpack (Create React App lawas), sehingga produktivitas developer naik drastis.

---

## 8.2 Bagaimana Backend Bekerja Secara Internal?

Backend dirancang berdasarkan struktur hirarkis moduler yang bersih. Alurnya beroperasi secara linear:
1. **Titik Masuk (Entry Point):** Saat Server menyala (`npm start`), `server/server.js` dipanggil. File ini melakukan inisialisasi pada `server/app.js` yang menyusun rentetan perlindungan *Middlewares* (Helmet, CORS, Rate Limiting, Logging).
2. **Pemetaan Rute (Routing):** *Request* yang lolos perlindungan akan diteruskan ke `server/src/routes/index.js`.
3. **Otak Logika (Controller):** *Request* masuk ke *Controller* (misal `SPPGController.js`). Di sinilah validasi input (apakah data koordinat valid? apakah token ada?) dilakukan secara ringkas.
4. **Pusat Interaksi DB (Repository):** *Controller* melempar tugas pencarian/modifikasi ke lapisan *Repository* (misal `SPPRepository.js`). Lapisan inilah yang menyusun bahasa SQL native (`SELECT * FROM sppg...`) untuk dikirim ke PostgreSQL via *library* `pg`.
5. **Respons (Response):** Hasil JSON dilempar mundur melalui *Controller* ke *Client*.

---

## 8.3 Format Struktur Direktori (Folder Structure)

Proyek ini dipisahkan menjadi dua pilar *(Decoupled)*, namun berada dalam satu *Monorepo*:

```text
/ (Proyek Root - FRONTEND)
├── src/                # Titik berat Frontend React
│   ├── api/            # Fungsi (axios/fetch) pemanggil Backend
│   ├── components/     # Elemen visual UI terisolasi (Button, Navbar, dll)
│   ├── context/        # State Management Global
│   ├── pages/          # Layout layar besar (Dashboard, Login Page)
│   └── index.css       # Styling TailwindCSS utama
├── public/             # File publik statis, favicon
├── vite.config.js      # Konfigurasi bundler Frontend
└── package.json        # Modul dependensi Frontend

/server (BACKEND NODE.JS)
├── scripts/            # Skrip internal (seperti migrate.js untuk setup SQL)
├── src/
│   ├── config/         # Konfigurasi Environment, DB, Logger
│   ├── controllers/    # Otak penerima Request dan pengirim Response
│   ├── middleware/     # Penjaga gerbang (Auth check, rate limiter)
│   ├── models/         # (Opsional) Struktur abstraksi entitas / skema objek
│   ├── repositories/   # Lapisan paling bawah: SQL Query Native execution
│   └── routes/         # Endpoint API mapping (POST/GET/PUT)
├── storage/            # Berisi DDL.sql manual
├── server.js           # Penjalan Server TCP (Port listening)
└── package.json        # Modul dependensi Backend
```

---

## 8.4 Posisi-Posisi Rawan Kendala (Risk Analysis)

Penting bagi tim *maintainer* untuk memantau titik-titik rentan berikut:

1. **Sinkronisasi File Migrasi Database (`scripts/migrate.js`)**
   *   *Kerawanan:* Karena sistem menggunakan *SQL Native Query* (tanpa ORM kuat seperti Prisma/Sequelize), pembuatan perubahan kolom pada database ke depannya harus dilakukan sangat manual. Jika eksekusi `migrate.js` tidak sinkron antara *Staging* dan *Production*, *query* di `Repository` akan langsung *crash/error* (Kolom tak ditemukan).
2. **Kinerja Pengiriman Peta (deck.gl Over-rendering)**
   *   *Kerawanan:* Menggambar garis spasial dari 1 SPPG ke ratusan Sasaran memakan daya CPU/GPU Browser klien (*End-User*). Jika kelak titik distribusi menembus puluhan ribu titik per tampilan (tanpa metode *clustering*), *browser* (khususnya laptop spek rendah/HP) dapat mengalami *freeze*.
3. **Konektivitas & Keandalan Basis Data PostgreSQL (Internal Network)**
   *   *Analisis:* Sistem telah dialihkan dari cloud pihak ketiga ke container PostgreSQL lokal/VPS UNPAR terisolasi. Hal ini mengeliminasi latensi lintas negara dan risiko ketergantungan pihak ketiga. Pengaturan pool koneksi (`max: 10`, `idleTimeoutMillis: 30000`) pada driver native `pg` menjamin stabilitas konsumsi memori dan throughput kueri geospasial tinggi.
4. **Validasi Modul Impor Excel (Import Controller)**
   *   *Kerawanan:* *Endpoint* impor massal yang membaca baris demi baris `.xlsx` adalah wilayah rapuh. File dari dunia nyata (*real-world*) sering mengandung *Merged Cells* (misal: 1 SPPG di-merge vertikal untuk puluhan Sekolah). Jika hanya dibaca mentah oleh parser biasa, nilai anak-anak sel tersebut akan terbaca `null`.
   *   *Mitigasi Terkini:* Modul `reader.js` kini telah disematkan algoritma **Merged-Cell Resolver** yang sanggup merunut koordinat sel (*slave cells*) ke *master cell*-nya secara matematis. Walau mitigasi pada logika parsing sudah baik, modul ini tetap harus dibungkus dengan perlindungan basis data berupa **SQL Transaction (BEGIN - COMMIT - ROLLBACK)** untuk berjaga-jaga jika ada baris korup di tengah jalan.
