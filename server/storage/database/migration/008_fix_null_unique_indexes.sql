-- 008_fix_null_unique_indexes.sql
-- Drop old indexes and create new ones with COALESCE(id_kelurahan, 0)
-- to prevent duplicate names when id_kelurahan is NULL.

DROP INDEX IF EXISTS uidx_pasar_nama_kel;
DROP INDEX IF EXISTS uidx_buruan_nama_kel;
DROP INDEX IF EXISTS uidx_koperasi_nama_kel;

CREATE UNIQUE INDEX uidx_pasar_nama_kel
    ON pasar (LOWER(TRIM(nama)), COALESCE(id_kelurahan, 0))
    WHERE datedeleted IS NULL;

CREATE UNIQUE INDEX uidx_buruan_nama_kel
    ON buruan_sae (LOWER(TRIM(nama)), COALESCE(id_kelurahan, 0))
    WHERE datedeleted IS NULL;

CREATE UNIQUE INDEX uidx_koperasi_nama_kel
    ON koperasi (LOWER(TRIM(nama)), COALESCE(id_kelurahan, 0))
    WHERE datedeleted IS NULL;
