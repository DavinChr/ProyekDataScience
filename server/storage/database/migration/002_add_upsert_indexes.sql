-- ============================================================
-- Migration 002: Add partial unique indexes for ON CONFLICT upserts
-- Run via: npm run migrate  (after 001)
-- ============================================================

-- SPPG: unique by normalized name (excluding soft-deleted rows)
-- TODO: Replace LOWER(TRIM(nama)) with kode_sppg (external registration code) when available
CREATE UNIQUE INDEX IF NOT EXISTS uidx_sppg_nama
    ON sppg (LOWER(TRIM(nama)))
    WHERE datedeleted IS NULL;

-- Sasaran/Sekolah: unique by (normalized name, SPPG id)
-- TODO: Replace with NPSN (National School ID) when school data includes it
CREATE UNIQUE INDEX IF NOT EXISTS uidx_sasaran_nama_sppg
    ON sasaran (LOWER(TRIM(nama)), id_sppg)
    WHERE datedeleted IS NULL;

-- Pasar: unique by (normalized name, kelurahan)
CREATE UNIQUE INDEX IF NOT EXISTS uidx_pasar_nama_kel
    ON pasar (LOWER(TRIM(nama)), id_kelurahan)
    WHERE datedeleted IS NULL;

-- Buruan SAE: unique by (normalized name, kelurahan)
CREATE UNIQUE INDEX IF NOT EXISTS uidx_buruan_nama_kel
    ON buruan_sae (LOWER(TRIM(nama)), id_kelurahan)
    WHERE datedeleted IS NULL;
