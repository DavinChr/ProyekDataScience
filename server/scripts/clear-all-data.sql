-- =============================================================================
-- Skrip Pembersihan Seluruh Data Operasional & Distribusi MBG Kota Bandung
-- Tabel Master Wilayah (Kelurahan, Kecamatan) dan Akun (Users, Roles) TETAP AMAN.
-- =============================================================================

BEGIN;

-- 1. Kosongkan seluruh tabel relasi distribusi dan entitas operasional
TRUNCATE TABLE 
  log_sasaran,
  sasaran,
  kendaraan,
  log_sppg,
  sppg_bahan_baku,
  sppg_sertifikat,
  sppg,
  buruan_sae_bahan_baku,
  buruan_sae,
  pasar,
  koperasi,
  import_logs
RESTART IDENTITY CASCADE;

COMMIT;

-- Tampilkan status verifikasi setelah pengosongan
SELECT 
  (SELECT COUNT(*) FROM sppg) AS sppg_count,
  (SELECT COUNT(*) FROM sasaran) AS sasaran_count,
  (SELECT COUNT(*) FROM buruan_sae) AS buruan_sae_count,
  (SELECT COUNT(*) FROM pasar) AS pasar_count,
  (SELECT COUNT(*) FROM koperasi) AS koperasi_count,
  (SELECT COUNT(*) FROM users) AS users_tetap_aman;

