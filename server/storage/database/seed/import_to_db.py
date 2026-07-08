# -*- coding: utf-8 -*-
"""
=============================================================================
IMPORT DATA EXCEL -> PostgreSQL
=============================================================================
Membaca file Excel (dengan merged cells) dan memasukkan data ke database
PostgreSQL.

File yang diproses:
  1. Data/Database SPPG Kota Bandung Kirim Unpar (1).xlsx
     - Sheet 'Copy of SPPG Ops Kota Bandung ('  -> tabel sppg & sasaran
     - Sheet 'SPPG Ops (Monev)dan(SLHS)'         -> tabel sertifikat & sppg_sertifikat
  2. Data/Data Pendukung.xlsx
     - Sheet 'Pasar Tradisional'                  -> tabel pasar
     - Sheet 'Buruan SAE'                         -> tabel buruan_sae (kosong, dilewati)
     - Sheet 'Koperasi Merah Putih'               -> (tidak ada tabel, dilewati)

Aturan warna baris:
  - MERAH (FFFF0000) → isActive = FALSE (tidak beroperasi)
  - Warna lain / tidak berwarna → isActive = TRUE

Cara pakai:
  1. Install dependensi (jika belum):
        pip install openpyxl psycopg2-binary
  2. Sesuaikan variabel di blok CONFIG di bawah.
  3. Jalankan:
        python import_to_db.py
=============================================================================
"""

import sys
import re
import io
import hashlib
import openpyxl
import psycopg2
from datetime import datetime

# Fix encoding untuk Windows console (CP1252 tidak support emoji/arrow)
if sys.stdout.encoding and sys.stdout.encoding.lower() in ('cp1252', 'ascii'):
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

# ===========================================================================
# CONFIG – Sesuaikan dengan koneksi database Anda
# ===========================================================================
DB_CONFIG = {
    "host":     "localhost",
    "port":     5432,
    "dbname":   "mbg_bandung",   # ← nama database
    "user":     "postgres",      # ← username
    "password": "postgres",      # ← password (ganti jika berbeda)
}

EXCEL_SPPG      = r"Data\Database SPPG Kota Bandung Kirim Unpar (1).xlsx"
EXCEL_PENDUKUNG = r"Data\Data Pendukung.xlsx"

SHEET_SPPG   = "Copy of SPPG Ops Kota Bandung ("
SHEET_MONEV  = "SPPG Ops (Monev)dan(SLHS)"
SHEET_PASAR  = "Pasar Tradisional"

RED_COLOR = "FFFF0000"   # Hex warna merah → tidak aktif

# ===========================================================================
# PEMETAAN KOLOM – Sheet "Copy of SPPG Ops Kota Bandung ("
# (Berdasarkan inspeksi aktual file)
# ===========================================================================
# Row 4 (header):
#  Col 1  : No. (outer)
#  Col 2  : No. (inner / urutan sasaran)
#  Col 3  : NAMA SPPG
#  Col 4  : Nama Yayasan
#  Col 5  : Lat_SPPG
#  Col 6  : Long_SPPG
#  Col 7  : Email Ka SPPG
#  Col 8  : No HP Ka SPPG
#  Col 9  : Alamat SPPG
#  Col 10 : Sekolah (Nama Sasaran)
#  Col 11 : Lat_Sekolah
#  Col 12 : Long_Sekolah
#  Col 13 : Alamat Sekolah (raw)
#  Col 14 : Siswa
#  Col 15 : Total Siswa (formula SUM, di-skip)
#  Col 16 : Guru + Tendik
#  Col 17 : Jam Makan
#  Col 18 : Tanggal Mulai Pemberian
#  Col 19 : *** BUKAN kecamatan, berisi teks Alamat SPPG bersih ***
#  Col 20 : *** BUKAN kelurahan, berisi teks Alamat SPPG bersih ***
#  Col 21 : Alamat Sekolah bersih
#  Col 22 : kecamatan_sppg ← kecamatan SPPG
#  Col 23 : kelurahan_sppg ← kelurahan SPPG
#  Col 24 : kecamatan_sekolah
#  Col 25 : kelurahan_sekolah

COL_NAMA_SPPG      = 3
COL_YAYASAN        = 4
COL_LAT_SPPG       = 5
COL_LONG_SPPG      = 6
COL_EMAIL          = 7
COL_TELP           = 8
COL_ALAMAT_SPPG    = 9
COL_SEKOLAH        = 10
COL_LAT_SEK        = 11
COL_LONG_SEK       = 12
COL_ALAMAT_SEK_RAW = 13
COL_SISWA          = 14
COL_TENDIK         = 16
COL_KEC_SPPG       = 22
COL_KEL_SPPG       = 23
COL_KEC_SEK        = 24
COL_KEL_SEK        = 25

# ===========================================================================
# HELPER
# ===========================================================================

def get_connection():
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        print("✅  Koneksi database berhasil.")
        return conn
    except psycopg2.OperationalError as e:
        print(f"❌  Gagal konek ke database:\n    {e}")
        sys.exit(1)


def build_merged_cell_map(ws):
    """
    Kembalikan dict {(row, col): value} di mana sel-sel yang di-merge
    mendapat nilai dari sel top-left range merge-nya.
    """
    # Peta setiap (r, c) di dalam range merge → (top_r, top_c)
    merge_top = {}
    for mr in ws.merged_cells.ranges:
        for r in range(mr.min_row, mr.max_row + 1):
            for c in range(mr.min_col, mr.max_col + 1):
                merge_top[(r, c)] = (mr.min_row, mr.min_col)

    result = {}
    for row in ws.iter_rows():
        for cell in row:
            k = (cell.row, cell.column)
            if k in merge_top:
                tr, tc = merge_top[k]
                result[k] = ws.cell(tr, tc).value
            else:
                result[k] = cell.value
    return result


def is_red(ws, row_num, max_col=15):
    """True jika salah satu sel di baris row_num berwarna merah."""
    for c in range(1, max_col + 1):
        cell = ws.cell(row=row_num, column=c)
        if (cell.fill and cell.fill.fgColor and
                cell.fill.fgColor.rgb == RED_COLOR):
            return True
    return False


def s(v):
    """String bersih atau None."""
    if v is None:
        return None
    t = str(v).strip()
    return t if t else None


def f(v):
    """Float atau None."""
    if v is None:
        return None
    try:
        return float(v)
    except (ValueError, TypeError):
        return None


def i(v):
    """Int atau None."""
    if v is None:
        return None
    try:
        return int(float(v))
    except (ValueError, TypeError):
        return None


def norm(name):
    """Normalisasi nama untuk pencocokan (lower + strip + collapse spaces)."""
    if not name:
        return ""
    return re.sub(r'\s+', ' ', str(name).strip().lower())


def upsert_ref(cur, table, name_col, id_col, name_val):
    """
    Cari baris di `table` berdasarkan nama (case-insensitive).
    Jika tidak ada, insert baru. Return id.
    """
    if not name_val:
        return None
    cur.execute(
        f"SELECT {id_col} FROM {table} WHERE LOWER(TRIM({name_col})) = LOWER(TRIM(%s))",
        (name_val,)
    )
    row = cur.fetchone()
    if row:
        return row[0]
    cur.execute(
        f"INSERT INTO {table} ({name_col}) VALUES (%s) RETURNING {id_col}",
        (name_val,)
    )
    return cur.fetchone()[0]


def upsert_kelurahan(cur, kel_name, kec_name):
    """
    Upsert kecamatan, lalu upsert kelurahan (dengan id_kecamatan).
    Return id_kelurahan atau None.
    """
    if not kel_name:
        return None

    id_kec = upsert_ref(cur, "kecamatan", "nama", "id_kecamatan", kec_name) if kec_name else None

    cur.execute(
        "SELECT id_kelurahan FROM kelurahan WHERE LOWER(TRIM(nama)) = LOWER(TRIM(%s))",
        (kel_name,)
    )
    row = cur.fetchone()
    if row:
        return row[0]

    cur.execute(
        "INSERT INTO kelurahan (id_kecamatan, nama) VALUES (%s, %s) RETURNING id_kelurahan",
        (id_kec, kel_name)
    )
    return cur.fetchone()[0]


# ===========================================================================
# 1. IMPORT SPPG & SASARAN
# ===========================================================================

def import_sppg_sasaran(conn):
    """
    Baca sheet SPPG utama, import ke tabel `sppg` dan `sasaran`.
    Return dict {norm_nama_sppg: id_sppg} untuk dipakai import sertifikat.
    """
    print("\n" + "="*60)
    print("📥  IMPORT SPPG & SASARAN")
    print("="*60)

    wb = openpyxl.load_workbook(EXCEL_SPPG, data_only=True)
    ws = wb[SHEET_SPPG]

    print("   ⏳  Membaca merged cells (proses besar, harap tunggu)...")
    cd = build_merged_cell_map(ws)   # cd = cell_data
    print(f"   ✅  Selesai membaca {ws.max_row} baris × {ws.max_column} kolom")

    cur = conn.cursor()

    # Buat / ambil role 'Kepala SPPG' terlebih dahulu
    id_role_kepala = upsert_ref(cur, "roles", "nama", "id_role", "Kepala SPPG")
    conn.commit()

    # Ambil id_user default: cari user dengan role admin/pertama, fallback None
    cur.execute("SELECT id_user FROM users WHERE id_role != %s ORDER BY id_user LIMIT 1", (id_role_kepala,))
    urow = cur.fetchone()
    if not urow:
        cur.execute("SELECT id_user FROM users ORDER BY id_user LIMIT 1")
        urow = cur.fetchone()
    default_user_id = urow[0] if urow else None

    # Upsert lokasi "Sekolah" sekali di awal
    id_lok_sekolah = upsert_ref(cur, "lokasi", "nama", "id_lokasi", "Sekolah")

    sppg_name_to_id = {}
    current_sppg    = {"id": None, "is_active": True}

    n_sppg_new  = 0
    n_sppg_upd  = 0
    n_sas_new   = 0
    n_sas_skip  = 0

    DATA_START = 6

    for rn in range(DATA_START, ws.max_row + 1):

        def cv(col):
            return cd.get((rn, col))

        nama_sppg = s(cv(COL_NAMA_SPPG))
        sekolah   = s(cv(COL_SEKOLAH))

        # Skip baris kosong total
        if nama_sppg is None and sekolah is None:
            continue

        # Skip baris section header (misal "A. SPPG Beroperasional ...")
        col1 = s(cv(1))
        if col1 and re.match(r'^[A-Z]\.$', col1):
            continue

        row_red = is_red(ws, rn)

        # ── SPPG ─────────────────────────────────────────────────────────
        if nama_sppg:
            alamat_sppg = s(cv(COL_ALAMAT_SPPG))
            lat_sppg    = f(cv(COL_LAT_SPPG))
            long_sppg   = f(cv(COL_LONG_SPPG))
            email       = s(cv(COL_EMAIL))
            telp        = s(cv(COL_TELP))
            kec_sppg    = s(cv(COL_KEC_SPPG))
            kel_sppg    = s(cv(COL_KEL_SPPG))
            is_active   = not row_red

            id_kel_sppg = upsert_kelurahan(cur, kel_sppg, kec_sppg)

            # Cek sudah ada?
            cur.execute(
                "SELECT id_sppg FROM sppg WHERE LOWER(TRIM(nama)) = LOWER(TRIM(%s))",
                (nama_sppg,)
            )
            ex = cur.fetchone()

            if ex:
                id_sppg = ex[0]
                cur.execute("""
                    UPDATE sppg SET
                        id_kelurahan    = %s,
                        nama_kepala     = %s,
                        alamat          = %s,
                        latitude        = %s,
                        longitude       = %s,
                        isActive        = %s,
                        statusChangedAt = NOW()
                    WHERE id_sppg = %s
                """, (id_kel_sppg, email, alamat_sppg or '', lat_sppg, long_sppg, is_active, id_sppg))
                n_sppg_upd += 1
            else:
                cur.execute("""
                    INSERT INTO sppg (
                        id_user, id_kelurahan, nama, nama_kepala,
                        alamat, latitude, longitude, isActive
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                    RETURNING id_sppg
                """, (
                    default_user_id,
                    id_kel_sppg,
                    nama_sppg,
                    email,          # nama_kepala diisi email (data tersedia)
                    alamat_sppg or '',
                    lat_sppg,
                    long_sppg,
                    is_active,
                ))
                id_sppg = cur.fetchone()[0]
                n_sppg_new += 1

            sppg_name_to_id[norm(nama_sppg)] = id_sppg
            current_sppg = {"id": id_sppg, "is_active": is_active,
                            "email": email, "telp": telp, "nama": nama_sppg}

        # ── SASARAN (Sekolah) ─────────────────────────────────────────────
        if sekolah and current_sppg["id"]:
            lat_sek    = f(cv(COL_LAT_SEK))
            long_sek   = f(cv(COL_LONG_SEK))
            alamat_sek = s(cv(COL_ALAMAT_SEK_RAW))
            siswa      = i(cv(COL_SISWA))
            tendik     = i(cv(COL_TENDIK))
            jumlah     = (siswa or 0) + (tendik or 0) if (siswa or tendik) else None
            kec_sek    = s(cv(COL_KEC_SEK))
            kel_sek    = s(cv(COL_KEL_SEK))

            id_kel_sek = upsert_kelurahan(cur, kel_sek, kec_sek)

            # isActive sasaran mengikuti status SPPG
            is_active_sas = current_sppg["is_active"]

            # Cek duplikat (nama + id_sppg)
            cur.execute(
                "SELECT id_sasaran FROM sasaran "
                "WHERE LOWER(TRIM(nama)) = LOWER(TRIM(%s)) AND id_sppg = %s",
                (sekolah, current_sppg["id"])
            )
            if cur.fetchone():
                n_sas_skip += 1
            else:
                cur.execute("""
                    INSERT INTO sasaran (
                        id_sppg, id_kelurahan, id_lokasi, nama,
                        alamat, latitude, longitude, jumlahPorsi, isActive
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                """, (
                    current_sppg["id"],
                    id_kel_sek,
                    id_lok_sekolah,
                    sekolah,
                    alamat_sek or '',
                    lat_sek,
                    long_sek,
                    jumlah,
                    is_active_sas,
                ))
                n_sas_new += 1

    conn.commit()
    print(f"   OK  SPPG baru       : {n_sppg_new}")
    print(f"   --  SPPG diupdate   : {n_sppg_upd}")
    print(f"   OK  Sasaran baru     : {n_sas_new}")
    print(f"   >>  Sasaran dilewati : {n_sas_skip} (duplikat)")

    # Kembalikan juga mapping email->sppg_id untuk import_users
    sppg_email_map = {}  # {email: [id_sppg, ...]}
    cur.execute("SELECT id_sppg, nama_kepala FROM sppg WHERE nama_kepala IS NOT NULL AND nama_kepala LIKE '%@%'")
    for row in cur.fetchall():
        em = row[1].strip().lower() if row[1] else None
        if em:
            sppg_email_map.setdefault(em, []).append(row[0])

    return sppg_name_to_id, sppg_email_map


# ===========================================================================
# 2. IMPORT USERS DARI EMAIL KA SPPG
# ===========================================================================

def _make_password_hash(raw):
    """Hash sederhana SHA-256 untuk password default. Ganti dengan bcrypt di produksi."""
    return hashlib.sha256(raw.encode()).hexdigest()


def _derive_username(email):
    """Ambil bagian sebelum '@' dan bersihkan karakter non-alphanumeric."""
    local = email.split('@')[0].lower()
    # Ganti karakter non-word dengan underscore, potong maks 48 karakter
    local = re.sub(r'[^\w]', '_', local)[:48]
    return local


def import_users_from_sppg(conn, sppg_email_map):
    """
    Membuat user untuk setiap Ka SPPG (berdasarkan email di kolom 7),
    menetapkan role 'Kepala SPPG', lalu memperbarui id_user di tabel sppg.

    - Username  : bagian lokal dari email (sebelum @)
    - Password  : hash SHA-256 dari nomor HP (fallback: 'changeme123')
    - isActive  : mengikuti status SPPG
    """
    print("\n" + "="*60)
    print("📥  IMPORT USERS (Ka SPPG)")
    print("="*60)

    cur = conn.cursor()

    # Pastikan role 'Kepala SPPG' ada
    id_role = upsert_ref(cur, "roles", "nama", "id_role", "Kepala SPPG")
    conn.commit()

    n_new  = 0
    n_skip = 0
    n_link = 0

    for email, sppg_ids in sppg_email_map.items():
        if not email:
            continue

        username = _derive_username(email)

        # Hindari username duplikat: tambahkan suffix angka jika perlu
        base_username = username
        suffix = 1
        while True:
            cur.execute(
                "SELECT id_user FROM users WHERE username = %s",
                (username,)
            )
            if not cur.fetchone():
                break
            # Cek apakah yang sudah ada adalah user dengan email sama
            cur.execute(
                "SELECT id_user FROM users WHERE LOWER(email) = LOWER(%s)",
                (email,)
            )
            existing_user = cur.fetchone()
            if existing_user:
                # User sudah ada dengan email ini, gunakan saja
                username = None
                break
            username = f"{base_username}_{suffix}"
            suffix += 1

        if username is None:
            # User sudah ada dengan email ini
            cur.execute(
                "SELECT id_user FROM users WHERE LOWER(email) = LOWER(%s)",
                (email,)
            )
            id_user = cur.fetchone()[0]
            n_skip += 1
        else:
            # Buat user baru
            password_hash = _make_password_hash("changeme123")
            cur.execute("""
                INSERT INTO users (id_role, username, email, password, isActive)
                VALUES (%s, %s, %s, %s, TRUE)
                RETURNING id_user
            """, (id_role, username, email, password_hash))
            id_user = cur.fetchone()[0]
            n_new += 1

        # Update id_user di setiap SPPG yang email-nya cocok
        for id_sppg in sppg_ids:
            cur.execute(
                "UPDATE sppg SET id_user = %s WHERE id_sppg = %s AND (id_user IS NULL OR id_user != %s)",
                (id_user, id_sppg, id_user)
            )
            if cur.rowcount:
                n_link += 1

    conn.commit()
    print(f"   OK  User baru (Kepala SPPG) : {n_new}")
    print(f"   >>  User dilewati (sudah ada): {n_skip}")
    print(f"   OK  SPPG terhubung ke user   : {n_link}")


# ===========================================================================
# 3. IMPORT SERTIFIKAT
# ===========================================================================

def import_sertifikat(conn, sppg_name_to_id):
    """
    Baca sheet Monev, import sertifikasi SPPG ke tabel `sertifikat`
    dan `sppg_sertifikat`.

    Header Row 4:
    Col 3 : NAMA SPPG
    Col 5 : Pemeriksaan Keamanan Pangan Segar (DKPP)
    Col 6 : Pelatihan Penjamah Makanan (Dinkes)
    Col 7 : Bimtek Penjamah Makanan (BGN)
    Col 8 : Sudah Memiliki SLHS
    """
    print("\n" + "="*60)
    print("📥  IMPORT SERTIFIKAT")
    print("="*60)

    wb = openpyxl.load_workbook(EXCEL_SPPG, data_only=True)
    ws = wb[SHEET_MONEV]

    print("   ⏳  Membaca merged cells sheet Monev...")
    cd = build_merged_cell_map(ws)
    print(f"   ✅  Selesai membaca {ws.max_row} baris")

    cur = conn.cursor()

    # Tipe-tipe sertifikat
    SERTIF_COLS = {
        5: "Pemeriksaan Keamanan Pangan Segar (DKPP)",
        6: "Pelatihan Penjamah Makanan (Dinkes Kota Bandung)",
        7: "Bimtek Penjamah Makanan (BGN)",
        8: "SLHS (Sertifikat Laik Higiene Sanitasi)",
    }

    # Pastikan semua tipe sertifikat ada di tabel
    sertif_ids = {}
    for col, nama in SERTIF_COLS.items():
        sertif_ids[col] = upsert_ref(cur, "sertifikat", "nama", "id_sertif", nama)
    conn.commit()

    n_linked = 0
    n_warn   = 0
    DATA_START = 6

    for rn in range(DATA_START, ws.max_row + 1):

        def cv(col):
            return cd.get((rn, col))

        nama_sppg = s(cv(3))
        if not nama_sppg:
            continue

        # Skip baris section
        col1 = s(cv(1))
        if col1 and re.match(r'^[A-Z]\.$', col1):
            continue

        # Cari id_sppg
        key = norm(nama_sppg)
        id_sppg = sppg_name_to_id.get(key)
        if not id_sppg:
            cur.execute(
                "SELECT id_sppg FROM sppg WHERE LOWER(TRIM(nama)) = LOWER(TRIM(%s))",
                (nama_sppg,)
            )
            row = cur.fetchone()
            if row:
                id_sppg = row[0]
                sppg_name_to_id[key] = id_sppg
            else:
                if n_warn < 20:
                    print(f"   ⚠️  SPPG tidak ditemukan di DB: {nama_sppg[:60]}")
                n_warn += 1
                continue

        for col, _ in SERTIF_COLS.items():
            val = s(cv(col))
            if val and val.lower() in ("sudah", "ya", "yes", "v", "✓", "x", "ada"):
                cur.execute("""
                    INSERT INTO sppg_sertifikat (id_sppg, id_sertif)
                    VALUES (%s, %s)
                    ON CONFLICT (id_sppg, id_sertif) DO NOTHING
                """, (id_sppg, sertif_ids[col]))
                n_linked += 1

    conn.commit()
    print(f"   ✅  Relasi SPPG-Sertifikat : {n_linked}")
    if n_warn:
        print(f"   ⚠️  SPPG tidak ditemukan   : {n_warn} (periksa nama SPPG di sheet Monev)")


# ===========================================================================
# 3. IMPORT PASAR TRADISIONAL
# ===========================================================================

def import_pasar(conn):
    """
    Baca sheet "Pasar Tradisional" dari Data Pendukung.xlsx,
    import ke tabel `pasar`. Kelurahan di-parse dari kolom alamat.

    Format alamat: '..., [Kelurahan], Kec. [Kecamatan], Kota Bandung...'

    Header Row 1:
    Col 1 : No
    Col 2 : Nama Pasar
    Col 3 : Alamat Lengkap
    Col 4 : Latitude
    Col 5 : Longitude
    """
    print("\n" + "="*60)
    print("📥  IMPORT PASAR TRADISIONAL")
    print("="*60)

    wb = openpyxl.load_workbook(EXCEL_PENDUKUNG, data_only=True)
    ws = wb[SHEET_PASAR]
    cur = conn.cursor()

    # Load semua kelurahan dari DB sekali untuk lookup cepat
    cur.execute("SELECT id_kelurahan, LOWER(TRIM(nama)) FROM kelurahan")
    kel_lookup = {row[1]: row[0] for row in cur.fetchall()}

    def parse_kelurahan_from_address(alamat):
        """
        Coba ekstrak nama kelurahan dari alamat pasar.
        Pola umum: '..., [Kelurahan], Kec. [Kecamatan], Kota Bandung...'
        Strategi: ambil kata sebelum 'Kec.' atau 'Kec '
        """
        if not alamat:
            return None

        # Cari pola ', [sesuatu], Kec.' -- bagian sebelum Kec. adalah kelurahan
        m = re.search(r',\s*([^,]+),\s*Kec\.?\s', alamat, re.IGNORECASE)
        if m:
            cand = m.group(1).strip()
            # Bersihkan prefix jalan / nomor yang tersisa
            cand = re.sub(r'^(Jl\.|Jalan|No\.?\s*\d+.*)', '', cand, flags=re.IGNORECASE).strip()
            # Hapus 'Kel.' atau 'Kelurahan' di awal
            cand = re.sub(r'^(Kel\.?\s*|Kelurahan\s*)', '', cand, flags=re.IGNORECASE).strip()
            key = cand.lower()
            # Coba exact match
            if key in kel_lookup:
                return kel_lookup[key]
            # Coba partial match (substring)
            for db_name, db_id in kel_lookup.items():
                if key in db_name or db_name in key:
                    return db_id
        return None

    n_new   = 0
    n_skip  = 0
    n_nokel = 0

    for rn in range(2, ws.max_row + 1):
        nama   = s(ws.cell(rn, 2).value)
        alamat = s(ws.cell(rn, 3).value)
        lat    = f(ws.cell(rn, 4).value)
        lng    = f(ws.cell(rn, 5).value)

        if not nama:
            continue

        # Cek duplikat
        cur.execute(
            "SELECT id_pasar FROM pasar WHERE LOWER(TRIM(nama)) = LOWER(TRIM(%s))",
            (nama,)
        )
        if cur.fetchone():
            # Update id_kelurahan jika masih NULL
            id_kel = parse_kelurahan_from_address(alamat)
            if id_kel:
                cur.execute(
                    "UPDATE pasar SET id_kelurahan = %s WHERE LOWER(TRIM(nama)) = LOWER(TRIM(%s)) AND id_kelurahan IS NULL",
                    (id_kel, nama)
                )
            n_skip += 1
            continue

        id_kel = parse_kelurahan_from_address(alamat)
        if not id_kel:
            n_nokel += 1

        cur.execute("""
            INSERT INTO pasar (id_kelurahan, nama, alamat, latitude, longitude)
            VALUES (%s, %s, %s, %s, %s)
        """, (id_kel, nama, alamat or '', lat, lng))
        n_new += 1

    conn.commit()
    print(f"   OK  Pasar baru      : {n_new}")
    print(f"   >>  Pasar diupdate  : {n_skip} (id_kelurahan di-patch jika NULL)")
    if n_nokel:
        print(f"   ??  Pasar tanpa kelurahan: {n_nokel} (alamat tidak terurai)")


# ===========================================================================
# MAIN
# ===========================================================================

def main():
    print()
    print("=" * 60)
    print("  IMPORT DATA EXCEL -> POSTGRESQL")
    print("  {}".format(datetime.now().strftime('%Y-%m-%d %H:%M:%S')))
    print("=" * 60)
    print(f"  Database : {DB_CONFIG['dbname']}@{DB_CONFIG['host']}:{DB_CONFIG['port']}")
    print()

    conn = get_connection()

    try:
        # ── Step 1: SPPG & Sasaran ──────────────────────────────────────
        sppg_map, sppg_email_map = import_sppg_sasaran(conn)

        # ── Step 2: Users dari Ka SPPG ──────────────────────────────────
        import_users_from_sppg(conn, sppg_email_map)

        # ── Step 3: Sertifikat ──────────────────────────────────────────
        import_sertifikat(conn, sppg_map)

        # ── Step 4: Pasar ───────────────────────────────────────────────
        import_pasar(conn)

        print()
        print("=" * 60)
        print("🎉  IMPORT SELESAI!")
        print("=" * 60)

    except KeyboardInterrupt:
        print("\n⛔  Dibatalkan oleh pengguna. Rollback...")
        conn.rollback()
        sys.exit(0)
    except Exception as e:
        conn.rollback()
        print(f"\n❌  ERROR: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
    finally:
        conn.close()
        print("🔌  Koneksi database ditutup.")


if __name__ == "__main__":
    main()
