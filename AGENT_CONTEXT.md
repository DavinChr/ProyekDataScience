# AGENT CONTEXT & SYSTEM ARCHITECTURE DOCUMENTATION
> **Target Audience**: AI Coding Agents / LLM Assistants / Developers.
> **Project**: Sistem Informasi Spasial & Pemantauan Makan Bergizi Gratis (MBG) Kota Bandung (WebGIS MBG Bandung).
> **Workspace**: `ProyekDataScience` (Monorepo).

---

## 1. Executive Summary & Domain Concept

Sistem ini adalah platform WebGIS, MONEV (Monitoring & Evaluasi), dan manajemen rantai pasok logistik untuk program **Makan Bergizi Gratis (MBG)** di wilayah Kota Bandung.

### Terminologi Domain:
* **SPPG (Sentra Pelayanan Pemenuhan Gizi)**: Dapur umum terpusat yang memproduksi ribuan porsi makanan bergizi setiap hari. Memiliki waktu masak, waktu distribusi, armada kendaraan, dan kepala SPPG.
* **Sasaran**: Titik sekolah penerima distribusi makanan gratis (SD, SMP, SMA, SLB). Masing-masing sasaran terikat ke satu SPPG (`id_sppg`) dengan kuota porsi harian (`jumlahPorsi`).
* **Buruan SAE**: Program urban farming berbasis RW di Kota Bandung yang menyuplai bahan baku pangan segar (sayur, buah, ternak, ikan).
* **Pasar & Koperasi**: Titik penyedia pasokan bahan pangan cadangan/komersial di tingkat kelurahan/kecamatan.
* **FSVA (*Food Security and Vulnerability Atlas*)**: Peta komposit kerentanan pangan Kota Bandung per kelurahan/kecamatan.
* **BGN (Badan Gizi Nasional)**: Lembaga regulator yang menetapkan standar 14 indikator kelayakan operasional dapur SPPG.

---

## 2. Directory Structure & Monorepo Layout

```text
ProyekDataScience/
├── src/                               # FRONTEND APPLICATION (React 19 + Vite 7)
│   ├── api/                           # API fetch wrappers (auth, dashboard, map, masterData, sasaran, sppg, sppgReport)
│   │   └── apiClient.js               # Base fetch client, JWT Bearer interceptor, session guard
│   ├── assets/                        # SVGs & static images
│   ├── components/                    # Modular React UI components
│   │   ├── dashboard/                 # LaporanSPPGView.jsx (Daily menu & BGN checklist)
│   │   ├── FloatingInfoPanel.jsx      # Spatial details popup on map click
│   │   ├── ImportPreviewModal.jsx     # Excel upload validation preview modal
│   │   ├── MapSection.jsx             # Core WebGIS Map (MapLibre GL + Deck.gl ArcLayer)
│   │   ├── ProtectedRoute.jsx         # Client-side router guard
│   │   ├── RBACGuard.jsx              # Role-based access control visual guard
│   │   └── ToastNotification.jsx      # Global toast notification queue
│   ├── context/
│   │   ├── AuthContext.jsx            # User state, JWT storage, role permissions, active session
│   │   └── DataWarehouse.jsx          # Single Source of Truth state for all entities & spatial layers
│   ├── data/                          # Static analytics CSV datasets (fallback / DS models)
│   │   ├── fsva.csv                   # Kerentanan pangan
│   │   ├── jarak_optimal.csv          # TSP/VRP precalculated routes
│   │   ├── outlier_sekolah.csv        # Outlier sekolah & deviasi SLA
│   │   └── perbaikan_metrik.csv       # Metrik kapasitas & beban SPPG
│   ├── pages/                         # Main page views (AdminDashboard, AnalisisPage, ApiKeysPage, etc.)
│   ├── utils/                         # Client utilities (excelParser.js, komoditasKategori.js)
│   ├── App.jsx                        # Root React Router setup
│   └── main.jsx                       # React entry point
│
├── server/                            # BACKEND REST API (Node.js + Express.js)
│   ├── scripts/                       # DevOps & maintenance scripts (migrate.js, bootstrap-admin.js)
│   ├── src/
│   │   ├── config/                    # Configs: cors, env, helmet, logger (Winston), permissions, rateLimit
│   │   ├── constants/                 # Permissions constants, API paths
│   │   ├── controllers/               # Express Controllers (Auth, SPPG, Sasaran, Location, Import, etc.)
│   │   ├── database/
│   │   │   └── connection.js          # PostgreSQL pg.Pool instance & query helper
│   │   ├── middleware/                # authenticate, apiKeyAuth, errorHandler, rateLimit, roleResolver
│   │   ├── repositories/              # Pure SQL Query Layer (Native pg.Pool)
│   │   ├── routes/                    # Route endpoints definitions
│   │   ├── services/                  # Business logic services & Excel V2 engine
│   │   └── validators/                # Input validation logic
│   ├── storage/
│   │   └── database/
│   │       ├── migration/             # SQL migration files: 001_*.sql to 015_*.sql
│   │       └── schema/                # DDL.sql & DeleteTable.sql
│   ├── app.js                         # Express application setup
│   └── server.js                      # HTTP server listener (port 3000)
│
├── docs/                              # Project documentation (ADRs, architecture, SRS, UAT, Data Science)
├── docker-compose.yml                 # Multi-container orchestration (db, backend, frontend, certbot)
├── Dockerfile                         # Frontend production build (Node -> Nginx Alpine)
└── package.json                       # Frontend dependencies & root scripts
```


---

## 3. Technology Stack & Key Dependencies

### Frontend:
* **React 19 (`^19.2.0`)** & **React DOM 19**
* **Vite 7 (`^7.3.1`)** with `@tailwindcss/vite` & Tailwind CSS 4
* **React Router DOM 7 (`^7.0.0`)**
* **MapLibre GL (`^4.7.1` / `^6.15.0`)** + **React Map GL (`^8.1.3`)**
* **Deck.gl (`^8.9.36`)**: `ArcLayer`, `ScatterplotLayer`, `IconLayer` for 3D vector paths.
* **Turf.js (`^7.3.4`)**: Spatial distance, bounding box, spatial point calculations.
* **Recharts (`^3.8.1`)**: Bar charts, scatter plots, pie charts.
* **ExcelJS (`^4.4.0`)** & **Papaparse (`^5.5.3`)**: In-browser preview & parsing of spreadsheets and CSVs.

### Backend:
* **Node.js (>= 18.x)** with ECMAScript CommonJS / ESM support.
* **Express.js (`^4.18.2`)**
* **pg (`^8.11.3`)**: Native PostgreSQL driver with connection pooling.
* **jsonwebtoken (`^9.0.3`)**: Token JWT signing and validation.
* **bcrypt (`^5.1.1`)**: Password hashing (salt rounds: 10).
* **exceljs (`^4.4.0`)**: Multi-sheet reading & writing, merged-cell traversal.
* **helmet (`^8.2.0`)**, **cors (`^2.8.5`)**, **express-rate-limit (`^8.5.2`)**.
* **multer (`^1.4.5-lts.1`)**: Multipart form data parser for media & Excel uploads.
* **winston**: Structured JSON & console logging.

### Database:
* **PostgreSQL 17** (or 15+) containerized.
* Coordinates stored as `NUMERIC(12, 8)` (Latitude & Longitude). PostGIS compatible.

---

## 4. Database Schema & Architecture

Migration engine (`server/scripts/migrate.js`) executes migrations inside database transactions (`BEGIN ... COMMIT / ROLLBACK`) and tracks executed files in `schema_migrations`.

### Table Summary:
1. `roles`: Role definitions (`Super Admin`, `Admin`, `Editor`, `Kepala SPPG`, `Guest`).
2. `users`: Credentials, `id_role`, `is_first_login` (BOOLEAN), `isActive`.
3. `token_blacklist`: Revoked JWT `jti` tokens on logout with expiry timestamps.
4. `kecamatan` & `kelurahan`: Administrative boundaries of Kota Bandung.
5. `sppg`: Central kitchens (`nama`, `nama_kepala`, `nama_yayasan`, `email_kepala`, `nohp_kepala`, `alamat`, `latitude`, `longitude`, `waktu_masak`, `waktu_mulai_distribusi`, `waktu_selesai_distribusi`, `id_user`, `id_kelurahan`, `isActive`).
6. `sasaran`: Recipient schools (`nama`, `alamat`, `latitude`, `longitude`, `jumlahPorsi`, `tanggal_pemberian`, `id_sppg`, `id_kelurahan`, `isActive`).
7. `buruan_sae`: Urban farming locations (`nama`, `alamat`, `latitude`, `longitude`, `id_kelurahan`, `isActive`).
8. `bahan_baku`: Master commodity types & categories.
9. `buruan_sae_bahan_baku`: Many-to-Many junction table (`id_buruan`, `id_bahan`, `produksi_rata2`).
10. `pasar` & `koperasi`: Food suppliers (`nama`, `alamat`, `latitude`, `longitude`, `id_kelurahan`, `isActive`).
11. `sppg_daily_reports`: Daily menu report per SPPG (`sppg_id`, `date`, `menu_name`, `portions_sent`, `photo_url`, `video_url`, `distribution_time`). Unique constraint on `(sppg_id, date)`.
12. `sppg_operational_checklist`: 14 BGN indicators checklist (`sppg_id` UNIQUE, `total_score`, `fulfilled_count`, `recommendation`, `is_verified`, `checklist_data` JSONB).
13. `audit_logs`: Entity change logging (`user_id`, `action`, `entity_name`, `entity_id`, `old_values` JSONB, `new_values` JSONB, `ip_address`, `user_agent`).
14. `system_backups`: Database snapshot backups stored as JSONB (`backup_name`, `tables_data` JSONB, `created_by`, `created_at`).
15. `api_keys`: Machine-to-Machine API tokens (`key_prefix`, `key_hash` HMAC-SHA256, `name`, `is_active`, `expires_at`, `rate_limit_per_minute`).

---

## 5. Backend Architecture & Patterns

The backend strictly follows the **Layered Clean Architecture (Controller - Service - Repository)**:

```text
HTTP Request
     │
[Middlewares] (requestId -> helmet -> cors -> generalLimiter -> authenticate -> roleResolver)
     │
[Routes] (`server/src/routes/*.routes.js`)
     │
[Controllers] (`server/src/controllers/*.js`)
  - Validates request body, params, query.
  - Returns standard response JSON format: { success: true, data: ..., message: ..., meta: ... }.
     │
[Services] (`server/src/services/*.js`)
  - Implements business logic, transaction boundaries, Excel processing algorithms.
     │
[Repositories] (`server/src/repositories/*.js`)
  - Pure SQL queries using parameterized placeholders ($1, $2, ...).
  - No ORM. Uses connection.query() via PostgreSQL connection pool (pg.Pool).
     │
[PostgreSQL Database]
```

### Authentication & Authorization (RBAC):
* **JWT Access Token**: Sent in HTTP header `Authorization: Bearer <token>`. Expires in 15 minutes.
* **Refresh Token**: Stored in HTTP-only cookie or local storage, refreshed at `/api/auth/refresh`. Expires in 7 days.
* **RBAC Roles**:
  * `Super Admin`: Full system privileges, User Management, API Keys, Snapshot Restore, Database CRUD.
  * `Admin`: Full CRUD, Export, Import, API Keys, Daily Reports, Checklist verification.
  * `Editor`: Full CRUD & Export/Import.
  * `Kepala SPPG`: Can ONLY view assigned SPPG, edit assigned SPPG profile, submit Daily Menu Reports & Operational Checklist. Enforced by middleware `requireSPPGOwnership`.
  * `Guest`: Read-only access.
* **First Login Enforcement**: Users created by Admin have `is_first_login = true`. Middleware `requirePasswordSetup` intercepts all operational endpoints and forces a redirect to password change.
* **Multi-Factor Authentication (MFA / 2FA)**:
  * Berbasis RFC 6238 TOTP (Google Authenticator, Microsoft Authenticator) & recovery codes cadangan.
  * Secret dienkripsi at rest menggunakan AES-256-GCM (`MFA_ENCRYPTION_KEY`). Recovery code di-hash dengan SHA-256.
  * Alur login 2 langkah: jika `mfa_enabled = true`, login awal mengembalikan token sesi `mfa_session_token` (5 menit). Token akses JWT penuh baru diterbitkan setelah verifikasi `/api/auth/mfa/verify` atau `/api/auth/mfa/recover`.
  * Proteksi brute force per user (maksimal 5 kesalahan / 15 menit) via tabel `mfa_attempts` dan rate limiter per IP `mfaLimiter`.


---

## 6. Frontend Architecture & State Flow

### Global Context:
1. **`AuthContext.jsx`**:
   * Manages `user` object in `localStorage` (`mbg_user`) and token (`mbg_token`).
   * Provides `can(permission)`, `isAdmin`, `isKepala`, `login()`, `logout()`.
   * Dispatches custom window events: `mbg:session-expired`, `mbg:user-updated`.
2. **`DataWarehouse.jsx`**:
   * **Single Source of Truth** for the entire frontend application.
   * Loads core entities from backend: `sppgData`, `sekolahData`, `relationsData`, `buruanSaeData`, `pasarData`, `koperasiData`.
   * Integrates static CSV analytics models (`perbaikan_metrik.csv`, `outlier_sekolah.csv`, `jarak_optimal.csv`, `fsva.csv`).
   * Provides optimistic and atomic mutations (`addSPPG`, `updateSPPG`, `deleteSPPG`, etc.) and triggers `refetch()`.
   * Manages active toast notifications queue (`toasts`, `addToast`, `removeToast`).

### WebGIS & Spatial Rendering (`MapSection.jsx`):
* Uses MapLibre GL for base map tiles (CartoDB Positron / Dark Matter / Voyager).
* Overlays `DeckGL` layers:
  * `ArcLayer`: Renders 3D arcs connecting SPPG coordinates to assigned recipient school coordinates. Color coding represents capacity load.
  * `ScatterplotLayer` & `IconLayer`: Markers for SPPG (kitchen icon/circle), Sekolah (school icon), Buruan SAE (leaf), Pasar (cart), Koperasi (building).
* Clicking any marker sets `selectedEntity` in `DataWarehouse`, opening `FloatingInfoPanel.jsx`.

### Excel Merged-Cell Import Engine (V2/V3):
* Government Excel files contain merged cells (1 SPPG row spans multiple school rows).
* Handled in frontend preview by `src/utils/excelParser.js` and in backend by `server/src/lib/excel/reader.js`.
* Resolves slave cell coordinates to parent master cell values.
* Transactional database insert: If any validation rule fails, the entire batch is aborted.
* Export endpoint `/api/export` produces official 4-sheet workbook (`Distribusi`, `Buruan_Sae`, `Pasar`, `Koperasi`) + 1 hidden `Metadata` sheet.


---

## 7. Machine-to-Machine Integration API (V1)

Designed for third-party municipal or institutional IT integrations.
* **Authentication**: Header `X-API-Key: mbg_<prefix>_<secret>`.
* **Verification**: Key secret is hashed via HMAC-SHA256 using `process.env.API_KEY_HMAC_SECRET`.
* **Endpoints**:
  * `GET /api/v1/integration/sppg` (query: `?aktif=true`)
  * `GET /api/v1/integration/sekolah` (query: `?aktif=true&id_sppg=...`)
  * `GET /api/v1/integration/buruan-sae`
  * `GET /api/v1/integration/pasar`
  * `GET /api/v1/integration/koperasi`
* **Rate Limiting**: Strictly limited per API key via `integrationLimiter`.

---

## 8. Data Science & Spatial Analytics Logic

Implemented in `src/pages/AnalisisPage.jsx` and `src/data/*.csv`:
1. **Vehicle Routing Problem (VRP / CVRP)**:
   * Optimized sequence of school drop-offs minimizing distance (KM) and travel time under traffic congestion index.
2. **Kitchen Load & Capacity Outlier Detection**:
   * **Parametric ($\mu \pm 1\sigma$)**: Mean ($\mu = 1738.93$ portions), Standard Deviation ($\sigma = 695.44$). Thresholds: Underload ($< 1043$ portions), Overload ($> 2434$ portions).
   * **Non-Parametric (IQR)**: Q1 (1226 portions), Median (1734 portions), Q3 (2148 portions), IQR = 922. Thresholds: Underload ($< 900$), Overload ($> 2800$).
3. **Blank Spot Detection**:
   * Computes ratio of recipient schools / portions against available active SPPGs per district (Kecamatan). Highlights unserved or underserved zones.

---

## 9. Critical Rules & Gotchas for AI Coding Agents

When developing or modifying this codebase, you MUST adhere to the following principles:

1. **NO ORM**: Do not introduce Prisma, TypeORM, or Sequelize. All database queries must be pure parameterized native SQL using `db.query('SELECT ... WHERE id = $1', [id])` inside the `repositories/` layer.
2. **Never Break Merged-Cell Excel Compatibility**:
   * Any change to `excel.js` or `reader.js` must support merged cells. SPPG header cells will be `null` on row index $> 1$ of a merge range unless normalized.
3. **Bounding Box Validation Kota Bandung**:
   * Coordinates must fall within: `Latitude: -7.05 to -6.80`, `Longitude: 107.50 to 107.75`. Warn or reject out-of-bounds coordinates.
4. **Z-Index Modal Overlays**:
   * Always use React `createPortal(..., document.body)` with `z-[9999]` for modals and dialogs in `AdminDashboard.jsx`, `UserManagementPage.jsx`, etc., to avoid being clipped by sticky table headers or WebGL canvas.
5. **Kepala SPPG Data Isolation**:
   * Never expose records of other SPPGs to a user with role `Kepala SPPG`. Always filter by `user.id_sppg` or verify ownership in backend controllers.
6. **Buruan SAE Composite Uniqueness**:
   * Buruan SAE uniqueness is enforced by composite index on `(nama, alamat, id_kelurahan, id_kecamatan)`. Updating or inserting must respect this constraint.
7. **Database Migration Standard**:
   * Never modify existing migration files (`001` to `015`). Always create a new file `016_<name>.sql` in `server/storage/database/migration/` and run `npm run migrate`.
8. **Always Run Parameterized Queries**:
   * Never concatenate raw user input into SQL strings (`SQL Injection Prevention`). Use parameterized variables `$1, $2, ...` or array operators `ANY($1::int[])`.

---

## 10. Development & Deployment Commands

### Local Development:
```bash
# 1. Install dependencies
npm install
cd server && npm install && cd ..

# 2. Configure environment
cp .env.example .env
cp server/.env.example server/.env

# 3. Run database migrations
cd server && npm run migrate && cd ..

# 4. Start full-stack local server (Vite on 5173 + Express on 3000)
npm run dev:full
```

### Production Docker Stack:
```bash
# Build and run containers (Postgres 17, Node 20 Backend, Nginx Alpine Frontend, Certbot)
docker compose up -d --build
```

