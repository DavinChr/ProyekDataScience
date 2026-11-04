# 2. Dokumen Rancangan Detail Perangkat Lunak dan Basis Data

Dokumen ini menyajikan rancangan teknis mendalam dan arsitektur komprehensif dari sistem MBG Bandung Dashboard (Makan Bergizi Gratis Kota Bandung). Dokumen mencakup arsitektur aplikasi, deployment, diagram komponen, desain frontend dan backend, rancangan modul-modul utama (Landing Page, WebGIS Peta, Admin Panel), desain autentikasi dan otorisasi, integrasi data eksternal, spesifikasi REST API, Entity Relationship Diagram (ERD), struktur detail tabel database, penyimpanan data spasial, logging & audit trail, serta strategi keamanan dan pencadangan.

---

## 2.1 Arsitektur Aplikasi

Sistem MBG Bandung Dashboard mengadopsi arsitektur **Client-Server Terpisah (Decoupled Architecture)** berbasis komunikasi **RESTful API**. Pendekatan ini memisahkan secara ketat lapisan antarmuka pengguna (Frontend) dengan logika bisnis dan pengolahan data (Backend).

```mermaid
graph TD
    %% Client Side
    subgraph Client ["Frontend App (React + WebGIS)"]
        UI["React 19 UI Components"]
        Map["MapLibre GL & Deck.gl"]
        Context["Context API (Auth & DataWarehouse)"]
        ClientAPI["apiClient (Fetch / Interceptors)"]
        
        UI <--> Context
        Context <--> Map
        UI --> ClientAPI
    end

    %% Network Security Layer
    ClientAPI -- "HTTPS / JSON REST API\n(Bearer JWT Token)" --> SecurityProxy

    subgraph SecurityProxy ["Reverse Proxy & Network Security"]
        Cloudflare["Cloudflare Edge CDN / SSL"]
        RateLimiter["Express Rate Limiter & Helmet"]
        Cloudflare --> RateLimiter
    end

    %% Backend Layer
    subgraph Backend ["Backend App (Node.js + Express.js)"]
        Routes["API Routes Layer"]
        Middlewares["Auth & RBAC Middleware"]
        Controllers["Controllers Layer"]
        Services["Services Layer (Business Logic)"]
        Repositories["Repositories Layer (Data Access)"]

        RateLimiter --> Routes
        Routes --> Middlewares
        Middlewares --> Controllers
        Controllers --> Services
        Services --> Repositories
    end

    %% Database Infrastructure
    Repositories -- "Native PostgreSQL TCP (pg.Pool)" --> Database

    subgraph Infrastructure ["Database Infrastructure"]
        Database[("PostgreSQL Database Engine\n(Container Docker / Self-Hosted VPS)")]
    end
```

### Komponen Utama Arsitektur Aplikasi:
1. **Frontend (React 19 & Vite):** Mengelola rendering antarmuka pengguna secara modular, pengelolaan state global (`AuthContext`, `DataWarehouseContext`), serta visualisasi spasial berbasis WebGL (Deck.gl & MapLibre GL).
2. **Backend (Node.js & Express.js):** Menerapkan pola arsitektur berlapis (*Layered Architecture*) yang terbagi atas *Routes*, *Middlewares*, *Controllers*, *Services*, dan *Repositories*.
3. **Database (PostgreSQL 17):** Menyimpan data relasional dan koordinat geospasial dengan penegakan integritas data (*Foreign Key Constraints*), indeks performa, serta triggers audit trail.

---

## 2.2 Arsitektur Deployment

Sistem dirancang untuk siap dideploy pada lingkungan cloud modern dengan arsitektur berdaya tahan tinggi, skalabel, dan aman.

```mermaid
graph LR
    subgraph Users ["Pengguna / Klien"]
        PublicUser["Masyarakat Umum (Landing Page)"]
        AdminUser["Pengelola SPPG / Admin"]
    end

    subgraph CDN ["CDN & Firewall Layer"]
        CF["Cloudflare Edge SSL & DDoS Protection"]
    end

    subgraph Hosting ["Application Hosting Layer"]
        FE_Host["Static Web Hosting\n(Vercel / GitHub Pages / Nginx)\nReact SPA Dist"]
        BE_Host["Node.js Application Container\n(Railway / Render / Docker Container)\nExpress REST Server"]
    end

    subgraph Storage ["Database Infrastructure"]
        PostgresDB["PostgreSQL 17 Database Service\n(Container Docker / Port 5432 Internal)"]
    end

    PublicUser --> CF
    AdminUser --> CF
    CF --> FE_Host
    CF --> BE_Host
    BE_Host -- "Internal Docker Network Connection" --> PostgresDB
```

### Spesifikasi Deployment:
* **Frontend Web Application:** Dibangun menjadi aset statis (*Production Bundle*) menggunakan Vite (`npm run build`) dan disajikan oleh Web Server Nginx Alpine non-root dengan kompresi Gzip dan caching HTTP.
* **Backend REST API:** Dijalankan di lingkungan Node.js LTS pada container Docker non-root (`USER node`) dengan isolasi hak akses, manajemen *environment variables* (`.env`), kunci JWT kuat, dan sanitasi payload.
* **Database Service:** Menggunakan PostgreSQL 17 Container terisolasi dengan persistent volume `postgres_data` dan akses port privat yang hanya terbuka untuk container backend di dalam jaringan Docker (`mbg_network`).

---

## 2.3 Diagram Komponen

Diagram komponen menggambarkan struktur modul internal pada lapisan Frontend dan Backend serta interaksi antar modul.

```mermaid
componentDiagram
    package "Frontend Components" {
        [LandingPage Module]
        [WebGIS Map Module]
        [Admin Panel Module]
        [Auth Modal & Flow]
        [DataWarehouse Context]
        [Auth Context & Session]
        [apiClient Layer]
    }

    package "Backend Components" {
        [Auth Module]
        [SPPG Module]
        [Sasaran Module]
        [Location Module]
        [Dashboard Metrics Module]
        [Import / Export Engine V2]
        [Audit Logging Engine]
    }

    database "PostgreSQL Database" {
        [Tables & Migrations]
    }

    [LandingPage Module] ..> [DataWarehouse Context]
    [WebGIS Map Module] ..> [DataWarehouse Context]
    [Admin Panel Module] ..> [DataWarehouse Context]
    [Admin Panel Module] ..> [Auth Context & Session]
    [Auth Context & Session] ..> [Auth Modal & Flow]
    
    [DataWarehouse Context] --> [apiClient Layer]
    [Auth Context & Session] --> [apiClient Layer]

    [apiClient Layer] --> [Auth Module] : HTTP POST /api/auth
    [apiClient Layer] --> [SPPG Module] : HTTP GET/POST/PUT /api/sppg
    [apiClient Layer] --> [Sasaran Module] : HTTP GET/POST/PUT /api/sasaran
    [apiClient Layer] --> [Location Module] : HTTP GET /api/location
    [apiClient Layer] --> [Dashboard Metrics Module] : HTTP GET /api/dashboard
    [apiClient Layer] --> [Import / Export Engine V2] : HTTP POST /api/import-export

    [Auth Module] --> [Tables & Migrations]
    [SPPG Module] --> [Audit Logging Engine]
    [Sasaran Module] --> [Audit Logging Engine]
    [Import / Export Engine V2] --> [Audit Logging Engine]
    [Audit Logging Engine] --> [Tables & Migrations]
    [SPPG Module] --> [Tables & Migrations]
    [Sasaran Module] --> [Tables & Migrations]
```

---

## 2.4 Desain Frontend dan Backend

### 2.4.1 Desain Frontend (React 19 + Vite + TailwindCSS)
Frontend menerapkan **Component-Driven Architecture** dengan prinsip modularitas tinggi:
* **Routing & Layout:** Menggunakan `react-router-dom` (v7) untuk mengelola navigasi halaman (`/`, `/admin`, `/login`).
* **State Management Global:**
  * `AuthContext`: Menyimpan status autentikasi pengguna, token JWT, informasi peran (RBAC), serta pemantauan sesi proaktif (*Proactive Session Monitoring*).
  * `DataWarehouseContext`: Mengelola caching data geospasial (SPPG, Sasaran, Buruan Sae, Pasar, Koperasi), status filter aktif (Kecamatan, Kelurahan, Komoditas), dan sinkronisasi data antar modul.
* **Spatial Rendering Engine:** Menggabungkan `MapLibre GL` untuk *tile basemap* terakselerasi dan `Deck.gl` untuk layer visualisasi spasial 3D WebGL (vektor alur distribusi, marker lokasi).

### 2.4.2 Desain Backend (Node.js + Express.js)
Backend menerapkan **Service-Repository Pattern** untuk pemisahan tanggung jawab yang rapi (*Separation of Concerns*):
1. **Routes Layer:** Memetakan endpoint HTTP ke controller yang sesuai dan memasang middleware keamanan/otentikasi.
2. **Middleware Layer:** Menangani CORS, Helmet HTTP headers, rate limiting, ekstraksi UUID request ID, verifikasi JWT token (`authenticate`), pengecekan role (`roleResolver`), dan proteksi penggantian kata sandi pertama (`requirePasswordSetup`).
3. **Controller Layer:** Menerima HTTP request, melakukan validasi skema input (`express-validator`), memanggil Service, dan memformat HTTP response.
4. **Service Layer:** Mengeksekusi logika bisnis murni, kalkulasi agregasi data, penanganan file Excel massal (*Excel Engine*), dan koordinasi transaksi.
5. **Repository Layer:** Berinteraksi langsung dengan database PostgreSQL menggunakan SQL query native via `pg.Pool` untuk efisiensi tinggi tanpa overhead ORM.

---

## 2.5 Rancangan Modul Landing Page

Modul Landing Page berfungsi sebagai antarmuka publik dan ringkasan eksekutif bagi pemangku kepentingan (*stakeholders*) maupun masyarakat umum.

### Komponen Landing Page:
1. **Hero Section:** Menampilkan judul utama, deskripsi program Makan Bergizi Gratis (MBG) Kota Bandung, serta tombol *Call-To-Action* (CTA) untuk eksplorasi peta interaktif.
2. **Executive Summary Ticker (Metrik Agregat):** Card ringkasan yang menampilkan statistik *real-time*:
   * Total SPPG Aktif.
   * Total Sekolah/Sasaran Terlayani.
   * Total Porsi Makanan Harian.
   * Total Infrastruktur Pendukung (Buruan Sae, Pasar, Koperasi).
3. **Interactive Map Preview Widget:** Peta WebGIS interaktif yang telah difilter untuk menyajikan gambaran distribusi makanan gratis se-Kota Bandung.
4. **Program Overview & Feature Highlights:** Penjelasan mengenai alur logistik, pemantauan waktu masak/distribusi, dan ketahanan pangan lokal.
5. **Navigation Header & Modal Login:** Bar navigasi atas yang menyertakan tombol masuk untuk pengelola/admin yang membuka *Auth Modal*.

---

## 2.6 Rancangan Modul Peta (WebGIS)

Modul Peta adalah komponen inti untuk pemetaan geospasial logistik dan analisis spasial program MBG.

```mermaid
graph LR
    subgraph DataInputs ["Sumber Data Geospasial"]
        SPPGData["Titik SPPG (Latitude, Longitude)"]
        SasaranData["Titik Sasaran Sekolah (Lat, Long, Jumlah Porsi)"]
        SupplyData["Buruan Sae, Pasar, Koperasi"]
    end

    subgraph LayerEngine ["Deck.gl & MapLibre Rendering Engine"]
        Arc["ArcLayer\n(Garis Lengkung Distribusi SPPG ➔ Sekolah)"]
        Scatter["ScatterplotLayer / IconLayer\n(Marker Titik SPPG & Sasaran)"]
        SupplyLayer["IconLayer\n(Pasar, Buruan Sae, Koperasi)"]
    end

    subgraph Interactions ["Fitur Interaktif & Filter Spasial"]
        FilterKec["Filter Kecamatan & Kelurahan"]
        FilterKom["Filter Komoditas Bahan Baku"]
        Tooltip["Spatial Popup & Hover Tooltip"]
        SpatialCalc["Kalkulasi Distance & Buffer (Turf.js)"]
    end

    SPPGData --> Arc
    SasaranData --> Arc
    SPPGData --> Scatter
    SasaranData --> Scatter
    SupplyData --> SupplyLayer

    FilterKec --> LayerEngine
    FilterKom --> LayerEngine
    LayerEngine --> Tooltip
    LayerEngine --> SpatialCalc
```

### Fitur Utama Modul Peta:
* **Visualisasi Alur Distribusi (ArcLayer):** Menggambar garis lengkung vektor spasial dari koordinat SPPG dapur umum ke sekolah sasaran penerima porsi.
* **Multi-Layer Spatial Overlay:** Memungkinkan toggle visibilitas layer untuk SPPG, Sekolah, Buruan Sae (pertanian kota), Pasar Tradisional, dan Koperasi.
* **Spatial Tooltip & Popup:** Menampilkan detail kapasitas porsi, jadwal waktu masak (`waktu_masak`), estimasi waktu distribusi (`waktu_mulai_distribusi` hingga `waktu_selesai_distribusi`), serta nama kepala SPPG saat marker di-hover/diklik.
* **Filter Spasial Bertingkat:** Filter data spasial berdasarkan Wilayah (Kecamatan & Kelurahan) dan Kategori Bahan Baku / Komoditas.

---

## 2.7 Rancangan Admin Panel

Modul Admin Panel menyediakan konsol manajemen data terpusat bagi Administrator, Editor, dan Kepala SPPG.

### Sub-Modul Admin Panel:
1. **Dashboard Management Console:** Menampilkan statistik agregat sistem, grafik perbandingan porsi per kecamatan, dan status keaktifan SPPG.
2. **Manajemen Data SPPG (CRUD):** Formulir input dan tabel data interaktif untuk menambah, memperbarui, mengaktifkan/menonaktifkan (`isActive`), dan melihat detail data SPPG.
3. **Manajemen Data Sasaran (CRUD):** Pengelolaan data sekolah sasaran penerima porsi yang terikat dengan relasi SPPG.
4. **Engine Impor Excel Massal (Bulk Excel Importer V2):**
   * Menerima unggahan file Excel workbook (`.xlsx`).
   * Dilengkapi **Merged-Cell Resolver Algorithm** untuk mengekstrak data dari lembar kerja berformat kompleks/kolom tergabung tanpa kehilangan konteks baris *master*.
   * Mendukung skema Multi-Sheet (SPPG, Sekolah, Pasar, Buruan Sae, Koperasi).
   * Menerapkan validasi kelengkapan header dan pengecekan idempotensi.
5. **Import Audit Log Viewer:** Mengisikan riwayat impor file massal lengkap dengan nama file, jumlah baris berhasil/gagal, IP pengunggah, versi template, dan pesan kesalahan.
6. **Manajemen Pengguna & First-Login Reset:** Pengelolaan akun pengguna, penetapan peran (Role), serta fitur reset kata sandi bawaan.

---

## 2.8 Desain Autentikasi dan Otorisasi

Sistem keamanan akses dibangun menggunakan standar token **JWT (JSON Web Token)** dan **Role-Based Access Control (RBAC)**.

```mermaid
sequenceDiagram
    autonumber
    actor User as Pengguna / Browser
    participant FE as AuthContext (Frontend)
    participant BE as Express Auth Routes
    participant MW as Authenticate Middleware
    participant DB as PostgreSQL Database

    User->>FE: Input Username & Password
    FE->>BE: POST /api/auth/login
    BE->>DB: Query User & Check Bcrypt Password
    DB-->>BE: User Record (id_user, id_role, is_first_login)
    
    alt is_first_login == TRUE
        BE-->>FE: HTTP 403 (first_login: true, user_id)
        FE->>User: Tampilkan Modal Forced Password Change
        User->>FE: Input Password Baru
        FE->>BE: POST /api/auth/change-password
        BE->>DB: Update Password & set is_first_login = FALSE
        DB-->>BE: Success
        BE-->>FE: HTTP 200 Password Updated
    end

    BE-->>FE: HTTP 200 (accessToken, user details)
    FE->>FE: Simpan Token di localStorage ('mbg_token')

    loop Proactive Session Monitoring (Setiap 30 Detik & Tab Focus)
        FE->>FE: Periksa exp Token JWT
        opt Token akan kadaluarsa <= 10 Detik
            FE->>BE: GET /api/auth/me (Header: Bearer Token)
            BE->>MW: Check Token Validity & Blacklist
            MW-->>FE: Refresh Token / Confirm Session
        end
    end
```

### Matrix Hak Akses Peran (RBAC Matrix):

| Fitur / Modul | Super Admin (`superadmin`) | Admin (`admin`) | Editor (`editor`) | Kepala SPPG (`kepala`) | Guest (`guest`) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Lihat Peta & Landing Page | ✅ | ✅ | ✅ | ✅ | ✅ |
| Lihat Dashboard Metrik | ✅ | ✅ | ✅ | ✅ | ❌ |
| CRUD Data SPPG & Sasaran | ✅ | ✅ | ✅ | ⚠️ (Terbatas SPPG Sendiri) | ❌ |
| Impor Massal Excel (`ImportEngine`) | ✅ | ✅ | ❌ | ❌ | ❌ |
| Manajemen Pengguna & Reset Pass | ✅ | ❌ | ❌ | ❌ | ❌ |
| Lihat Audit Log Impor & Sistem | ✅ | ✅ | ❌ | ❌ | ❌ |

---

## 2.9 Rancangan Integrasi Data Eksternal

Sistem terintegrasi dengan berbagai layanan dan format data eksternal:

```mermaid
graph TD
    subgraph ExternalSources ["Sumber Data & Service Eksternal"]
        ExcelFiles["File Excel Pemerintah Kota (.xlsx / .csv)\n(Database SPPG Kota Bandung)"]
        MapTiles["Tile Server Spasial\n(OpenStreetMap / CARTO Basemaps)"]
        PostgresEngine["PostgreSQL 17 Database Engine\n(Container / Dedicated Server)"]
    end

    subgraph BackendEngine ["Backend Processing Engine"]
        ExcelParser["Excel Engine V2 & Merged-Cell Resolver\n(exceljs parser + Zip Bomb Protection)"]
        DBPool["pg.Pool Native Client\n(TCP Port 5432 Internal Network)"]
    end

    subgraph FrontendEngine ["Frontend Map Renderer"]
        MapLibre["MapLibre GL Vector Tile Loader"]
    end

    ExcelFiles --> ExcelParser
    ExcelParser --> DBPool
    DBPool <--> PostgresEngine
    MapTiles --> MapLibre
```

1. **Integrasi Basis Data PostgreSQL:** Terkoneksi secara aman melalui driver native `pg` menggunakan connection pool di dalam jaringan privat Docker (`mbg_network`).
2. **Integrasi Tile Server Pemetaan (Map Tiles):** Memuat ubin peta vektor/raster dari OpenStreetMap dan CARTO Voyager tanpa dependensi berbayar eksternal.
3. **Engine Pengolahan Document XLSX/CSV:** Mengintegrasikan library `exceljs` di backend untuk mengurai file laporan pemerintah daerah, melakukan pemetaan header otomatis, sanitasi formula injection, dan propagasi nilai sel tergabung (*Merged Cells Propagation*).

---

## 2.10 Rancangan API

Backend menyediakan REST API berstandar JSON dengan konvensi HTTP Method dan Status Code yang konsisten.

### Summary Endpoint API Utama:

| Method | Endpoint | Deskripsi | Authentication | Hak Akses (Role) |
| :--- | :--- | :--- | :---: | :--- |
| `POST` | `/api/auth/login` | Autentikasi pengguna dan pemuatan token JWT | ❌ Publik | Semua Role |
| `GET` | `/api/auth/me` | Verifikasi sesi aktif pengguna & silent refresh | ✅ Token | Semua Role Terautentikasi |
| `POST` | `/api/auth/change-password` | Pengubahan kata sandi (Wajib pada First Login) | ❌ Publik (Validation User ID) | User Terkait |
| `POST` | `/api/auth/logout` | Keluar sesi dan memasukkan JTI ke `token_blacklist` | ✅ Token | Semua Role Terautentikasi |
| `GET` | `/api/sppg` | Mengambil seluruh daftar SPPG (Mendukung filter query) | ✅ Token | Semua Role |
| `GET` | `/api/sppg/:id` | Mengambil detail spesifik satu SPPG | ✅ Token | Semua Role |
| `POST` | `/api/sppg` | Membuat data SPPG baru | ✅ Token | Admin, Superadmin, Editor |
| `PUT` | `/api/sppg/:id` | Memperbarui data SPPG (Memicu *log_sppg*) | ✅ Token | Admin, Superadmin, Editor, Kepala |
| `DELETE` | `/api/sppg/:id` | Menghapus data SPPG | ✅ Token | Admin, Superadmin |
| `GET` | `/api/sasaran` | Mengambil daftar sekolah sasaran penerima | ✅ Token | Semua Role |
| `POST` | `/api/sasaran` | Menambah data titik sasaran baru | ✅ Token | Admin, Superadmin, Editor |
| `PUT` | `/api/sasaran/:id` | Memperbarui data sasaran (Memicu *log_sasaran*) | ✅ Token | Admin, Superadmin, Editor |
| `GET` | `/api/location/kecamatan` | Mengambil master data daftar kecamatan | ✅ Token | Semua Role |
| `GET` | `/api/location/kelurahan` | Mengambil daftar kelurahan per kecamatan | ✅ Token | Semua Role |
| `GET` | `/api/dashboard/metrics` | Mengambil statistik agregat untuk dashboard | ✅ Token | Semua Role |
| `POST` | `/api/import-export/import/v2` | Unggah massal Excel (.xlsx) data SPPG/Sekolah | ✅ Token | Admin, Superadmin |
| `GET` | `/api/import-export/logs` | Mengambil riwayat log impor data | ✅ Token | Admin, Superadmin |

---

## 2.11 Entity Relationship Diagram (ERD) dan Skema Basis Data

Diagram relasi antarentitas (ERD) menggambarkan struktur logis basis data relasional MBG Bandung Dashboard.

```mermaid
erDiagram
    ROLES ||--o{ USERS : "memiliki"
    USERS ||--o{ SPPG : "mengelola"
    USERS ||--o{ LOG_SPPG : "mencatat"
    USERS ||--o{ LOG_SASARAN : "mencatat"
    USERS ||--o{ IMPORT_LOGS : "mengunggah"

    KECAMATAN ||--o{ KELURAHAN : "membawahi"
    KELURAHAN ||--o{ SPPG : "lokasi"
    KELURAHAN ||--o{ SASARAN : "lokasi"
    KELURAHAN ||--o{ BURUAN_SAE : "lokasi"
    KELURAHAN ||--o{ PASAR : "lokasi"
    KELURAHAN ||--o{ KOPERASI : "lokasi"

    LOKASI ||--o{ SASARAN : "kategori"
    TIPE_KENDARAAN ||--o{ KENDARAAN : "kategori"

    SPPG ||--o{ SASARAN : "mendistribusikan ke"
    SPPG ||--o{ KENDARAAN : "memiliki"
    SPPG ||--o{ LOG_SPPG : "diaudit"
    SASARAN ||--o{ LOG_SASARAN : "diaudit"

    SPPG }o--o{ SERTIFIKAT : "sppg_sertifikat"
    SPPG }o--o{ BAHAN_BAKU : "sppg_bahan_baku"
    BURUAN_SAE }o--o{ BAHAN_BAKU : "buruan_sae_bahan_baku"

    ROLES {
        int id_role PK
        string nama
        timestamptz dateCreated
    }

    USERS {
        int id_user PK
        int id_role FK
        string username UK
        string email UK
        string password
        boolean isActive
        boolean is_first_login
    }

    SPPG {
        int id_sppg PK
        int id_user FK
        int id_kelurahan FK
        string nama
        string nama_kepala
        string nama_yayasan
        string email_kepala
        string nohp_kepala
        text alamat
        numeric latitude
        numeric longitude
        time waktu_masak
        time waktu_mulai_distribusi
        time waktu_selesai_distribusi
        boolean isActive
    }

    SASARAN {
        int id_sasaran PK
        int id_sppg FK
        int id_kelurahan FK
        int id_lokasi FK
        string nama
        text alamat
        numeric latitude
        numeric longitude
        int jumlahPorsi
        date tanggal_pemberian
        boolean isActive
    }

    BURUAN_SAE {
        int id_buruan PK
        int id_kelurahan FK
        string nama
        text alamat
        numeric latitude
        numeric longitude
    }

    PASAR {
        int id_pasar PK
        int id_kelurahan FK
        string nama
        text alamat
        numeric latitude
        numeric longitude
    }

    KOPERASI {
        int id_koperasi PK
        int id_kelurahan FK
        string nama
        text alamat
        numeric latitude
        numeric longitude
    }

    LOG_SPPG {
        int id_log PK
        int id_user FK
        int id_sppg FK
        string kolomDiubah
        text valSebelum
        text valSesudah
        timestamptz changedAt
    }

    IMPORT_LOGS {
        int id_log PK
        int id_user FK
        string filename
        string entity_type
        string template_ver
        int rows_inserted
        int rows_updated
        int rows_errored
        string status
        timestamptz created_at
    }

    TOKEN_BLACKLIST {
        int id PK
        string jti UK
        timestamptz expires_at
        timestamptz created_at
    }
```

---

## 2.12 Struktur Tabel, Atribut, Tipe Data, dan Relasi

Berikut adalah rincian spesifikasi skema fisikal tabel-tabel dalam basis data:

### 1. Tabel `roles`
| Nama Atribut | Tipe Data | Keterangan / Constraint |
| :--- | :--- | :--- |
| `id_role` | `SERIAL` | **Primary Key**, Auto-increment |
| `nama` | `VARCHAR(50)` | **NOT NULL**, Nama peran (`superadmin`, `admin`, `editor`, `kepala`, `guest`) |
| `dateCreated` | `TIMESTAMPTZ` | Default: `CURRENT_TIMESTAMP` |
| `dateDeleted` | `TIMESTAMPTZ` | Soft delete timestamp |

### 2. Tabel `users`
| Nama Atribut | Tipe Data | Keterangan / Constraint |
| :--- | :--- | :--- |
| `id_user` | `SERIAL` | **Primary Key**, Auto-increment |
| `id_role` | `INTEGER` | **Foreign Key** `roles(id_role)` |
| `username` | `VARCHAR(50)` | **UNIQUE, NOT NULL** |
| `email` | `VARCHAR(100)` | **UNIQUE, NOT NULL** |
| `password` | `VARCHAR(255)` | **NOT NULL**, Hash Bcrypt |
| `isActive` | `BOOLEAN` | Default: `TRUE` |
| `is_first_login`| `BOOLEAN` | Default: `TRUE` (Menandakan pengguna harus ganti pass saat login pertama) |
| `statusChangedAt`| `TIMESTAMPTZ`| Default: `CURRENT_TIMESTAMP` |
| `dateCreated` | `TIMESTAMPTZ` | Default: `CURRENT_TIMESTAMP` |
| `dateDeleted` | `TIMESTAMPTZ` | Soft delete timestamp |

### 3. Tabel `sppg`
| Nama Atribut | Tipe Data | Keterangan / Constraint |
| :--- | :--- | :--- |
| `id_sppg` | `SERIAL` | **Primary Key**, Auto-increment |
| `id_user` | `INTEGER` | **Foreign Key** `users(id_user)` |
| `id_kelurahan` | `INTEGER` | **Foreign Key** `kelurahan(id_kelurahan)` |
| `nama` | `VARCHAR(150)` | **NOT NULL**, Nama Sentra Pengolahan Pangan Gizi |
| `nama_kepala` | `VARCHAR(100)` | Nama penanggung jawab SPPG |
| `nama_yayasan` | `TEXT` | Nama yayasan penyelenggara |
| `email_kepala` | `VARCHAR(150)` | Kontak email penanggung jawab |
| `nohp_kepala` | `VARCHAR(30)` | Nomor seluler / WhatsApp kepala SPPG |
| `alamat` | `TEXT` | **NOT NULL**, Alamat fisik lokasi dapur |
| `latitude` | `NUMERIC(12, 8)`| Koordinat lintang spasial |
| `longitude` | `NUMERIC(12, 8)`| Koordinat bujur spasial |
| `waktu_masak` | `TIME` | Jam operasional memasak harian |
| `waktu_mulai_distribusi`| `TIME` | Jam awal armada berangkat |
| `waktu_selesai_distribusi`| `TIME` | Jam target makanan tiba di sasaran |
| `isActive` | `BOOLEAN` | Default: `TRUE` |
| `dateCreated` | `TIMESTAMPTZ` | Default: `CURRENT_TIMESTAMP` |

### 4. Tabel `sasaran`
| Nama Atribut | Tipe Data | Keterangan / Constraint |
| :--- | :--- | :--- |
| `id_sasaran` | `SERIAL` | **Primary Key**, Auto-increment |
| `id_sppg` | `INTEGER` | **Foreign Key** `sppg(id_sppg)` |
| `id_kelurahan` | `INTEGER` | **Foreign Key** `kelurahan(id_kelurahan)` |
| `id_lokasi` | `INTEGER` | **Foreign Key** `lokasi(id_lokasi)` (Kategori lokasi/sekolah) |
| `nama` | `VARCHAR(150)` | **NOT NULL**, Nama sekolah / lembaga penerima |
| `alamat` | `TEXT` | **NOT NULL**, Alamat lokasi sasaran |
| `latitude` | `NUMERIC(12, 8)`| Koordinat lintang sekolah |
| `longitude` | `NUMERIC(12, 8)`| Koordinat bujur sekolah |
| `jumlahPorsi` | `INTEGER` | Alokasi jumlah porsi makanan harian |
| `tanggal_pemberian`| `DATE` | Tanggal pelaksanaan pemberian makanan |
| `isActive` | `BOOLEAN` | Default: `TRUE` |

### 5. Tabel `buruan_sae`, `pasar`, `koperasi`
* Memiliki struktur serupa: `id_*` (PK), `id_kelurahan` (FK), `nama` (VARCHAR(150)), `alamat` (TEXT), `latitude` & `longitude` (`NUMERIC(12, 8)`), `isActive` (BOOLEAN).

### 6. Tabel Audit Log & Keamanan:
* **`log_sppg` & `log_sasaran`:** `id_log` (PK), `id_user` (FK), `id_sppg`/`id_sasaran` (FK), `kolomDiubah` (VARCHAR(50)), `valSebelum` (TEXT), `valSesudah` (TEXT), `changedAt` (TIMESTAMPTZ).
* **`import_logs`:** `id_log` (PK), `id_user` (FK), `filename` (VARCHAR(255)), `entity_type` (VARCHAR(50)), `template_ver` (VARCHAR(20)), `rows_inserted` (INT), `rows_updated` (INT), `rows_errored` (INT), `status` (VARCHAR(20)), `ip_address` (VARCHAR(45)), `created_at` (TIMESTAMPTZ).
* **`token_blacklist`:** `id` (PK), `jti` (VARCHAR(100), UNIQUE, INDEX), `expires_at` (TIMESTAMPTZ, INDEX), `created_at` (TIMESTAMPTZ).

---

## 2.13 Rancangan Penyimpanan Data Spasial

1. **Format Koordinat Basis Data:**
   * Koordinat disimpan menggunakan tipe data presisi tinggi `NUMERIC(12, 8)` pada kolom `latitude` dan `longitude` untuk menjamin akurasi hingga sub-meter.
2. **Kesesuaian PostGIS Spasial:**
   * Struktur dirancang kompatibel dengan ekstensi PostGIS (`GEOMETRY(Point, 4326)`) melalui konversi query dynamic `ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)`.
3. **Format Serialisasi GeoJSON:**
   * Backend mengonversi data koordinat menjadi struktur standar `GeoJSON FeatureCollection` saat dikirimkan ke frontend untuk merender visualisasi spasial Deck.gl.
4. **Analisis Spasial Client-Side (Turf.js):**
   * Antarmuka frontend memanfaatkan library `@turf/turf` untuk perhitungan jarak geodesi (*Geodesic Distance*), pembentukan area radius (*Buffer Zone Analysis*), dan deteksi titik dalam polygon (*Point-in-Polygon Search*).

---

## 2.14 Rancangan Logging dan Audit Trail

Untuk menjamin transparansi, kepatuhan audit MONEV, dan kemudahan pelacakan masalah teknis:

```mermaid
graph TD
    subgraph ActionTrigger ["Pemicu Aksi Sistem"]
        UpdateSPPG["Update Data SPPG / Sasaran"]
        BulkUpload["Unggah Massal File Excel"]
        APIError["Eksepsi / Exception Server"]
    end

    subgraph LoggingHandlers ["Mekanisme Log Engine"]
        AuditTrigger["Audit Trail Repository (log_sppg / log_sasaran)"]
        ImportLogger["ImportLogRepository (import_logs)"]
        TraceLogger["Request ID Injector & Error Middleware"]
    end

    subgraph LogStorage ["Penyimpanan Audit Log"]
        DB_Audit["Tabel log_sppg & log_sasaran"]
        DB_Import["Tabel import_logs"]
        Server_Console["Server Console Trace (UUID Request ID)"]
    end

    UpdateSPPG --> AuditTrigger --> DB_Audit
    BulkUpload --> ImportLogger --> DB_Import
    APIError --> TraceLogger --> Server_Console
```

1. **Entity Data Audit Logging:**
   Setiap perubahan atribut pada tabel `sppg` dan `sasaran` secara otomatis merekam baris riwayat di `log_sppg` atau `log_sasaran` yang mencantumkan ID pengguna penanggung jawab, nama kolom yang diubah, nilai sebelum, dan nilai sesudah.
2. **Bulk Import Audit Logging:**
   Proses impor Excel merekam metadata transaksi secara komprehensif ke tabel `import_logs`, mencakup jumlah baris berhasil diinsert, diupdate, dan gagal, serta alamat IP pengunggah.
3. **Request Tracing (UUID Request ID):**
   Middleware `requestId.js` menyuntikkan ID unik UUIDv4 pada setiap request masuk. Jika terjadi kesalahan server, log konsol akan mencantumkan Request ID tersebut untuk memudahkan debugging trace.

---

## 2.15 Rancangan Keamanan dan Pencadangan

### 2.15.1 Keamanan Sistem (Security Controls)
* **Enkripsi Kata Sandi:** Penggunaan algoritma `bcrypt` dengan *cost factor / salt rounds* 12 untuk proteksi kata sandi pengguna (seluruh legacy SHA-256 telah dinonaktifkan).
* **Manajemen Token & Revokasi (JTI Blacklist):** JWT disebarkan dengan unik identifier (`jti`). Saat pengguna melakukan logout, `jti` dimasukkan ke tabel `token_blacklist` untuk mencegah penggunaan ulang token (*Token Replay Attack*).
* **First-Login Enforcement:** Pengguna baru diwajibkan mengganti kata sandi bawaan melalui proteksi middleware `requirePasswordSetup`.
* **Proteksi Server (Helmet & CORS):** `helmet.js` mengaktifkan proteksi XSS, HTTP Strict Transport Security (HSTS), dan framing headers. CORS dikonfigurasi secara terbatas hanya pada origin domain terpercaya.
* **Pembatasan Trafik (Rate Limiting):** `express-rate-limit` membatasi maksimum request per IP untuk mencegah serangan *Brute Force* dan *Denial of Service (DoS)*.

### 2.15.2 Strategi Pencadangan Data (Data Backup Strategy)
* **Automated Scheduled Backups:** Memanfaatkan skrip pencadangan otomatis berkala (`pg_dump` gzip via cron host) dan fitur snapshot internal `BackupService` dengan riwayat di tabel `audit_logs`.
* **Skrip Migrasi Terversi (`server/storage/database/migration/`):** Seluruh perubahan skema DDL dikelola melalui skrip migrasi terstruktur (`001` hingga `008`) yang dapat dijalankan secara otomatis melalui skrip `npm run migrate`.
* **Pencadangan Manual SQL DUMP:** Dukungan eksekusi skrip pencadangan manual periodik menggunakan utilitas `pg_dump` untuk menyimpan salinan cadangan (*offline backup*) skema dan isi data.
