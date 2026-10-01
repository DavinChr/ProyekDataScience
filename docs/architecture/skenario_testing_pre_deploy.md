# 🧪 Skenario External Testing — MBG Bandung API
### Pre-Deploy Checklist · `mbg-bandung-api v2.1.0`

> **Target**: Semua skenario harus **PASS** sebelum deploy ke production.
> **Prasyarat**: Server berjalan di `BASE_URL` yang dituju (staging/production), DB terkoneksi, seed data dummy sudah ada.

---

## Glosarium Variabel

| Variabel | Keterangan |
|---|---|
| `BASE_URL` | URL server yang di-test (e.g. `https://api-staging.mbg-bandung.id`) |
| `ACCESS_TOKEN` | JWT Bearer yang diperoleh dari `/api/auth/login` |
| `REFRESH_TOKEN` | Refresh token yang disimpan di cookie `refresh_token` |
| `API_KEY` | API key (prefix `mbg_`) untuk integrasi eksternal |
| `USER_ID` | ID user yang digunakan dalam pengujian |

---

## Suite 1 · Health & Infrastruktur

> **Tujuan**: Memastikan server aktif dan infrastruktur dasar berjalan.

### TC-01 — Root endpoint merespons
```
GET BASE_URL/
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Expected Body** | `{ name: "MBG Bandung API Server", status: "running" }` |
| **Validasi** | Field `health` dan `version` ada di response |

### TC-02 — Health check liveness probe
```
GET BASE_URL/health
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Expected Body** | `{ status: "ok" }` |
| **Catatan** | Endpoint ini dipakai Docker/Load Balancer. Wajib `200`. |

### TC-03 — Versi aplikasi
```
GET BASE_URL/api/version
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Expected Body** | `{ version, environment, buildDate }` |
| **Validasi** | `environment` harus bernilai `"production"` |

### TC-04 — Metrics server
```
GET BASE_URL/api/metrics
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Validasi** | Field `uptime_seconds`, `memory`, `cpu` ada; `database: "connected"` |

### TC-05 — Route tidak dikenal mengembalikan 404
```
GET BASE_URL/api/endpoint-yang-tidak-ada
```
| | |
|---|---|
| **Expected Status** | `404 Not Found` |
| **Expected Body** | `{ error: "Not Found", message: "Rute ... tidak ditemukan" }` |

---

## Suite 2 · Autentikasi (`/api/auth`)

> **Tujuan**: Memastikan alur login, token refresh, dan logout berjalan benar.

### TC-10 — Login berhasil dengan akun valid
```
POST BASE_URL/api/auth/login
Content-Type: application/json

{ "username": "admin", "password": "changepass123" }
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Expected Body** | `{ accessToken, user: { id_user, username, role, ... } }` |
| **Validasi** | `accessToken` berbentuk JWT (3 segmen dipisah `.`); cookie `refresh_token` di-set |
| **Simpan** | `ACCESS_TOKEN = response.accessToken` |

### TC-11 — Login dengan password salah ditolak
```
POST BASE_URL/api/auth/login

{ "username": "admin", "password": "passwordsalah" }
```
| | |
|---|---|
| **Expected Status** | `401 Unauthorized` |
| **Expected Body** | Ada field `error` atau `message` |

### TC-12 — Akun non-aktif tidak bisa login
```
POST BASE_URL/api/auth/login

{ "username": "<nonaktif_user>", "password": "<password>" }
```
| | |
|---|---|
| **Expected Status** | `403 Forbidden` |

### TC-13 — Akun first-login: wajib ganti password
```
POST BASE_URL/api/auth/login

{ "username": "<user_baru_is_first_login_true>", "password": "<default_pw>" }
```
| | |
|---|---|
| **Expected Status** | `403 Forbidden` |
| **Expected Body** | `{ first_login: true, user_id: <ID> }` |
| **Validasi** | Tidak ada `accessToken` di response |

### TC-14 — Change password first-login
```
POST BASE_URL/api/auth/change-password

{ "user_id": USER_ID, "new_password": "PasswordBaru123!" }
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Lanjutan** | Login ulang dengan password baru harus berhasil (TC-10) |

### TC-15 — Refresh token menghasilkan access token baru
```
POST BASE_URL/api/auth/refresh
Cookie: refresh_token=<REFRESH_TOKEN>
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Expected Body** | `{ accessToken: <baru> }` |
| **Validasi** | Token baru berbeda dari token sebelumnya |

### TC-16 — GET /me mengembalikan profil user terautentikasi
```
GET BASE_URL/api/auth/me
Authorization: Bearer ACCESS_TOKEN
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Expected Body** | `{ id_user, username, role, ... }` |

### TC-17 — GET /me tanpa token ditolak
```
GET BASE_URL/api/auth/me
```
| | |
|---|---|
| **Expected Status** | `401 Unauthorized` |

### TC-18 — Logout membersihkan session
```
POST BASE_URL/api/auth/logout
Authorization: Bearer ACCESS_TOKEN
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Validasi** | Cookie `refresh_token` dihapus / di-clear |
| **Lanjutan** | Menggunakan `REFRESH_TOKEN` lama setelah logout harus gagal |

---

## Suite 3 · Otorisasi RBAC

> **Tujuan**: Memastikan setiap role hanya bisa mengakses endpoint yang diizinkan.

### Matriks Role

| Role | Login Credential | Ekspektasi |
|---|---|---|
| **Super Admin** | `superadmin / changepass123` | Semua akses |
| **Admin** | `admin / changepass123` | CRUD + Import |
| **Editor** | `editor / changepass123` | Create + Update (tanpa delete) |
| **Kepala** | `kepala / changepass123` | Read-only dashboard |
| **Guest** | `guest / changepass123` | Read-only terbatas |

### TC-20 — Guest tidak bisa membuat SPPG
```
POST BASE_URL/api/sppg
Authorization: Bearer <GUEST_TOKEN>

{ "nama_dapur": "...", ... }
```
| | |
|---|---|
| **Expected Status** | `403 Forbidden` |

### TC-21 — Editor tidak bisa menghapus SPPG
```
DELETE BASE_URL/api/sppg/1
Authorization: Bearer <EDITOR_TOKEN>
```
| | |
|---|---|
| **Expected Status** | `403 Forbidden` |

### TC-22 — Admin bisa bulk delete SPPG
```
DELETE BASE_URL/api/sppg/bulk
Authorization: Bearer <ADMIN_TOKEN>

{ "ids": [] }
```
| | |
|---|---|
| **Expected Status** | `200 OK` atau `400` (jika array kosong) — bukan `403` |

### TC-23 — Non-SuperAdmin tidak bisa akses user management
```
GET BASE_URL/api/users
Authorization: Bearer <ADMIN_TOKEN>
```
| | |
|---|---|
| **Expected Status** | `403 Forbidden` |

### TC-24 — Super Admin bisa akses user management
```
GET BASE_URL/api/users
Authorization: Bearer <SUPERADMIN_TOKEN>
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Validasi** | Response adalah array user |

### TC-25 — Non-Admin tidak bisa akses import endpoint
```
POST BASE_URL/api/import/excel
Authorization: Bearer <EDITOR_TOKEN>
```
| | |
|---|---|
| **Expected Status** | `403 Forbidden` |
| **Validasi** | Ditolak SEBELUM payload dibaca (tidak ada parsing file) |

---

## Suite 4 · Data Domain — SPPG & Sasaran

> **Tujuan**: CRUD SPPG dan sasaran berjalan benar dengan validasi data.

### TC-30 — GET semua SPPG (tanpa auth juga bisa — buka public)
```
GET BASE_URL/api/sppg
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Validasi** | Response array, item memiliki field wajib |

### TC-31 — Buat SPPG baru
```
POST BASE_URL/api/sppg
Authorization: Bearer <ADMIN_TOKEN>

{
  "nama_dapur": "Dapur Test Deploy",
  "kode_sppg": "TST-001",
  "id_kecamatan": 1,
  "id_kelurahan": 1
}
```
| | |
|---|---|
| **Expected Status** | `201 Created` |
| **Simpan** | `NEW_SPPG_ID = response.data.id` |

### TC-32 — Update SPPG yang baru dibuat
```
PUT BASE_URL/api/sppg/NEW_SPPG_ID
Authorization: Bearer <ADMIN_TOKEN>

{ "nama_dapur": "Dapur Test Deploy (Updated)" }
```
| | |
|---|---|
| **Expected Status** | `200 OK` |

### TC-33 — Soft delete SPPG
```
DELETE BASE_URL/api/sppg/NEW_SPPG_ID
Authorization: Bearer <ADMIN_TOKEN>
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Validasi** | Record tidak muncul lagi di GET (soft delete) |

### TC-34 — GET sertifikat SPPG
```
GET BASE_URL/api/sppg/1/sertifikat
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Validasi** | Field sertifikat ada di response |

---

## Suite 5 · Data Lokasi (Kecamatan, Kelurahan, Koperasi, Pasar, Buruan SAE)

### TC-40 — GET daftar kecamatan
```
GET BASE_URL/api/kecamatan
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Validasi** | Array tidak kosong, item memiliki `id_kecamatan` dan `nama` |

### TC-41 — GET daftar kelurahan
```
GET BASE_URL/api/kelurahan
```
| | |
|---|---|
| **Expected Status** | `200 OK` |

### TC-42 — CRUD Koperasi (Admin)
```
# Create
POST BASE_URL/api/koperasi
Authorization: Bearer <ADMIN_TOKEN>
{ "nama": "Koperasi Test Deploy", "id_kecamatan": 1, "id_kelurahan": 1 }
→ 201 Created, simpan id

# Update
PUT BASE_URL/api/koperasi/{id}
{ "nama": "Koperasi Test Deploy (Updated)" }
→ 200 OK

# Delete
DELETE BASE_URL/api/koperasi/{id}
→ 200 OK
```

### TC-43 — CRUD Pasar (Admin)
> Sama dengan TC-42 tapi endpoint `/pasar`

### TC-44 — CRUD Buruan SAE (Admin)
> Sama dengan TC-42 tapi endpoint `/buruan-sae`

---

## Suite 6 · Integrasi Eksternal (X-API-Key)

> **Tujuan**: Memverifikasi endpoint `/api/v1/integration/*` untuk mitra eksternal.

> [!IMPORTANT]
> Buat API key terlebih dahulu via Admin panel sebelum menjalankan suite ini.

### TC-50 — Request tanpa X-API-Key ditolak
```
GET BASE_URL/api/v1/integration/sppg
```
| | |
|---|---|
| **Expected Status** | `401 Unauthorized` |
| **Expected Body** | `{ error: { code: "UNAUTHORIZED" } }` |

### TC-51 — Request dengan key palsu ditolak
```
GET BASE_URL/api/v1/integration/sppg
X-API-Key: mbg_ini_key_palsu_1234567890abcdef
```
| | |
|---|---|
| **Expected Status** | `401 Unauthorized` |

### TC-52 — Request dengan key yang sudah di-revoke ditolak
```
GET BASE_URL/api/v1/integration/sppg
X-API-Key: <REVOKED_API_KEY>
```
| | |
|---|---|
| **Expected Status** | `403 Forbidden` |
| **Expected Body** | `{ error: { code: "FORBIDDEN" } }` |

### TC-53 — GET data SPPG via integrasi (valid key)
```
GET BASE_URL/api/v1/integration/sppg
X-API-Key: API_KEY
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Validasi** | `success: true`, `data` adalah array |
| **🔐 Security Check** | Field `nama_kepala`, `email_kepala`, `nohp_kepala` **TIDAK BOLEH ADA** di response |

### TC-54 — GET data Sekolah via integrasi
```
GET BASE_URL/api/v1/integration/sekolah
X-API-Key: API_KEY
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Validasi** | Item memiliki `id_sekolah`, `jumlah_porsi`, `sppg` |

### TC-55 — GET data Koperasi, Pasar, Buruan SAE via integrasi
```
GET BASE_URL/api/v1/integration/koperasi
GET BASE_URL/api/v1/integration/pasar
GET BASE_URL/api/v1/integration/buruan-sae
```
| | |
|---|---|
| **Expected Status** | `200 OK` untuk semua |
| **Validasi Buruan SAE** | Field `bahan_baku` ada di item |

### TC-56 — POST/DELETE pada endpoint integrasi DITOLAK (read-only)
```
POST BASE_URL/api/v1/integration/sppg
X-API-Key: API_KEY
{ "nama": "test" }
```
| | |
|---|---|
| **Expected Status** | `404` (rute tidak ada) |

### TC-57 — OpenAPI spec dapat diakses publik
```
GET BASE_URL/api/v1/integration/openapi.json
```
| | |
|---|---|
| **Expected Status** | `200 OK` (tanpa auth) |
| **Validasi** | `openapi: "3.0.3"`, paths `/sppg`, `/sekolah`, `/koperasi`, `/pasar`, `/buruan-sae` ada |
| **Header** | `Cache-Control: max-age=300` ada |

### TC-58 — Swagger UI dapat diakses publik
```
GET BASE_URL/api/v1/integration/docs/
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Validasi** | HTML memuat `swagger-ui` |

### TC-59 — Rate limit dokumentasi (max 30 req/menit)
> Kirim 35 request ke `/api/v1/integration/openapi.json` secara berurutan.

| | |
|---|---|
| **Expected** | Request ke-31 atau lebih mengembalikan `429 Too Many Requests` |
| **Expected Body** | `{ error: { code: "DOCS_RATE_LIMIT_EXCEEDED" } }` |
| **Isolasi** | Setelah terkena limit dokumentasi, `/api/v1/integration/sppg` (dengan valid key) tetap `200` |

---

## Suite 7 · Import & Export Data

### TC-60 — Download template Excel (publik)
```
GET BASE_URL/api/import/template
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Expected Header** | `Content-Type: application/vnd.openxmlformats...` |
| **Validasi** | File bisa di-download |

### TC-61 — Export data ke Excel (tanpa auth — buka publik)
```
GET BASE_URL/api/export/xlsx
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Expected Header** | `Content-Disposition: attachment; filename=...xlsx` |

### TC-62 — Import Excel berhasil (Admin)
```
POST BASE_URL/api/import/excel
Authorization: Bearer <ADMIN_TOKEN>
Content-Type: multipart/form-data

file=@Data_Import_Dummy.xlsx
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Validasi** | Response berisi ringkasan import (inserted, updated, errors) |

### TC-63 — Import Excel tanpa auth ditolak
```
POST BASE_URL/api/import/excel
Content-Type: multipart/form-data
file=@Data_Import_Dummy.xlsx
```
| | |
|---|---|
| **Expected Status** | `401` atau `403` |
| **Validasi** | Ditolak **sebelum** file dibaca (security header check order) |

### TC-64 — Lihat log import (Admin)
```
GET BASE_URL/api/import/logs
Authorization: Bearer <ADMIN_TOKEN>
```
| | |
|---|---|
| **Expected Status** | `200 OK` |

### TC-65 — Lihat statistik import (Admin)
```
GET BASE_URL/api/import/stats
Authorization: Bearer <ADMIN_TOKEN>
```
| | |
|---|---|
| **Expected Status** | `200 OK` |

---

## Suite 8 · Keamanan & Rate Limiting

> **Tujuan**: Validasi lapisan keamanan production-grade.

### TC-70 — Rate limit login (brute force protection)
> Kirim 10+ request login gagal berturut-turut ke `/api/auth/login`.

| | |
|---|---|
| **Expected** | Response `429 Too Many Requests` setelah melebihi batas |
| **Header** | `Retry-After` ada di response |

### TC-71 — Header keamanan Helmet terpasang
```
GET BASE_URL/health
```
| | |
|---|---|
| **Expected Headers** | `X-Content-Type-Options: nosniff` |
| | `X-Frame-Options: DENY` atau `SAMEORIGIN` |
| | `Strict-Transport-Security` (di production HTTPS) |
| | `Content-Security-Policy` ada |

### TC-72 — CORS: origin tidak diizinkan ditolak
```
GET BASE_URL/api/stats
Origin: https://situs-jahat.com
```
| | |
|---|---|
| **Expected** | Header `Access-Control-Allow-Origin` **tidak menyertakan** `https://situs-jahat.com` |

### TC-73 — CORS: origin resmi diizinkan
```
GET BASE_URL/api/stats
Origin: https://dashboard.mbg-bandung.id
```
| | |
|---|---|
| **Expected** | `Access-Control-Allow-Origin: https://dashboard.mbg-bandung.id` |

### TC-74 — SQL Injection tidak menghasilkan error detail
```
POST BASE_URL/api/auth/login

{ "username": "admin' OR '1'='1", "password": "x" }
```
| | |
|---|---|
| **Expected Status** | `401` atau `400` — bukan `500` |
| **Validasi** | Response tidak memuat stack trace atau detail SQL |

### TC-75 — Stack trace tersembunyi di production
> Trigger intentional error (misal endpoint metric palsu).

| | |
|---|---|
| **Expected** | Body hanya berisi `{ error: "Internal Server Error" }` |
| **Validasi** | Tidak ada field `stack` atau `detail` di production response |

### TC-76 — Payload besar ditolak (body limit 50MB)
```
POST BASE_URL/api/sppg
Authorization: Bearer <ADMIN_TOKEN>
Content-Type: application/json

<payload JSON lebih dari 50MB>
```
| | |
|---|---|
| **Expected Status** | `413 Payload Too Large` |

---

## Suite 9 · Dashboard & Audit

### TC-80 — GET statistik dashboard
```
GET BASE_URL/api/stats
Authorization: Bearer <ADMIN_TOKEN>
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Validasi** | Data agregat berisi counter SPPG, sekolah, dll. |

### TC-81 — GET relasi dashboard
```
GET BASE_URL/api/relations
Authorization: Bearer <ADMIN_TOKEN>
```
| | |
|---|---|
| **Expected Status** | `200 OK` |

### TC-82 — GET audit logs (Admin)
```
GET BASE_URL/api/audit/logs
Authorization: Bearer <ADMIN_TOKEN>
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Validasi** | Array log; setiap item memiliki `action`, `entity`, `timestamp` |

### TC-83 — GET audit stats (Admin)
```
GET BASE_URL/api/audit/stats
Authorization: Bearer <ADMIN_TOKEN>
```
| | |
|---|---|
| **Expected Status** | `200 OK` |

### TC-84 — Aksi CRUD terekam di audit log
> Buat satu SPPG baru → cek `/api/audit/logs` → pastikan ada entri `CREATE` untuk SPPG tersebut.

---

## Suite 10 · Manajemen API Key

### TC-90 — Buat API key baru (Admin)
```
POST BASE_URL/api/api-keys
Authorization: Bearer <ADMIN_TOKEN>

{ "label": "Deploy Test Key" }
```
| | |
|---|---|
| **Expected Status** | `201 Created` |
| **Validasi** | Response berisi `key` (prefix `mbg_`), `id`, `label` |
| **⚠️ Simpan** | Key hanya ditampilkan sekali |

### TC-91 — List API keys (Admin)
```
GET BASE_URL/api/api-keys
Authorization: Bearer <ADMIN_TOKEN>
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Validasi** | Key tidak ditampilkan dalam bentuk plain text (hanya masked/hash) |

### TC-92 — Revoke API key
```
POST BASE_URL/api/api-keys/{id}/revoke
Authorization: Bearer <ADMIN_TOKEN>
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Validasi** | Key yang di-revoke menghasilkan `403` saat dipakai (lihat TC-52) |

### TC-93 — Regenerate API key
```
POST BASE_URL/api/api-keys/{id}/regenerate
Authorization: Bearer <ADMIN_TOKEN>
```
| | |
|---|---|
| **Expected Status** | `200 OK` |
| **Validasi** | Key lama tidak bisa dipakai lagi, key baru berhasil |

---

## Ringkasan Test Coverage

```
Suite 1  · Health & Infrastruktur    → TC-01 s/d TC-05    (5 kasus)
Suite 2  · Autentikasi               → TC-10 s/d TC-18    (9 kasus)
Suite 3  · Otorisasi RBAC            → TC-20 s/d TC-25    (6 kasus)
Suite 4  · SPPG & Sasaran            → TC-30 s/d TC-34    (5 kasus)
Suite 5  · Data Lokasi               → TC-40 s/d TC-44    (5 kasus)
Suite 6  · Integrasi Eksternal       → TC-50 s/d TC-59   (10 kasus)
Suite 7  · Import & Export           → TC-60 s/d TC-65    (6 kasus)
Suite 8  · Keamanan & Rate Limit     → TC-70 s/d TC-76    (7 kasus)
Suite 9  · Dashboard & Audit         → TC-80 s/d TC-84    (5 kasus)
Suite 10 · Manajemen API Key         → TC-90 s/d TC-93    (4 kasus)
─────────────────────────────────────────────────────────────────
TOTAL                                                     62 kasus
```

---

## Cara Menjalankan Test Otomatis yang Sudah Ada

```powershell
# Dari direktori server/
cd server

# TC terkait auth
npm run test:auth

# TC terkait API Keys
npm run test:apikeys

# TC terkait integrasi eksternal (Suite 6)
npm run test:integration

# TC terkait import Excel
npm run test:excel
```

> [!TIP]
> Jalankan dalam urutan: `test:auth` → `test:apikeys` → `test:integration` → `test:excel`
> karena beberapa test bergantung pada seed data dari test sebelumnya.

---

## Kriteria Go/No-Go Deploy

| Status | Kriteria |
|---|---|
| ✅ **GO** | Semua 62 TC PASS, tidak ada TC kritis yang FAIL |
| ⚠️ **Conditional GO** | Max 2 TC non-kritis FAIL (bukan Suite 2, 3, 6, 8) |
| ❌ **NO-GO** | Satu saja TC kritis FAIL (Suite 2/3/6/8), atau TC-02 health check FAIL |

> **TC Kritis (wajib 100% PASS)**: TC-02, TC-10, TC-11, TC-17, TC-20, TC-23, TC-50, TC-51, TC-52, TC-53, TC-70, TC-72, TC-74, TC-75
