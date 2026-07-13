# 2. Arsitektur & Database

Dokumen ini menjelaskan arsitektur teknis sistem MBG Bandung Dashboard, struktur diagram relasi entitas (ERD), dan logika bisnis inti yang berjalan di belakang layar.

## 2.1 Arsitektur Sistem

Sistem ini menggunakan arsitektur **Client-Server** standar dengan pola komunikasi berbasis RESTful API. Pendekatan ini memungkinkan pemisahan (decoupling) yang jelas antara antarmuka pengguna (Frontend) dan logika bisnis (Backend).

```mermaid
graph TD
    %% Client Side
    subgraph Client [Frontend / WebGIS]
        UI[React.js UI]
        Map[MapLibre & deck.gl]
        Store[Context API / Hooks]
        UI <--> Store
        Store <--> Map
    end

    %% Network
    Client -- "HTTP/HTTPS (REST API)" --> Backend

    %% Server Side
    subgraph Backend [Backend / Express.js]
        Routes[API Routes]
        Controllers[Controllers]
        Services[Business Logic / Repositories]
        Routes --> Controllers
        Controllers --> Services
    end

    %% Database
    Backend -- "Native PG Client (TCP: 5432)" --> Database

    %% External
    subgraph Infrastructure [Data Infrastructure]
        Database[(Supabase PostgreSQL)]
    end
```

**Alur Data Utama:**
1. Pengguna berinteraksi dengan peta interaktif atau form input di antarmuka React.
2. HTTP Request (GET/POST/PUT/DELETE) dikirimkan melalui library fetch/axios. Request ini dilindungi oleh header `Authorization: Bearer <token>`.
3. Express.js di server memvalidasi token JWT dan Rate Limit.
4. Controller meneruskan instruksi ke Repository Layer untuk menjalankan *query* ke PostgreSQL.
5. Hasil kembalian (berupa format JSON) dikirimkan kembali ke Frontend untuk dirender di peta (sebagai layer spasial GeoJSON) atau dalam bentuk tabel.

---

## 2.2 Struktur Database (Entity Relationship Diagram)

Berdasarkan skema `DDL.sql`, struktur data utama berpusat pada entitas **SPPG** (Sentra Pengolahan Pangan Gizi) dan **Sasaran** (Sekolah/Penerima Makanan). Entitas seperti **Buruan Sae**, **Pasar**, dan **Bahan Baku** bersifat sebagai pendukung pasokan logistik.

```mermaid
erDiagram
    %% Core Entities
    SPPG ||--o{ SASARAN : "mendistribusikan ke"
    SPPG ||--o{ KENDARAAN : "memiliki"
    SPPG }o--o{ BAHAN_BAKU : "kebutuhan"
    BURUAN_SAE }o--o{ BAHAN_BAKU : "memproduksi"
    
    USERS ||--o{ SPPG : "mengelola"
    ROLES ||--o{ USERS : "memiliki hak akses"

    %% Spatial Context
    KECAMATAN ||--o{ KELURAHAN : "terdiri dari"
    KELURAHAN ||--o{ SPPG : "berlokasi di"
    KELURAHAN ||--o{ SASARAN : "berlokasi di"
    KELURAHAN ||--o{ BURUAN_SAE : "berlokasi di"
    KELURAHAN ||--o{ PASAR : "berlokasi di"
    LOKASI ||--o{ SASARAN : "kategori"

    %% Entity Details
    SPPG {
        int id_sppg PK
        int id_user FK
        int id_kelurahan FK
        string nama
        string alamat
        float latitude
        float longitude
        time waktu_masak
    }

    SASARAN {
        int id_sasaran PK
        int id_sppg FK
        int id_lokasi FK
        string nama
        string alamat
        float latitude
        float longitude
        int jumlahPorsi
    }

    BURUAN_SAE {
        int id_buruan PK
        int id_kelurahan FK
        string nama
        float latitude
        float longitude
    }

    PASAR {
        int id_pasar PK
        int id_kelurahan FK
        string nama
        float latitude
        float longitude
    }
```

### Penjelasan Entitas Utama:
1.  **SPPG (Core):** Bertindak sebagai "Dapur Umum". SPPG memegang data geospasial lokasi dapur, waktu masak, serta jadwal distribusi logistik.
2.  **Sasaran (Core):** Mewakili titik penerima makanan. Sasaran terikat secara rasional (Foreign Key `id_sppg`) dengan SPPG yang bertanggung jawab mendistribusikan porsi makanan kepadanya.
3.  **Buruan Sae & Pasar (Pendukung):** Berfungsi sebagai infrastruktur ketahanan pangan. Data koordinat mereka penting diplot di peta untuk melihat kedekatannya secara spasial (radius) dengan SPPG.

---

## 2.3 Core Business Logic

Aplikasi berfokus pada **Manajemen Spasial dan Operasional Logistik Makanan**:
1.  **Pemetaan Relasi Spasial (Mapping):** Sistem memetakan hubungan "*One SPPG to Many Sasaran*". Di antarmuka deck.gl, titik koordinat dari SPPG ditarik garis lurus (ArcLayer / LineLayer) menuju titik koordinat Sasaran untuk memvisualisasikan jalur distribusi.
2.  **Kalkulasi Distribusi:** SPPG mencatat `waktu_masak`, `waktu_mulai_distribusi`, dan `waktu_selesai_distribusi` untuk memastikan SLAs (Service Level Agreements) terpenuhi. Setiap Sasaran mencatat `jumlahPorsi` yang memungkinkan kalkulasi agregat beban yang harus ditanggung sebuah SPPG (atau kapasitas Kendaraan).
3.  **Audit Trail / History Logging:** Perubahan krusial pada tabel `SPPG` dan `Sasaran` secara otomatis memicu pencatatan (*trigger* / logika *controller*) ke dalam tabel `log_sppg` dan `log_sasaran` guna memenuhi syarat kepatuhan MONEV.

---

## 2.4 Keamanan & Autentikasi

*   **Autentikasi (JWT):** Backend menggunakan **JWT (JSON Web Token)**. Modul *Middleware* `verifyToken` akan memastikan validitas *request* ke *endpoint* krusial.
*   **Keamanan Kata Sandi & First-Login:** Tabel `users` menyimpan *password* ter-hash (`bcrypt`). Untuk akun baru yang didaftarkan sistem, wajib melalui alur *First-Login* di mana user di-force mengganti password sebelum bisa mengakses endpoint lain (via middleware `requirePasswordSetup`).
*   **Role-Based Access Control (RBAC):** Akses dibedakan secara ketat berdasarkan Role (dengan akun *dummy* default password `changepass123`):
    *   **Super Admin** (`superadmin`) & **Admin** (`admin`): Akses CRUD penuh + operasi sistem level tinggi (contoh: Import Excel Massal via `requireAdminOnly`).
    *   **Editor** (`editor`): Akses CRUD standar, namun tidak bisa melakukan import sistemik.
    *   **Kepala SPPG** (`kepala`): Akses Read & Update (Manajerial Terbatas).
    *   **Guest** (`guest`): Akses Read-Only (Hanya melihat data).
*   **Proteksi HTTP (Security Headers):** Server menggunakan **`helmet.js`** untuk mencegah serangan XSS maupun *Clickjacking*.
*   **Proteksi Trafik (Rate Limiting):** Menggunakan `express-rate-limit` secara global untuk menghindari *brute force*.

---

## 2.5 Integrasi Eksternal

*   **Database Cloud:** Menggunakan **Supabase** (PostgreSQL-as-a-Service) yang terkoneksi secara native (koneksi langsung di *port* 5432) dengan backend Node.js (`pg.Pool`).
*   **Geospatial / Pemetaan:** Bagian *frontend* mengintegrasikan **MapLibre GL** dan **deck.gl**. Integrasi ini memungkinkan render peta tiga dimensi yang ringan dan pemrosesan ribuan titik koordinat *real-time* di *browser*.

---

## 2.6 Penanganan Kesalahan (Error Handling)

Backend mengadopsi mekanisme *Global Error Handling Middleware* yang berorientasi ramah operasional:
1.  **Pencatatan Berbasis ID (Request ID):** Setiap *request* masuk disuntikkan UUID. Jika terjadi pengecualian (*Exception*), log *error* di server akan dicatat dengan menyertakan `request_id`.
2.  **Abstraksi Pesan Kesalahan:** Respon kepada pengguna (klien) disederhanakan dengan pesan statis (misal: `"Internal Server Error"`). *Stack trace* disembunyikan dari klien di *environment production* (`NODE_ENV=production`) untuk mencegah *information leakage* (kebocoran spesifikasi *server*).
