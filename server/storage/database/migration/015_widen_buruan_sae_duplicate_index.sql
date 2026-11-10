-- 015_widen_buruan_sae_duplicate_index.sql
-- Memperluas indeks unik Buruan SAE agar tidak hanya berdasarkan nama dan kelurahan,
-- melainkan menyertakan kolom lokasi lengkap (alamat/RW).
-- Hal ini memungkinkan beberapa kelompok kebun Buruan SAE memiliki nama yang sama
-- asalkan berada di lokasi/RW/kelurahan yang berbeda.

DROP INDEX IF EXISTS uidx_buruan_nama_kel;
DROP INDEX IF EXISTS uidx_buruan_nama_lokasi;

CREATE UNIQUE INDEX uidx_buruan_nama_lokasi
    ON buruan_sae (
        LOWER(TRIM(nama)),
        COALESCE(id_kelurahan, 0),
        LOWER(TRIM(COALESCE(alamat, '')))
    )
    WHERE datedeleted IS NULL;

