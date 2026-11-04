# 4. Dokumentasi Teknis Sistem

Dokumen ini merupakan spesifikasi teknis komprehensif untuk **Sistem Informasi Spasial & Dashboard Pemantauan Makan Bergizi Gratis (MBG) Kota Bandung**. Dokumen ini dirancang sebagai acuan pengembang, administrator sistem, dan tim pemeliharaan (*maintenance*) dalam memahami arsitektur perangkat lunak, konfigurasi dependensi, alur autentikasi, manajemen hak akses (RBAC), infrastruktur peta spasial, logging, hingga prosedur pemeliharaan dan pembaruan versi.

---

## 4.1 Struktur Source Code

Aplikasi MBG Bandung menggunakan arsitektur *Separation of Concerns* (SoC) yang memisahkan **Frontend (Single Page Application - SPA)** berbasis React 19 dengan **Backend REST API** berbasis Node.js & Express.js.

### A. Arsitektur Backend (Express.js — Clean Controller-Service-Repository Pattern)
Backend dirancang mengikuti pola arsitektur berlapis (*layered architecture*):

```
HTTP Request ──► Middleware (Auth, CORS, Helmet, Rate Limit, RequestID)
                      │
                      ▼
                   Routes (Express Router)
                      │
                      ▼
                 Controllers (HTTP Request/Response Handling, Input Validation)
                      │
                      ▼
                  Services (Business Logic, Transaction Management, Excel V2 Engine)
                      │
                      ▼
                Repositories (Data Access Layer, SQL Queries, PostgreSQL Pool)
                      │
                      ▼
                PostgreSQL Database (Docker Container / Self-Hosted VPS)
```

1. **Routes (`server/src/routes/`)**: Memetakan endpoint HTTP ke handler controller terkait serta menerapkan middleware autentikasi dan otorisasi.
2. **Controllers (`server/src/controllers/`)**: Menerima request HTTP, melakukan validasi payload awal, memanggil layer service, dan merespons format JSON standar (`{ success, data, message, meta }`).
3. **Services (`server/src/services/`)**: Mengenkapsulasi logika bisnis utama, pengolahan file Excel massal (*Merged-Cell Engine V2*), dan orchestrasi antar repositori.
4. **Repositories (`server/src/repositories/`)**: Melakukan eksekusi query SQL langsung ke PostgreSQL via `pg.Pool`, mengelola transaksi (`BEGIN/COMMIT/ROLLBACK`), serta menangani sanitasi parameter.
5. **Middleware (`server/src/middleware/`)**: Menangani otentikasi JWT (`authenticate.js`), verifikasi izin RBAC (`roleResolver.js`, `requirePermission`), penanganan error terpusat (`errorHandler.js`), dan pengacakan ID request (`requestId.js`).
6. **Config & Constants (`server/src/config/`, `server/src/constants/`)**: Menyimpan variabel lingkungan (`env.js`), keamanan (`helmet.js`, `cors.js`), izin role (`permissions.js`), dan konstanta aplikasi.

### B. Arsitektur Frontend (React 19 + Vite — Context-Driven Architecture)
Frontend dibangun dengan paradigma *Component-Driven Development* dan *Centralized State Management* menggunakan React Context API:

```
App.jsx (Router & Provider Wrappers)
 ├── AuthContext (Global Session, Login/Logout, Token Storage)
 └── DataWarehouse (Central Data Store, Auto-sync API, Local State Cache)
      ├── Header & Hero Components
      ├── MapSection Component (MapLibre GL Spasial Visualization)
      ├── FloatingInfoPanel (Detail Spasial & Filter Interactive)
      ├── Pages (AdminDashboard, StatusTablePage, AnalisisPage, UserManagementPage, etc.)
      └── Modals (ImportPreviewModal, ToastNotification)
```

1. **Context API (`src/context/`)**:
   - `AuthContext.jsx`: Mengelola sesi autentikasi pengguna, penyimpanan token JWT pada `localStorage`, verifikasi sesi aktif `/auth/me`, dan perpindahan peran pengguna.
   - `DataWarehouse.jsx`: Menjadi gudang data terpusat (*Single Source of Truth*) yang mengelola *state* spasial (SPPG, Sekolah Sasaran, Buruan SAE, Pasar Tradisional, Koperasi), riwayat modifikasi data, dan siklus refresh otomatis (*auto-sync*).
2. **Custom Hooks (`src/hooks/`)**: Abstraksi konsumsi API untuk komponen (`useAuth`, `useDashboard`, `useSPPG`, `useSasaran`, `useMap`, `useImport`).
3. **API Client (`src/api/apiClient.js`)**: Menggunakan `fetch` wrapper dengan interceptor otomatis untuk menyertakan token Bearer, penanganan silent refresh token, dan pemetaan error HTTP.

---

## 4.2 Daftar Teknologi dan Dependensi

Sistem MBG Bandung dibangun menggunakan stack teknologi modern, performa tinggi, dan open-source.

### A. Core Technologies
| Komponen | Teknologi | Versi | Lisensi | Fungsi |
| :--- | :--- | :--- | :--- | :--- |
| **Runtime Backend** | Node.js | `>= v18.x` | MIT | Lingkungan eksekusi JavaScript sisi server |
| **Framework Backend** | Express.js | `^4.18.2` | MIT | Web framework untuk pembuatan RESTful API |
| **Database** | PostgreSQL | `>= 15.0` | PostgreSQL | Relational Database Management System (RDBMS) |
| **Frontend Engine** | React | `^19.2.0` | MIT | Library antarmuka pengguna berbasis komponen |
| **Build Tool** | Vite | `^7.3.1` | MIT | Build tool dan dev server ultra-cepat |
| **Styling** | Tailwind CSS & CSS Vanilla | `^4.2.1` | MIT | Utility-first CSS framework & styling kustom |

### B. Dependensi Utama Backend (`server/package.json`)
| Package | Versi | Kegunaan Utama |
| :--- | :--- | :--- |
| `express` | `^4.18.2` | Core REST API web server framework |
| `pg` | `^8.11.3` | PostgreSQL client for Node.js dengan connection pooling |
| `jsonwebtoken` | `^9.0.3` | Pembuatan & verifikasi token autentikasi JWT |
| `bcrypt` | `^5.1.1` | Hashing kata sandi bertingkat (Salt factor 10) |
| `exceljs` | `^4.4.0` | Engine parsing workbook Excel kompleks & cell merging |
| `multer` | `^1.4.5-lts.1` | Middleware handling upload file Multipart/Form-Data |
| `cors` | `^2.8.5` | Konfigurasi Cross-Origin Resource Sharing (CORS) |
| `helmet` | `^8.2.0` | Pengamanan header HTTP standar (XSS, HSTS, Frameguard) |
| `express-rate-limit` | `^8.5.2` | Pembatasan rate-limit request HTTP untuk mencegah DoS |
| `dotenv` | `^16.4.5` | Manajemen environment variables dari file `.env` |
| `uuid` | `^14.0.1` | Generator UUID v4 untuk Request ID & token JTI |

### C. Dependensi Utama Frontend (`package.json`)
| Package | Versi | Kegunaan Utama |
| :--- | :--- | :--- |
| `react` & `react-dom` | `^19.2.0` | UI Library & Virtual DOM renderer |
| `react-router-dom` | `^7.0.0` | Client-side routing dan Route Guard navigation |
| `maplibre-gl` | `^4.7.1` | Engine peta vektor berbasis GPU WebGL |
| `react-map-gl` | `^7.1.9` | React wrapper untuk MapLibre / Mapbox GL |
| `@deck.gl/core` & `@deck.gl/layers` | `^8.9.36` | High-performance spatial visualization overlays |
| `@turf/turf` | `^7.3.4` | Geolocation spatial analysis library (distance, bounds) |
| `recharts` | `^3.8.1` | Visualisasi grafik data analitik & chart interaktif |
| `xlsx` | `^0.18.5` | Parsing & pembuatan file Excel di sisi client |
| `papaparse` | `^5.5.3` | Fast CSV parser untuk impor data geografis |

---

## 4.3 Konfigurasi Environment

Aplikasi memisahkan konfigurasi lingkungan antara Backend (`server/.env`) dan Frontend (`.env`).

### A. Konfigurasi Backend (`server/.env`)
File `.env` diletakkan di dalam direktori `server/`. Contoh konfigurasi lengkap (`server/.env.example`):

```env
# ─── Application Configuration ────────────────────────────────────────────────
NODE_ENV=development
PORT=3000

# ─── Database Configuration (PostgreSQL) ──────────────────────────────────────
DB_HOST=localhost
DB_PORT=5432
DB_NAME=mbg_bandung
DB_USER=postgres
DB_PASSWORD=postgres
# Opsi koneksi langsung URI (atau internal Docker "postgresql://user:pass@db:5432/mbg_bandung")
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/mbg_bandung

# ─── Security Secrets ─────────────────────────────────────────────────────────
# Hasilkan kunci acak 64-character hex dengan: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
JWT_SECRET=super_secret_jwt_access_key_mbg_bandung_2026
JWT_REFRESH_SECRET=super_secret_jwt_refresh_key_mbg_bandung_2026

# ─── CORS Allowed Origins (Comma Separated) ──────────────────────────────────
ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,https://mbg-bandung.pages.dev

# ─── Upload Path ───────────────────────────────────────────────────────────────
UPLOAD_PATH=uploads/
```

### B. Konfigurasi Frontend (`.env` - Root Workspace)
File `.env` diletakkan di direktori utama (root). Variabel pada Vite wajib berawalan `VITE_`:

```env
# URL publik atau lokal dari REST API Backend (Tanpa trailing slash)
VITE_API_URL=http://localhost:3000

# Mode eksekusi aplikasi
NODE_ENV=development
```

---

## 4.4 Konfigurasi Peta OpenStreetMap dan Leaflet / MapLibre

Sistem visualisasi spasial pada proyek ini menggunakan modul **MapLibre GL JS** (`maplibre-gl`) yang di-wrap oleh `react-map-gl`, yang terintegrasi dengan basemap **OpenStreetMap (OSM)** via CartoDB GL Tiles.

### A. Basemap & Vector Tiles Setup (`src/components/MapSection.jsx`)
Sistem menggunakan tile server gratis berbasis data **OpenStreetMap**:

```javascript
const MAP_STYLES = {
  dark:  'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
  light: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
};
```
- Basemap ini memanfaatkan dataset OpenStreetMap untuk render jalan, batas administrasi kelurahan/kecamatan, dan bangunan di Kota Bandung.
- Mendukung *Dark Mode* (`dark-matter`) dan *Light Mode* (`positron`) secara dinamis sesuai preferensi tema pengguna.

### B. Konfigurasi Layer Spasial & GeoJSON
Seluruh data geografis dikonversi menjadi *FeatureCollection GeoJSON* secara *real-time* menggunakan React `useMemo`:

1. **Titik SPPG (Dapur MBG)**:
   - Visualisasi: Circle Marker berwarna Emas (`#D4AF37`).
   - Fitur Interaktif: Dynamic radius berbasis zoom (`zoom 9 = 3px`, `zoom 14 = 7px`).
2. **Titik Sekolah Sasaran**:
   - Visualisasi: Circle Marker berwarna Biru (`#60A5FA`).
   - Menampilkan popup atribut jumlah siswa dan alokasi porsi.
3. **Garis Distribusi (Network Distribution Line)**:
   - Menghubungkan lokasi SPPG ke Sekolah Sasaran yang dilayani.
   - Styling: Line width `2.2px`, warna hijau emerald (`#34D399`), animasi `line-dasharray: [4, 2]`.
4. **Layer Buruan SAE & Infrastruktur Spasial**:
   - Titik Buruan SAE: Warna hijau daun (`#10B981`).
   - Pasar Tradisional: Warna oranye (`#F97316`).
   - Koperasi: Warna merah (`#EF4444`).
5. **Choropleth FSVA (Peta Ketahanan & Kerentanan Pangan)**:
   - Poligon kelurahan diwarnai berdasarkan indeks komposit FSVA (Level 2 = Sangat Rentan `#7F1D1D` hingga Level 6 = Sangat Tahan `#22C55E`).

### C. Pembatasan Wilayah & Auto Bounds Calculation
Untuk memastikan peta berfokus pada area Kota Bandung, sistem secara otomatis menghitung *Bounding Box* (`computeBounds`) menggunakan library `@turf/turf`:

```javascript
// Membatasi tampilan ke koordinat ekstrem Kota Bandung
mapRef.current.fitBounds(bounds, { padding: 60, duration: 1200, maxZoom: 14 });
```

---

## 4.5 Dokumentasi API (Application Programming Interface)

Backend menyediakan REST API berformat JSON. Seluruh request tertutup memerlukan header otorisasi Bearer JWT:
`Authorization: Bearer <JWT_TOKEN>`

### A. Modul Autentikasi (`/api/auth`)
| Method | Endpoint | Description | Auth Required | Min. Role |
| :--- | :--- | :--- | :---: | :--- |
| `POST` | `/api/auth/login` | Otorisasi login pengguna. Returns JWT Access Token & Refresh Token. | ❌ | Public |
| `GET` | `/api/auth/me` | Memeriksa validitas sesi token aktif & mengambil identitas profil user. | ✅ | All Roles |
| `POST` | `/api/auth/change-password` | Memperbarui kata sandi (Wajib bagi akun baru dengan `is_first_login = true`). | ✅ | All Roles |
| `POST` | `/api/auth/logout` | Keluar dari sistem dan memasukkan token JTI ke `token_blacklist`. | ✅ | All Roles |

### B. Modul Manajemen User (`/api/users`)
| Method | Endpoint | Description | Auth Required | Min. Role |
| :--- | :--- | :--- | :---: | :--- |
| `GET` | `/api/users` | Mengambil seluruh daftar pengguna aplikasi. | ✅ | Super Admin |
| `POST` | `/api/users/create` | Membuat pengguna baru (generate username & temp password). | ✅ | Super Admin |
| `POST` | `/api/users/toggle-active` | Memperbarui status aktif/non-aktif pengguna. | ✅ | Super Admin |
| `POST` | `/api/users/reset-password` | Reset kata sandi pengguna ke kata sandi bawaan. | ✅ | Super Admin |

### C. Modul Manajemen SPPG (`/api/sppg`)
| Method | Endpoint | Description | Auth Required | Min. Role |
| :--- | :--- | :--- | :---: | :--- |
| `GET` | `/api/sppg` | Mendapatkan daftar seluruh titik SPPG (dengan filter kelurahan & status). | ✅ | All Roles |
| `GET` | `/api/sppg/:id` | Mengambil detail lengkap spesifik satu unit SPPG. | ✅ | All Roles |
| `POST` | `/api/sppg` | Menambahkan unit SPPG baru ke database. | ✅ | Editor, Admin |
| `PUT` | `/api/sppg/:id` | Memperbarui atribut SPPG. Memicu *audit logging* ke `log_sppg`. | ✅ | Editor, Admin, Kepala |
| `DELETE` | `/api/sppg/:id` | Menghapus data SPPG secara soft-delete. | ✅ | Admin, Super Admin |

### D. Modul Manajemen Sasaran (`/api/sasaran`)
| Method | Endpoint | Description | Auth Required | Min. Role |
| :--- | :--- | :--- | :---: | :--- |
| `GET` | `/api/sasaran` | Mengambil daftar titik sekolah sasaran penerima manfaat. | ✅ | All Roles |
| `GET` | `/api/sasaran/:id` | Mengambil detail titik sekolah sasaran spesifik. | ✅ | All Roles |
| `POST` | `/api/sasaran` | Menambahkan titik sekolah sasaran baru. | ✅ | Editor, Admin |
| `PUT` | `/api/sasaran/:id` | Memperbarui data sasaran. Memicu *audit logging* ke `log_sasaran`. | ✅ | Editor, Admin |
| `DELETE` | `/api/sasaran/:id` | Menghapus data sasaran dari sistem. | ✅ | Admin, Super Admin |

### E. Modul Data Spasial & Master Wilayah (`/api/location`)
| Method | Endpoint | Description | Auth Required | Min. Role |
| :--- | :--- | :--- | :---: | :--- |
| `GET` | `/api/location/kecamatan` | Master data seluruh kecamatan Kota Bandung. | ✅ | All Roles |
| `GET` | `/api/location/kelurahan` | Master data kelurahan (Mendukung filter `id_kecamatan`). | ✅ | All Roles |
| `GET` | `/api/location/buruan-sae` | Titik koordinat & atribut spasial pertamanan Buruan Sae. | ✅ | All Roles |
| `GET` | `/api/location/pasar` | Titik koordinat & atribut pasar tradisional Kota Bandung. | ✅ | All Roles |
| `GET` | `/api/location/koperasi` | Titik koordinat & atribut lokasi koperasi pendukung. | ✅ | All Roles |

### F. Modul Dashboard & Bulk Import/Export (`/api/dashboard`, `/api/import-export`)
| Method | Endpoint | Description | Auth Required | Min. Role |
| :--- | :--- | :--- | :---: | :--- |
| `GET` | `/api/dashboard/metrics` | Agregasi data statistik total SPPG, Sekolah, Porsi, & Rasio. | ✅ | All Roles |
| `POST` | `/api/import-export/import/v2` | Unggah workbook Excel (`.xlsx`) via Merged-Cell Engine V2. | ✅ | Admin, Super Admin |
| `GET` | `/api/import-export/template` | Mengunduh template standar Excel untuk impor massal. | ✅ | Admin, Super Admin |
| `GET` | `/api/import-export/logs` | Mengambil audit trail riwayat impor massal dari `import_logs`. | ✅ | Admin, Super Admin |

---

## 4.6 Struktur Direktori

Berikut adalah visualisasi pohon hierarki direktori lengkap proyek MBG Bandung:

```
ProyekDataScience/
├── .env.example                # Template variabel lingkungan Frontend
├── .gitignore                  # Berkas pengecualian Git
├── index.html                  # Berkas HTML utama Vite
├── package.json                # Dependensi & script Frontend
├── vite.config.js              # Konfigurasi build Vite & dev server
├── tailwind.config.js          # Konfigurasi utility Tailwind CSS
├── docs/                       # Dokumentasi Teknis Sistem & Arsitektur
│   ├── 1_Executive_Summary.md
│   ├── 2_Architecture_and_Database.md
│   ├── 3_System_Requirement_Specification.md
│   ├── 4_Dokumentasi_Teknis_Sistem.md  # [DOKUMEN INI]
│   ├── 4_API_Documentation.md
│   ├── 5_Installation_and_Deployment.md
│   ├── 6_Manual_Book.md
│   ├── 7_Test_Case_Quality_Summary.md
│   ├── 8_Technical_Design_and_Risk_Analysis.md
│   └── 9_Data_Science_and_Analytics_Report.md
├── public/                     # Asset statis publik (favicon, GeoJSON FSVA, icons)
├── src/                        # Source Code Frontend (React 19)
│   ├── main.jsx                # Entry point React DOM
│   ├── App.jsx                 # Main Router & Route Guards
│   ├── index.css               # Styling global & utility classes
│   ├── api/                    # HTTP Client Services & Interceptors
│   │   ├── apiClient.js
│   │   ├── auth.api.js
│   │   ├── sppg.api.js
│   │   └── sasaran.api.js
│   ├── components/             # Reusable UI Components
│   │   ├── Header.jsx
│   │   ├── Footer.jsx
│   │   ├── MapSection.jsx      # Visualisasi Peta Spasial MapLibre
│   │   ├── FloatingInfoPanel.jsx
│   │   ├── ImportPreviewModal.jsx
│   │   ├── ProtectedRoute.jsx  # Auth Route Guard
│   │   └── RBACGuard.jsx       # RBAC Feature Guard
│   ├── context/                # State Management
│   │   ├── AuthContext.jsx     # Context Autentikasi User
│   │   └── DataWarehouse.jsx   # Gudang Data Spasial Utama
│   ├── hooks/                  # Custom React Hooks
│   ├── pages/                  # Halaman Aplikasi
│   │   ├── Home.jsx
│   │   ├── LoginPage.jsx
│   │   ├── AdminDashboard.jsx
│   │   ├── StatusTablePage.jsx
│   │   ├── AnalisisPage.jsx
│   │   ├── BuruanSaePage.jsx
│   │   ├── UserManagementPage.jsx
│   │   └── ProfilePage.jsx
│   └── utils/                  # Helper utilities (formatters, geojson helpers)
└── server/                     # Source Code Backend (Node.js & Express.js)
    ├── .env.example            # Template variabel lingkungan Backend
    ├── server.js               # Express Server Entrypoint
    ├── app.js                  # Inisialisasi Express Middleware & Routing
    ├── package.json            # Dependensi Backend
    ├── railway.toml            # Platform deployment configuration
    ├── vercel.json             # Serverless deployment configuration
    ├── scripts/                # Utility & Database Migration Scripts
    │   ├── migrate.js          # Explicit database migration runner
    │   └── reset-passwords.js  # Password hashing reset utility
    ├── storage/                # Database Storage & Schema Files
    │   └── database/
    │       ├── migration/      # Berkas migrasi SQL berlapis (001_...s.d. 008_)
    │       └── schema/         # DDL.sql (Data Definition Language utama)
    └── src/                    # Backend Core Architecture
        ├── config/             # Config CORS, Helmet, Logger, Permissions
        ├── constants/          # Constants API & Permission definitions
        ├── controllers/        # Express HTTP Controllers
        ├── database/           # Connection Pool PostgreSQL (`connection.js`)
        ├── lib/crypto/         # Helper JWT signing & verification
        ├── middleware/         # Middleware Auth, RBAC, RequestId, PasswordSetup
        ├── models/             # Business Domain Models
        ├── repositories/       # Data Access Layer (SQL queries)
        ├── routes/             # Express API Route Handlers
        ├── services/           # Business Logic & Merged-Cell Engine V2
        ├── utils/              # Audit Logger, Merged Cell Parser
        └── validators/         # Payload Validation Schemes
```

---

## 4.7 Mekanisme Autentikasi

Keamanan sistem MBG Bandung bertumpu pada arsitektur **JSON Web Token (JWT)** berbasis **Stateless Token + Database Blacklist**.

```
[ Client (React) ] ──1. POST /api/auth/login (username, password) ──► [ Server Express ]
                                                                             │
                                                                       2. Verify Bcrypt Hash
                                                                             │
[ Client ] ◄──3. Return Access Token (JWT) + User Profile Data ──────────────┘
    │
    ├── 4. Simpan Token di LocalStorage & HTTP Bearer Header
    │
    └── 5. Request Protected Endpoint ──► [ Auth Middleware ]
                                                 │
                                           6. Check Expiry & Check Blacklist DB
                                                 │
                                           7. Grant / Reject Access (401/403)
```

### A. Alur Login & Token Generation
1. Pengguna menginput `username` dan `password` pada halaman `/login`.
2. Controller `AuthController` mencocokkan hash password menggunakan `bcrypt.compare()`.
3. Jika valid, server menerbitkan **JWT Access Token** yang berisi claims:
   - `id`: Unique User ID.
   - `username`: Nama pengguna.
   - `role`: Peran otorisasi (contoh: `Super Admin`, `Kepala SPPG`).
   - `jti`: JSON Web Token ID (UUID v4 unik untuk pencabutan token).
   - `exp`: Waktu kadaluarsa token.
4. Token dikirim ke klien dan disimpan pada `localStorage`.

### B. Pencabutan Token & Logout (`token_blacklist`)
- Ketika pengguna menekan tombol *Logout*, client mengirimkan token aktif ke `/api/auth/logout`.
- Server membaca claim `jti` dan memasukkannya ke tabel database `token_blacklist` beserta waktu ekspirasinya.
- Setiap request yang masuk diperiksa oleh middleware `authenticate.js` menggunakan method `AuthRepo.isTokenBlacklisted(jti)`. Request dengan JTI yang telah terdaftar akan ditolak (Status HTTP 401).

### C. Mandat Perubahan Kata Sandi Pertama (`is_first_login`)
- Pengguna baru yang dibuat oleh Super Admin memiliki flag `is_first_login = true`.
- Middleware `requirePasswordSetup.js` memblokir seluruh akses pengguna tersebut ke endpoint sensitif dan mengarahkannya untuk mengganti kata sandi bawaan terlebih dahulu.

---

## 4.8 Konfigurasi Role dan Permission

Sistem mengimplementasikan **Role-Based Access Control (RBAC)** ketat dengan 5 tingkatan peran (*roles*).

### A. Matriks Hak Akses (RBAC Matrix)

| Peran (Role) | Hak Akses Utama | Create | Read | Update | Delete | Impor Excel | Manajemen User |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Super Admin** | Akses Penuh Sistem & User Management | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Admin** | Akses Operasional & Pengelolaan Data | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| **Editor** | Input & Pengeditan Data Operasional | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Kepala SPPG** | Pengelolaan Terbatas pada SPPG Miliknya | ❌ | ✅ | ✅ (Own) | ❌ | ❌ | ❌ |
| **Guest** | Mode Baca Only (Public View) | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |

### B. Implementasi Middleware RBAC (`server/src/middleware/authenticate.js`)
Sistem menyediakan beberapa middleware factory untuk mengamankan route:

1. `requireAuth`: Memastikan token JWT valid.
2. `requirePermission(permission)`: Memeriksa apakah role pengguna memiliki izin spesifik (`create`, `read`, `update`, atau `delete`) berdasarkan definisi `ROLE_PERMISSIONS`.
3. `requireAdminOnly`: Membatasi akses khusus untuk `Admin` dan `Super Admin` (contoh: endpoint impor data massal `/api/import-export/import/v2`).
4. `requireSuperAdminOnly`: Membatasi akses khusus untuk `Super Admin` (contoh: CRUD User di `/api/users`).

### C. In-Memory Role Caching (`server/src/config/permissions.js`)
Untuk menghemat eksekusi query database pada setiap request, role pengguna di-cache secara temporary dalam memori (*TTL 60 detik*). Ketika terjadi perubahan role pengguna, fungsi `invalidateRoleCache(userId)` dipanggil untuk menghapus cache terkait.

---

## 4.9 Proses Build dan Deployment

### A. Menjalankan Aplikasi di Lingkungan Pengembang (Development)

1. **Instalasi Dependensi**:
   ```bash
   # Root directory (Frontend)
   npm install

   # Server directory (Backend)
   cd server
   npm install
   ```

2. **Inisialisasi Database**:
   ```bash
   cd server
   npm run migrate
   ```

3. **Menjalankan Dev Server Concurrent**:
   ```bash
   # Untuk OS Windows atau lintas platform
   npm run dev:full

   # Khusus pengguna Linux/Ubuntu, dapat menggunakan skrip bash:
   ./START_ALL.sh
   ```
   - Frontend berjalan pada: `http://localhost:5173` atau `http://127.0.0.1:5173`
   - Backend API berjalan pada: `http://localhost:3000`

### B. Proses Build Production

1. **Build Frontend**:
   ```bash
   npm run build
   ```
   Vite akan merender bundel aplikasi terkompresi ke dalam direktori `dist/`.

2. **Menjalankan Backend Production**:
   ```bash
   cd server
   npm start
   ```

### C. Konfigurasi Deployment (Docker & Cloud PaaS)

1. **Backend Containerization & Self-Hosted Deployment (Docker + Cloudflare Tunnel)**:
   - **Container Spec**: `server/Dockerfile` (Node.js 18 Alpine image) & `server/docker-compose.yml`
   - **Command Execution**:
     ```bash
     cd server
     docker compose up -d --build
     ```
   - **Public Ingress (Cloudflare Tunnel)**:
     ```bash
     cloudflared tunnel --url http://localhost:3000
     ```
   - **Environment**: File `server/.env` memuat `DATABASE_URL`, `JWT_SECRET`, `ALLOWED_ORIGINS`, `PORT=3000`.

2. **Backend Deployment PaaS (Railway / Render)**:
   - Direktori utama: `/server`
   - Command utama: `npm start`
   - Konfigurasi otomatis pada berkas `server/railway.toml` dan `server/vercel.json`.
   - Mengatur Environment Variables (`DATABASE_URL`, `JWT_SECRET`, `ALLOWED_ORIGINS`).

3. **Frontend Deployment (Cloudflare Pages / Vercel)**:
   - Root Directory: `/`
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Mengatur Environment Variable `VITE_API_URL` mengarah ke domain Backend produksi (URL Cloudflare Tunnel / Railway).

---

## 4.10 Logging

Sistem menggunakan **Structured JSON Logging** untuk memudahkan pemantauan dan pencatatan jejak audit (*audit trail*).

### A. System Application Logger (`server/src/config/logger.js`)
Logger menghasilkan output berformat JSON standar yang mencakup `timestamp`, `level`, `message`, `request_id`, `user_id`, `ip`, dan `duration`:

```json
{
  "timestamp": "2026-07-30T11:20:00.000Z",
  "level": "INFO",
  "message": "Data SPPG berhasil diperbarui",
  "request_id": "req-9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "user_id": 4,
  "ip": "127.0.0.1",
  "endpoint": "/api/sppg/12",
  "duration": "45ms"
}
```

### B. Middleware Correlation ID (`requestId.js`)
Setiap request HTTP yang masuk diberikan `X-Request-ID` berbasis UUID v4. Header ini diteruskan sepanjang alur eksekusi sehingga memudahkan proses investigasi log.

### C. Audit Trail Database (`log_sppg`, `log_sasaran`, `import_logs`)
Setiap aksi perubahan data vital (create, update, delete, bulk import) dicatat secara otomatis ke dalam tabel database:
- `log_sppg`: Mencatat perubahan atribut SPPG, ID pengubah, dan stempel waktu.
- `log_sasaran`: Mencatat perubahan alokasi siswa dan sekolah sasaran.
- `import_logs`: Mencatat riwayat unggah berkas Excel, jumlah baris sukses/gagal, serta berkas log kesalahan parsing.

---

## 4.11 Backup dan Restore

### A. Prosedur Backup Database PostgreSQL

1. **Backup Database Cloud / Local via `pg_dump`**:
   ```bash
   pg_dump -h <DB_HOST> -U <DB_USER> -d <DB_NAME> -F c -b -v -f "server/storage/database/backup/mbg_backup_$(date +%Y%m%d).dump"
   ```
2. **Backup Plain SQL Schema & Data**:
   ```bash
   pg_dump -h <DB_HOST> -U <DB_USER> -d <DB_NAME> --clean --if-exists -f "server/storage/database/backup/mbg_backup_$(date +%Y%m%d).sql"
   ```

### B. Prosedur Restore Database PostgreSQL

1. **Restore dari Berkas Dump Format Custom (`.dump`)**:
   ```bash
   pg_restore -h <DB_HOST> -U <DB_USER> -d <DB_NAME> -v --clean --if-exists "server/storage/database/backup/mbg_backup_YYYYMMDD.dump"
   ```
2. **Restore dari Berkas SQL Plain (`.sql`)**:
   ```bash
   psql -h <DB_HOST> -U <DB_USER> -d <DB_NAME> -f "server/storage/database/backup/mbg_backup_YYYYMMDD.sql"
   ```

### C. Recovery Data via Excel Import/Export
Aplikasi menyediakan fitur cadangan data operasional berbasis berkas Excel. Admin dapat mengunduh seluruh data SPPG dan Sasaran dari sistem, dan sewaktu-waktu dapat memulihkannya kembali menggunakan modul **Bulk Impor V2**.

---

## 4.12 Troubleshooting

Berikut adalah daftar masalah teknis yang sering ditemui beserta penanganannya:

| Gejala Masalah | Penyebab Utama | Solusi Penanganan |
| :--- | :--- | :--- |
| **Koneksi DB Gagal (`ECONNREFUSED` / SSL error)** | Konfigurasi `DATABASE_URL` salah atau server PostgreSQL tidak berjalan. | Pastikan `DATABASE_URL` benar dan service PostgreSQL aktif. Pada koneksi cloud dengan TLS mandiri, pastikan `DB_SSL_REJECT_UNAUTHORIZED=false` jika menggunakan sertifikat internal. |
| **CORS Error (`Access-Control-Allow-Origin`)** | Domain frontend tidak terdaftar pada `ALLOWED_ORIGINS` di backend `.env`. | Tambahkan URL frontend (contoh: `https://mbg-bandung.pages.dev` atau `http://127.0.0.1:5173`) ke dalam variabel `ALLOWED_ORIGINS` di `server/.env` pisahkan dengan koma. |
| **Token Tidak Valid (HTTP Status 401)** | Token telah expired atau JTI token terdaftar di `token_blacklist`. | Lakukan re-login via halaman `/login` untuk me-generate token JWT baru. |
| **Gagal Impor Excel (`Merged Cell Parsing Error`)** | Format sel tergabung (*merged cell*) workbook Excel tidak sesuai dengan standar V2. | Unduh kembali berkas template resmi dari `/api/import-export/template`, salin data ke template standar, lalu unggah ulang. |
| **Port Conflict (`EADDRINUSE: 3000`)** | Port 3000 sedang digunakan oleh proses Node.js lain. | Hentikan proses pada port 3000 dengan command `npx kill-port 3000` atau ubah `PORT` di `server/.env`. |
| **Blank Screen / Fetch Error saat menggunakan Ngrok / Localtunnel** | Halaman peringatan interaktif dari Ngrok/Localtunnel memblokir fetch API JSON. | Frontend secara otomatis telah menyematkan header `ngrok-skip-browser-warning` dan `bypass-tunnel-reminder` pada setiap request API untuk membypass halaman tersebut. |

---

## 4.13 Prosedur Pemeliharaan (Maintenance Procedures)

Untuk menjaga performa dan keandalan sistem dalam jangka panjang, berikut adalah prosedur pemeliharaan rutin yang wajib dilaksanakan:

1. **Menjalankan Migrasi Skema Terbaru**:
   Sebelum memulai server setelah ada pembaruan kode, selalu jalankan pemeliharaan skema:
   ```bash
   cd server
   npm run migrate
   ```
2. **Pembersihan Token Blacklist Kadaluarsa**:
   Jalankan query berkala untuk menghapus daftar token blacklist yang telah melewati masa berlaku:
   ```sql
   DELETE FROM token_blacklist WHERE expires_at < NOW();
   ```
3. **Rotasi Kunci Rahasia JWT (`JWT_SECRET`)**:
   Secara berkala (setiap 6 bulan), perbarui nilai `JWT_SECRET` dan `JWT_REFRESH_SECRET` pada environment variables server untuk membatalkan seluruh sesi lama yang berpotensi kompromi.
4. **Pembersihan Log Impor & Berkas Temp**:
   Hapus berkas upload temporer di direktori `server/uploads/` yang berusia lebih dari 30 hari.

---

## 4.14 Prosedur Pembaruan Versi (Version Update Procedures)

Prosedur berikut menjamin pembaruan aplikasi berjalan lancar (*zero-downtime*) tanpa merusak data yang ada.

### Step 1: Git Branching & Version Tagging
1. Lakukan *pull* perubahan terbaru dari repository utama:
   ```bash
   git checkout main
   git pull origin main
   ```
2. Buat rilis tag baru sesuai standar Semantic Versioning (`vX.Y.Z`):
   ```bash
   git tag -a v1.1.0 -m "Release versi 1.1.0: Pembaruan Engine Impor & Spasial"
   git push origin v1.1.0
   ```

### Step 2: Update Dependensi Node.js
Jalankan pemeriksaan kerentanan keamanan dan update dependensi:
```bash
# Frontend
npm audit fix
npm update

# Backend
cd server
npm audit fix
npm update
```

### Step 3: Eksekusi Database Migration Tag
Skema migrasi dikelola secara eksplisit via `schema_migrations`. Saat versi baru dijalankan, runner migrasi akan mendeteksi file SQL baru yang belum di-apply:
```bash
cd server
node scripts/migrate.js
```

### Step 4: Re-build & Deploy Rollout
1. Jalankan pengujian integrasi backend:
   ```bash
   cd server
   npm test
   ```
2. Lakukan build ulang bundel statis frontend:
   ```bash
   npm run build
   ```
3. Lakukan deploy ulang pada Railway (Backend) dan Cloudflare Pages (Frontend).

---
*Dokumentasi ini dikelola secara versi oleh Tim Pengembang MBG Kota Bandung.*
