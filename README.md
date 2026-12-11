# Sistem Informasi Spasial & Pemantauan MBG Kota Bandung

Platform berbasis web untuk pemetaan spasial, pemantauan distribusi pangan, dan integrasi data Satuan Pelayanan Pemenuhan Gizi (SPPG) serta Sekolah Sasaran Program Makan Bergizi Gratis (MBG) Pemerintah Kota Bandung.

`v3.4.1` · `React 19` · `Express 4` · `PostgreSQL 17` · `Docker`

---

## Arsitektur Layanan

| Layanan | Teknologi | Peran |
|---|---|---|
| **Frontend SPA** | React 19, Vite 7, MapLibre GL 6, Recharts, Tailwind CSS | Peta interaktif, dashboard analitik, manajemen master data, portal dokumentasi API |
| **Backend API** | Node.js 22, Express 4, JWT, Bcrypt, ExcelJS, Helmet | REST API, RBAC, MFA TOTP, audit trail, bulk import/export Excel, External Integration API |
| **Basis Data** | PostgreSQL 17 | Penyimpanan relasional, GeoJSON wilayah, backup snapshot JSONB, `token_blacklist` |
| **Logistik Engine** | Python, Streamlit | Modul optimasi rute & penugasan (CVRPTW & CPMP) di `/logistik/` |
| **Reverse Proxy** | Nginx Alpine | Terminasi TLS, security headers, rate limiting, routing `/api/` dan `/logistik/` |

---

## Kapabilitas Utama

- **Visualisasi Spasial Interaktif** — Peta berbasis MapLibre GL & OpenStreetMap dengan layer SPPG, Sekolah Sasaran, Buruan SAE, Pasar, Koperasi, serta choropleth kerentanan pangan (FSVA) per kelurahan/kecamatan.
- **Dashboard Analitik & Matriks** — Ringkasan real-time jumlah SPPG, sekolah penerima manfaat, porsi harian, dan rasio cakupan wilayah.
- **Autentikasi, MFA & RBAC** — JWT Access/Refresh Token dengan `token_blacklist`, TOTP Multi-Factor Authentication + recovery codes terenkripsi AES-256-GCM, serta 5 tingkat peran (`Super Admin`, `Admin`, `Editor`, `Kepala SPPG`, `Guest`).
- **External Integration API (OpenAPI 3.0.3)** — Endpoint read-only terpisah (`/api/v1/integration/*`) dengan autentikasi `X-API-Key` (HMAC-SHA256), penyaringan data kontak pribadi, rate limit terisolasi, dan portal dokumentasi `/API-documentation` yang terproteksi RBAC Admin & Super Admin.
- **Engine Import/Export Excel & Audit Trail** — Parsing file `.xlsx` berformat *merged-cell*, validasi bertingkat, proteksi CSV formula injection, serta pencatatan riwayat perubahan data dan backup/restore ke PostgreSQL.

---

## Panduan Memulai

### Prasyarat

- Node.js `v18+` (atau Docker & Docker Compose)
- PostgreSQL `15+` (lokal atau terkelola)

### Instalasi Lokal

```bash
git clone https://github.com/DavinChr/ProyekDataScience.git
cd ProyekDataScience

npm install
cd server && npm install && cd ..
```

Salin berkas konfigurasi environment:

```bash
cp .env.example .env
cp server/.env.example server/.env
```

Atur variabel wajib pada `server/.env` (`DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `API_KEY_HMAC_SECRET`, `MFA_ENCRYPTION_KEY`, `ALLOWED_ORIGINS`), lalu jalankan migrasi dan server pengembangan:

```bash
cd server && npm run migrate && cd ..
npm run dev:full
```

Aplikasi frontend berjalan di `http://localhost:5173` dan API di `http://localhost:3000`.

### Menjalankan via Docker Compose

```bash
docker compose up -d --build
```

---

## Pengujian & Verifikasi

```bash
# Backend unit & security test suite
cd server && npm test

# Backend integration test (membutuhkan koneksi PostgreSQL aktif)
cd server && npm run test:integration && npm run test:apikeys

# Frontend lint & production build
npx eslint src/
npm run build
```

---

## Dokumentasi Teknis (`docs/`)

| Dokumen | Cakupan |
|---|---|
| [Executive Summary](docs/1_Executive_Summary.md) | Latar belakang, sasaran, dan ringkasan sistem MBG Bandung |
| [Architecture & Database](docs/2_Architecture_and_Database.md) | Arsitektur sistem, skema DDL PostgreSQL, dan ERD |
| [System Requirement Specification](docs/3_System_Requirement_Specification.md) | Spesifikasi kebutuhan fungsional dan non-fungsional |
| [Dokumentasi Teknis Sistem](docs/4_Dokumentasi_Teknis_Sistem.md) | Referensi teknis lengkap: struktur kode, keamanan, deployment, pemeliharaan |
| [API Documentation](docs/4_API_Documentation.md) | Referensi endpoint REST API |
| [Installation & Deployment Guide](docs/5_Installation_and_Deployment.md) | Panduan instalasi lokal dan deployment produksi |
| [Manual Book](docs/6_Manual_Book.md) | Panduan operasional untuk pengguna dan administrator |
| [Test Case Quality Summary](docs/7_Test_Case_Quality_Summary.md) | Ringkasan pengujian kualitas dan skenario uji |
| [Technical Design & Risk Analysis](docs/8_Technical_Design_and_Risk_Analysis.md) | Analisis risiko teknis dan mitigasi |
| [Data Science & Analytics Report](docs/9_Data_Science_and_Analytics_Report.md) | Laporan analitik spasial dan pemodelan FSVA |

---

## Riwayat Versi

### v3.4.1 — Perbaikan Bug & Penguatan Dokumentasi API (11 Desember 2026)

- **RBAC Dokumentasi OpenAPI (Resolusi Temuan ITSA B.1)**: Menutup akses publik pada `/api/v1/integration/openapi.json` dan `/api/v1/integration/docs` menggunakan guard `[docsLimiter, requireAdminOnly, requirePasswordSetup]` serta header `Cache-Control: private, no-store`.
- **Portal Dokumentasi Internal (`/API-documentation`)**: Halaman eksplorasi OpenAPI 3.0.3 dan sandbox uji endpoint khusus Admin & Super Admin di Frontend SPA.
- **Perbaikan Bug UI & Refactor**:
  - Fallback `copyText()` aman untuk origin HTTP non-TLS saat menyalin API Key, URL endpoint, atau perintah cURL.
  - Pewarnaan status error (`4xx`/`5xx`) pada hasil eksekusi sandbox di `ApiDocumentationPage`.
  - Deduplikasi modal portal pada `ApiKeysPage`, penghapusan fallback dead route, dan perbaikan typo deskripsi `openapi.js`.

### v3.4.0 — Hardening Keamanan, MFA & Integrasi Eksternal

- Implementasi Multi-Factor Authentication (TOTP + recovery codes), External Integration API (`X-API-Key` HMAC-SHA256), CORS hardening untuk `sigma-mbg.bandung.go.id`, serta modul optimasi logistik.

### v2.1.0 — Stabilisasi Produksi & Engine Excel V3.0

- Perbaikan persistensi field SPPG/Sasaran/Buruan SAE, template export/import Excel V3.0, bulk soft-delete terparameterisasi, penyimpanan backup JSONB di PostgreSQL, dan portal modal berbasis `createPortal`.

### v2.0.0 — Rilis Produksi Awal

- Peta interaktif spasial Kota Bandung, CRUD data lokasi, import/export Excel, RBAC, dan backup/restore.

---

Hak Cipta © 2026 Tim Proyek Data Science UNPAR - MBG Kota Bandung · Dikembangkan untuk mendukung Program Makan Bergizi Gratis (MBG) Pemerintah Kota Bandung.
