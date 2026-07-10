-- 005_add_koperasi.sql
-- Create Koperasi Merah Putih table

CREATE TABLE IF NOT EXISTS koperasi (
    id_koperasi SERIAL PRIMARY KEY,
    id_kelurahan INTEGER REFERENCES kelurahan(id_kelurahan) ON DELETE SET NULL,
    nama VARCHAR(255) NOT NULL,
    alamat TEXT,
    latitude DECIMAL(10,8),
    longitude DECIMAL(11,8),
    isactive BOOLEAN DEFAULT TRUE,
    createdat TIMESTAMP DEFAULT NOW(),
    updatedat TIMESTAMP DEFAULT NOW(),
    datedeleted TIMESTAMP
);

-- Partial unique index to prevent exact duplicates (active only)
CREATE UNIQUE INDEX IF NOT EXISTS uidx_koperasi_nama_kel
ON koperasi (LOWER(TRIM(nama)), id_kelurahan)
WHERE datedeleted IS NULL;

-- Insert a dummy Koperasi Merah Putih if none exist
INSERT INTO koperasi (nama, alamat, latitude, longitude, isactive)
VALUES (
    'Koperasi Merah Putih',
    'Jl. Trunojoyo No.11, Citarum, Kec. Bandung Wetan, Kota Bandung, Jawa Barat 40115',
    -6.9048,
    107.6163,
    TRUE
) ON CONFLICT DO NOTHING;
