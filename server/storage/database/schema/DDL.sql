-- ==========================================
-- TABEL REFERENSI
-- ==========================================
CREATE TABLE roles (
    id_role SERIAL PRIMARY KEY,
    nama VARCHAR(50) NOT NULL,
    dateCreated TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateDeleted TIMESTAMPTZ
);

CREATE TABLE sertifikat (
    id_sertif SERIAL PRIMARY KEY,
    nama VARCHAR(100) NOT NULL,
    dateCreated TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateDeleted TIMESTAMPTZ
);

CREATE TABLE tipe_kendaraan (
    id_tipekend SERIAL PRIMARY KEY,
    nama VARCHAR(50) NOT NULL,
    dateCreated TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateDeleted TIMESTAMPTZ
);

CREATE TABLE bahan_baku (
    id_bahan SERIAL PRIMARY KEY,
    nama VARCHAR(100) NOT NULL,
    jenis VARCHAR(100),
    dateCreated TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateDeleted TIMESTAMPTZ
);

CREATE TABLE lokasi ( 
    id_lokasi SERIAL PRIMARY KEY,
    nama VARCHAR(100) NOT NULL,
    dateCreated TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateDeleted TIMESTAMPTZ
);

CREATE TABLE kecamatan (
    id_kecamatan SERIAL PRIMARY KEY,
    nama VARCHAR(100) NOT NULL,
    dateCreated TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateDeleted TIMESTAMPTZ
);

CREATE TABLE kelurahan (
    id_kelurahan SERIAL PRIMARY KEY,
    id_kecamatan INTEGER REFERENCES kecamatan(id_kecamatan) ON DELETE CASCADE,
    nama VARCHAR(100) NOT NULL,
    dateCreated TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateDeleted TIMESTAMPTZ
);

-- ==========================================
-- TABEL ENTITAS UTAMA
-- ==========================================
CREATE TABLE users (
    id_user SERIAL PRIMARY KEY,
    id_role INTEGER REFERENCES roles(id_role),
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL, -- changename123
    isActive BOOLEAN DEFAULT TRUE,
    statusChangedAt TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateCreated TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateDeleted TIMESTAMPTZ
);

CREATE TABLE sppg (
    id_sppg SERIAL PRIMARY KEY,
    id_user INTEGER REFERENCES users(id_user), -- 1 User M SPPG
    id_kelurahan INTEGER REFERENCES kelurahan(id_kelurahan),
    nama VARCHAR(150) NOT NULL,
    nama_kepala VARCHAR(100),
    nama_yayasan TEXT,
    email_kepala VARCHAR(150),
    nohp_kepala VARCHAR(30),
    alamat TEXT NOT NULL,
    latitude NUMERIC(12, 8),
    longitude NUMERIC(12, 8),
    waktu_masak TIME,
    waktu_mulai_distribusi TIME,
    waktu_selesai_distribusi TIME,
    isActive BOOLEAN DEFAULT TRUE,
    statusChangedAt TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateCreated TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateDeleted TIMESTAMPTZ
);

CREATE TABLE sasaran (
    id_sasaran SERIAL PRIMARY KEY,
    id_sppg INTEGER REFERENCES sppg(id_sppg),
    id_kelurahan INTEGER REFERENCES kelurahan(id_kelurahan),
    id_lokasi INTEGER REFERENCES lokasi(id_lokasi),
    nama VARCHAR(150) NOT NULL,
    alamat TEXT NOT NULL,
    latitude NUMERIC(12, 8),
    longitude NUMERIC(12, 8),
    jumlahPorsi INTEGER,
    tanggal_pemberian DATE,
    isActive BOOLEAN DEFAULT TRUE,
    statusChangedAt TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateCreated TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateDeleted TIMESTAMPTZ
);

CREATE TABLE kendaraan (
    id_kendaraan SERIAL PRIMARY KEY,
    id_sppg INTEGER REFERENCES sppg(id_sppg) ON DELETE CASCADE,
    id_tipekend INTEGER REFERENCES tipe_kendaraan(id_tipekend),
    merk VARCHAR(50),
    kapasitas INTEGER, 
    isActive BOOLEAN DEFAULT TRUE,
    statusChangedAt TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateCreated TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateDeleted TIMESTAMPTZ
);

CREATE TABLE buruan_sae (
    id_buruan SERIAL PRIMARY KEY,
    id_kelurahan INTEGER REFERENCES kelurahan(id_kelurahan),
    nama VARCHAR(150) NOT NULL,
    alamat TEXT NOT NULL,
    latitude NUMERIC(12, 8),
    longitude NUMERIC(12, 8),
    isActive BOOLEAN DEFAULT TRUE,
    statusChangedAt TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateCreated TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateDeleted TIMESTAMPTZ
);

CREATE TABLE pasar (
    id_pasar SERIAL PRIMARY KEY,
    id_kelurahan INTEGER REFERENCES kelurahan(id_kelurahan),
    nama VARCHAR(150) NOT NULL,
    alamat TEXT NOT NULL,
    latitude NUMERIC(12, 8),
    longitude NUMERIC(12, 8),
    isActive BOOLEAN DEFAULT TRUE,
    statusChangedAt TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateCreated TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateDeleted TIMESTAMPTZ
);

-- ==========================================
-- TABEL RELASIONAL & LOG
-- ==========================================
CREATE TABLE log_sppg (
    id_log SERIAL PRIMARY KEY,
    id_user INTEGER REFERENCES users(id_user) ON DELETE SET NULL,
    id_sppg INTEGER REFERENCES sppg(id_sppg) ON DELETE CASCADE,
    kolomDiubah VARCHAR(50) NOT NULL,
    valSebelum TEXT,
    valSesudah TEXT,
    changedAt TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE log_sasaran (
    id_log SERIAL PRIMARY KEY,
    id_user INTEGER REFERENCES users(id_user) ON DELETE SET NULL,
    id_sasaran INTEGER REFERENCES sasaran(id_sasaran) ON DELETE CASCADE,
    kolomDiubah VARCHAR(50) NOT NULL,
    valSebelum TEXT,
    valSesudah TEXT,
    changedAt TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE sppg_sertifikat (
    id_sppg INTEGER REFERENCES sppg(id_sppg) ON DELETE CASCADE,
    id_sertif INTEGER REFERENCES sertifikat(id_sertif) ON DELETE CASCADE,
    dateCreated TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateDeleted TIMESTAMPTZ,
    PRIMARY KEY (id_sppg, id_sertif)
);

CREATE TABLE sppg_bahan_baku (
    id_sppg INTEGER REFERENCES sppg(id_sppg) ON DELETE CASCADE,
    id_bahan INTEGER REFERENCES bahan_baku(id_bahan) ON DELETE CASCADE,
    rata2berat FLOAT,
    is_kg BOOLEAN,    -- TRUE/1 = Kg, FALSE/0 = Liter
    dateCreated TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateDeleted TIMESTAMPTZ,
    PRIMARY KEY (id_sppg, id_bahan)
);

CREATE TABLE buruan_sae_bahan_baku (
    id_buruan INTEGER REFERENCES buruan_sae(id_buruan) ON DELETE CASCADE,
    id_bahan INTEGER REFERENCES bahan_baku(id_bahan) ON DELETE CASCADE,
    rata2produksi FLOAT,
    is_kg BOOLEAN,       -- TRUE/1 = Kg, FALSE/0 = Liter
    dateCreated TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    dateDeleted TIMESTAMPTZ,
    PRIMARY KEY (id_buruan, id_bahan)
);