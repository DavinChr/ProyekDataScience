-- migration: 012_create_master_jenis_komoditas.sql
-- Master Data JENIS dan KOMODITAS untuk Buruan SAE Kota Bandung
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. TABEL MASTER JENIS
CREATE TABLE IF NOT EXISTS master_jenis (
    id          SERIAL PRIMARY KEY,
    kode        VARCHAR(50) NOT NULL UNIQUE,
    nama        VARCHAR(100) NOT NULL,
    status      VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_master_jenis_status ON master_jenis(status);

-- 2. TABEL MASTER KOMODITAS
CREATE TABLE IF NOT EXISTS master_komoditas (
    id          SERIAL PRIMARY KEY,
    kode        VARCHAR(50) NOT NULL UNIQUE,
    jenis_id    INTEGER NOT NULL REFERENCES master_jenis(id) ON DELETE RESTRICT,
    nama        VARCHAR(100) NOT NULL,
    status      VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_master_komoditas_jenis_id ON master_komoditas(jenis_id);
CREATE INDEX IF NOT EXISTS idx_master_komoditas_status   ON master_komoditas(status);
CREATE UNIQUE INDEX IF NOT EXISTS uq_master_komoditas_jenis_nama ON master_komoditas(jenis_id, LOWER(TRIM(nama)));

-- 3. INTEGRASI & BACKWARD COMPATIBILITY KE TABEL EXISTING
ALTER TABLE bahan_baku ADD COLUMN IF NOT EXISTS id_komoditas INTEGER REFERENCES master_komoditas(id) ON DELETE SET NULL;
ALTER TABLE bahan_baku ADD COLUMN IF NOT EXISTS id_jenis INTEGER REFERENCES master_jenis(id) ON DELETE SET NULL;
ALTER TABLE buruan_sae_bahan_baku ADD COLUMN IF NOT EXISTS id_komoditas INTEGER REFERENCES master_komoditas(id) ON DELETE SET NULL;

-- 4. SEED DATA AWAL: MASTER JENIS
INSERT INTO master_jenis (kode, nama, status) VALUES
    ('JNS-PERT', 'Pertanian', 'ACTIVE'),
    ('JNS-IKAN', 'Perikanan', 'ACTIVE'),
    ('JNS-TRNK', 'Peternakan', 'ACTIVE'),
    ('JNS-SMPH', 'Olahan Sampah', 'ACTIVE'),
    ('JNS-LAIN', 'Lainnya', 'ACTIVE')
ON CONFLICT (kode) DO UPDATE SET
    nama = EXCLUDED.nama,
    status = EXCLUDED.status,
    updated_at = NOW();

-- 5. SEED DATA AWAL: MASTER KOMODITAS
-- 5. Kategori: Pertanian
INSERT INTO master_komoditas (kode, jenis_id, nama, status)
SELECT k.kode, j.id, k.nama, 'ACTIVE'
FROM (VALUES
    ('PERT-001', 'ALPUKAT'),
    ('PERT-002', 'ANGGUR'),
    ('PERT-003', 'ARBEI'),
    ('PERT-004', 'BAWANG DAUN'),
    ('PERT-005', 'BAWANG MERAH'),
    ('PERT-006', 'BAYAM'),
    ('PERT-007', 'BAYAM BATIK'),
    ('PERT-008', 'BAYAM BRAZIL'),
    ('PERT-009', 'BAYAM HIJAU'),
    ('PERT-010', 'BAYAM MERAH'),
    ('PERT-011', 'BELIMBING'),
    ('PERT-012', 'BELIMBING WULUH'),
    ('PERT-013', 'BENGKUANG'),
    ('PERT-014', 'BROKOLI'),
    ('PERT-015', 'BUAH NAGA'),
    ('PERT-016', 'BUNGA KOL'),
    ('PERT-017', 'BUNGA PEPAYA'),
    ('PERT-018', 'BUNCIS'),
    ('PERT-019', 'BUTTERNUT'),
    ('PERT-020', 'CAISIM'),
    ('PERT-021', 'CABAI AREUY'),
    ('PERT-022', 'CABAI KERITING'),
    ('PERT-023', 'CABAI RAWIT'),
    ('PERT-024', 'CABAI TANJUNG'),
    ('PERT-025', 'CABAI TANJUNG HIJAU'),
    ('PERT-026', 'CENGKEH'),
    ('PERT-027', 'CEREMAI JEPANG'),
    ('PERT-028', 'DAUN BAWANG'),
    ('PERT-029', 'DAUN JERUK'),
    ('PERT-030', 'DAUN KATUK'),
    ('PERT-031', 'DAUN MINT'),
    ('PERT-032', 'DAUN PANDAN'),
    ('PERT-033', 'DAUN PEPAYA'),
    ('PERT-034', 'DAUN PEPAYA JEPANG'),
    ('PERT-035', 'DAUN PISANG'),
    ('PERT-036', 'DAUN SINGKONG'),
    ('PERT-037', 'DELIMA'),
    ('PERT-038', 'DEWANDARU'),
    ('PERT-039', 'EDAMAME'),
    ('PERT-040', 'GANYOL'),
    ('PERT-041', 'GENJER'),
    ('PERT-042', 'HEAD LETTUCE'),
    ('PERT-043', 'JAGUNG'),
    ('PERT-044', 'JAHE'),
    ('PERT-045', 'JAHE MERAH'),
    ('PERT-046', 'JAMBU AIR'),
    ('PERT-047', 'JAMBU BATU'),
    ('PERT-048', 'JAMBU KRISTAL'),
    ('PERT-049', 'JERUK'),
    ('PERT-050', 'JERUK BALI'),
    ('PERT-051', 'JERUK LEMON'),
    ('PERT-052', 'JERUK LIMAU'),
    ('PERT-053', 'JERUK NIPIS'),
    ('PERT-054', 'JERUK PURUT'),
    ('PERT-055', 'KACANG BOGOR'),
    ('PERT-056', 'KACANG HIJAU'),
    ('PERT-057', 'KACANG MERAH'),
    ('PERT-058', 'KACANG PANJANG'),
    ('PERT-059', 'KACANG ROAY'),
    ('PERT-060', 'KACANG TANAH'),
    ('PERT-061', 'KAILAN'),
    ('PERT-062', 'KALE'),
    ('PERT-063', 'KECIPIR'),
    ('PERT-064', 'KEMANGI'),
    ('PERT-065', 'KEMBANG KOL'),
    ('PERT-066', 'KENCUR'),
    ('PERT-067', 'KERSEN'),
    ('PERT-068', 'KUBIS'),
    ('PERT-069', 'KUBIS MERAH'),
    ('PERT-070', 'KUBIS UNGU'),
    ('PERT-071', 'KUCAI'),
    ('PERT-072', 'KUNYIT'),
    ('PERT-073', 'KYURI'),
    ('PERT-074', 'LABU AIR'),
    ('PERT-075', 'LABU KUNING'),
    ('PERT-076', 'LABU MADU'),
    ('PERT-077', 'LABU SIAM'),
    ('PERT-078', 'LAMTORO'),
    ('PERT-079', 'LEMON JUMBO'),
    ('PERT-080', 'LETTUCE'),
    ('PERT-081', 'LEUNCA'),
    ('PERT-082', 'LENGKUAS'),
    ('PERT-083', 'LOBAK'),
    ('PERT-084', 'MANGGA'),
    ('PERT-085', 'MAREME'),
    ('PERT-086', 'MARKISA'),
    ('PERT-087', 'MARKISA JUMBO'),
    ('PERT-088', 'MARKISA MADU'),
    ('PERT-089', 'MELON'),
    ('PERT-090', 'NANAS'),
    ('PERT-091', 'NANGKA'),
    ('PERT-092', 'OKRA'),
    ('PERT-093', 'OYONG'),
    ('PERT-094', 'PAGODA'),
    ('PERT-095', 'PAKCOY'),
    ('PERT-096', 'PANDAN'),
    ('PERT-097', 'PAPRIKA'),
    ('PERT-098', 'PARE'),
    ('PERT-099', 'PARIA'),
    ('PERT-100', 'PEPAYA'),
    ('PERT-101', 'PEPAYA JEPANG'),
    ('PERT-102', 'PETAI'),
    ('PERT-103', 'PETAI CINA'),
    ('PERT-104', 'PISANG'),
    ('PERT-105', 'PISANG AMBON'),
    ('PERT-106', 'PISANG CAVENDISH'),
    ('PERT-107', 'PISANG KAPAS'),
    ('PERT-108', 'PISANG KEPOK'),
    ('PERT-109', 'PISANG MULI'),
    ('PERT-110', 'RAMBUTAN'),
    ('PERT-111', 'RANTI'),
    ('PERT-112', 'ROMAIN'),
    ('PERT-113', 'ROMAINE'),
    ('PERT-114', 'SAMHONG'),
    ('PERT-115', 'SARIKAYA'),
    ('PERT-116', 'SAWI HIJAU'),
    ('PERT-117', 'SAWI PUTIH'),
    ('PERT-118', 'SAWO'),
    ('PERT-119', 'SELEDRI'),
    ('PERT-120', 'SELADA HIJAU'),
    ('PERT-121', 'SELADA KRIS'),
    ('PERT-122', 'SELADA MERAH'),
    ('PERT-123', 'SEMANGKA'),
    ('PERT-124', 'SERAI'),
    ('PERT-125', 'SINGKONG'),
    ('PERT-126', 'SIOMAK'),
    ('PERT-127', 'SIOMBAK'),
    ('PERT-128', 'SIRSAK'),
    ('PERT-129', 'STRAWBERRY'),
    ('PERT-130', 'SUKUN'),
    ('PERT-131', 'TALAS'),
    ('PERT-132', 'TEMULAWAK'),
    ('PERT-133', 'TERONG HIJAU'),
    ('PERT-134', 'TERONG PUTIH'),
    ('PERT-135', 'TERONG UNGU'),
    ('PERT-136', 'TIMUN'),
    ('PERT-137', 'TIMUN SURI'),
    ('PERT-138', 'TIN'),
    ('PERT-139', 'TOMAT'),
    ('PERT-140', 'TOMAT CHERRY'),
    ('PERT-141', 'UBI JALAR'),
    ('PERT-142', 'UBI UNGU'),
    ('PERT-143', 'WORTEL'),
    ('PERT-144', 'ZUKINI')
) AS k(kode, nama)
CROSS JOIN master_jenis j
WHERE j.kode = 'JNS-PERT'
ON CONFLICT (kode) DO UPDATE SET
    nama = EXCLUDED.nama,
    jenis_id = EXCLUDED.jenis_id,
    updated_at = NOW();

-- 5. Kategori: Perikanan
INSERT INTO master_komoditas (kode, jenis_id, nama, status)
SELECT k.kode, j.id, k.nama, 'ACTIVE'
FROM (VALUES
    ('IKAN-001', 'IKAN GURAME'),
    ('IKAN-002', 'IKAN LELE'),
    ('IKAN-003', 'IKAN MAS'),
    ('IKAN-004', 'IKAN MUJAIR'),
    ('IKAN-005', 'IKAN NILA'),
    ('IKAN-006', 'IKAN PATIN')
) AS k(kode, nama)
CROSS JOIN master_jenis j
WHERE j.kode = 'JNS-IKAN'
ON CONFLICT (kode) DO UPDATE SET
    nama = EXCLUDED.nama,
    jenis_id = EXCLUDED.jenis_id,
    updated_at = NOW();

-- 5. Kategori: Peternakan
INSERT INTO master_komoditas (kode, jenis_id, nama, status)
SELECT k.kode, j.id, k.nama, 'ACTIVE'
FROM (VALUES
    ('TRNK-001', 'DAGING AYAM'),
    ('TRNK-002', 'DAGING BEBEK'),
    ('TRNK-003', 'DAGING DOMBA'),
    ('TRNK-004', 'DAGING ENTOK'),
    ('TRNK-005', 'DAGING KELINCI'),
    ('TRNK-006', 'DAGING PUYUH'),
    ('TRNK-007', 'TELUR AYAM'),
    ('TRNK-008', 'TELUR BEBEK'),
    ('TRNK-009', 'TELUR ENTOK'),
    ('TRNK-010', 'TELUR PUYUH')
) AS k(kode, nama)
CROSS JOIN master_jenis j
WHERE j.kode = 'JNS-TRNK'
ON CONFLICT (kode) DO UPDATE SET
    nama = EXCLUDED.nama,
    jenis_id = EXCLUDED.jenis_id,
    updated_at = NOW();

-- 5. Kategori: Olahan Sampah
INSERT INTO master_komoditas (kode, jenis_id, nama, status)
SELECT k.kode, j.id, k.nama, 'ACTIVE'
FROM (VALUES
    ('SMPH-001', 'ECOENZIM'),
    ('SMPH-002', 'KASGOT'),
    ('SMPH-003', 'KOMPOS'),
    ('SMPH-004', 'KOMPOS DAUN'),
    ('SMPH-005', 'MAGOT'),
    ('SMPH-006', 'POC')
) AS k(kode, nama)
CROSS JOIN master_jenis j
WHERE j.kode = 'JNS-SMPH'
ON CONFLICT (kode) DO UPDATE SET
    nama = EXCLUDED.nama,
    jenis_id = EXCLUDED.jenis_id,
    updated_at = NOW();

-- 5. Kategori: Lainnya
INSERT INTO master_komoditas (kode, jenis_id, nama, status)
SELECT k.kode, j.id, k.nama, 'ACTIVE'
FROM (VALUES
    ('LAIN-001', 'BINAHONG'),
    ('LAIN-002', 'BROTOWALI'),
    ('LAIN-003', 'BUNGA LAVENDER'),
    ('LAIN-004', 'BUNGA TELANG'),
    ('LAIN-005', 'CINCAU'),
    ('LAIN-006', 'JAMUR TIRAM'),
    ('LAIN-007', 'KOPI'),
    ('LAIN-008', 'LIDAH BUAYA'),
    ('LAIN-009', 'MADU'),
    ('LAIN-010', 'ROSELLA'),
    ('LAIN-011', 'SIRIH CINA'),
    ('LAIN-012', 'TEBU')
) AS k(kode, nama)
CROSS JOIN master_jenis j
WHERE j.kode = 'JNS-LAIN'
ON CONFLICT (kode) DO UPDATE SET
    nama = EXCLUDED.nama,
    jenis_id = EXCLUDED.jenis_id,
    updated_at = NOW();

-- 6. SYNC DATA KE TABEL BAHAN_BAKU UNTUK MEMASTIKAN INTEGRASI LEGACY AMAN
INSERT INTO bahan_baku (nama, jenis, id_komoditas, id_jenis)
SELECT mk.nama, mj.nama, mk.id, mj.id
FROM master_komoditas mk
JOIN master_jenis mj ON mk.jenis_id = mj.id
ON CONFLICT DO NOTHING;

-- Perbarui id_komoditas & id_jenis pada bahan_baku yang sudah ada sebelumnya jika ada kecocokan nama
UPDATE bahan_baku bb
SET id_komoditas = mk.id,
    id_jenis     = mk.jenis_id,
    jenis        = COALESCE(bb.jenis, mj.nama)
FROM master_komoditas mk
JOIN master_jenis mj ON mk.jenis_id = mj.id
WHERE LOWER(TRIM(bb.nama)) = LOWER(TRIM(mk.nama))
  AND bb.id_komoditas IS NULL;
