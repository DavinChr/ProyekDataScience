# Kebijakan Keamanan (Security Policy)

## 1. Versi yang Didukung (Supported Versions)

Berikut adalah daftar versi sistem **MBG Bandung Dashboard** yang saat ini menerima pembaruan patch dan perbaikan keamanan:

| Versi | Status Dukungan | Catatan Rilis |
| :--- | :--- | :--- |
| **2.1.x (Terkini)** | :white_check_mark: Didukung Penuh | Hardening komprehensif (ExcelJS, non-root Docker, zero-leak CORS & secrets) |
| **2.0.x** | :white_check_mark: Patch Keamanan Kritis | Migrasi arsitektur V2 |
| **< 2.0** | :x: Tidak Didukung | Arsitektur legacy (segera upgrade) |

---

## 2. Arsitektur Pertahanan & Hardening yang Diterapkan

Sistem telah diaudit dan diperkuat terhadap 21 kategori kerentanan keamanan standar OWASP & industri:

1. **Autentikasi & Session Kriptografis Kuat**:
   - Algoritma hashing kata sandi menggunakan **Bcrypt dengan cost factor 12** (seluruh dukungan hashing SHA-256 unsalted telah dihapus).
   - Penegakan rotasi token JWT (*Refresh Token Rotation*) dan pembatalan sesi instan via *JTI Blacklist* di database saat logout.
   - Penegakan wajib ganti password awal (*First-Login Enforcement*) via middleware `requirePasswordSetup`.
2. **Kontrol Akses Berlapis (RBAC & Multi-Tenancy)**:
   - Validasi kepemilikan SPPG (*Ownership Check*) untuk mencegah manipulasi data antar kepala unit (IDOR mitigation).
   - Hak mutasi dan ekspor data sensitif (`/export/xlsx`) hanya diberikan kepada peran berotoritas (`Admin`, `Super Admin`, `Editor`).
3. **Pencegahan Injeksi & Sanitasi Berkas**:
   - Parameterized SQL query pada seluruh repository untuk menangkal SQL Injection.
   - Pustaka Excel rentan SheetJS (`xlsx`) telah digantikan oleh `exceljs`.
   - Pencegahan Formula Injection (`sanitizeFormula`) pada seluruh teks yang diekspor ke berkas Excel.
   - Proteksi Zip Bomb / Decompression Bomb DoS (`validateZipDecompressionLimit`) sebelum memproses buffer Excel.
4. **Isolasi Kontainer & Keamanan Jaringan (Docker Hardening)**:
   - Kontainer backend dan frontend dijalankan menggunakan **user non-root** (`USER node` dan `USER nginx`).
   - Port database PostgreSQL (5432) dan backend (3000) terisolasi secara privat dalam `mbg_network` dan **tidak diekspos langsung ke internet**.
   - Akses publik hanya melalui reverse proxy Nginx via port HTTP 80 dan HTTPS 443 berenkripsi TLS.
5. **Pencatatan Audit Trail Mutasi (Non-Repudiation)**:
   - Seluruh mutasi data utama (Create, Update, Delete, Bulk Delete, Reset Password) mencatat jejak audit ke tabel `audit_logs` (ID pengguna, timestamp, IP address, payload lama dan baru).

---

## 3. Pelaporan Kerentanan Keamanan (Reporting a Vulnerability)

Kami memprioritaskan keamanan data pangan dan privasi penerima manfaat sistem ini. Jika Anda menemukan indikasi celah keamanan:

> [!IMPORTANT]
> **Mohon untuk TIDAK mempublikasikan temuan ke GitHub Issue publik** guna melindungi data operasional.

Silakan kirimkan laporan rinci (*Responsible Disclosure*) ke tim teknis UNPAR:
- **Email**: `6182301015@student.unpar.ac.id`
- **Subjek**: `[SECURITY REPORT] MBG Bandung - <Judul Kerentanan>`
- **Format Laporan**:
  1. Deskripsi kerentanan dan potensi dampaknya (Severity / CVSS jika ada).
  2. Langkah-langkah reproduksi masalah (*Proof of Concept* yang aman).
  3. Komponen atau baris kode yang terdampak.
  4. Saran mitigasi atau remediasi.

Tim pengembang akan merespons dalam waktu **1x24 jam** dan memberikan jadwal rilis perbaikan patch keamanan.
