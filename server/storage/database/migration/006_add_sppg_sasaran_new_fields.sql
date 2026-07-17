-- ============================================================
-- Migration 006: Add new fields to sppg and sasaran tables
--   sppg:    nama_yayasan, email_kepala, nohp_kepala
--   sasaran: tanggal_pemberian
--   bahan_baku: jenis
-- Run via: npm run migrate
-- ============================================================

-- sppg: tambah kolom informasi yayasan dan kontak kepala
ALTER TABLE sppg
  ADD COLUMN IF NOT EXISTS nama_yayasan  TEXT,
  ADD COLUMN IF NOT EXISTS email_kepala  VARCHAR(150),
  ADD COLUMN IF NOT EXISTS nohp_kepala   VARCHAR(30);

-- sasaran: tambah kolom tanggal pemberian makanan bergizi gratis
ALTER TABLE sasaran
  ADD COLUMN IF NOT EXISTS tanggal_pemberian DATE;

-- bahan_baku: tambah kolom jenis (kategori komoditi buruan sae)
ALTER TABLE bahan_baku
  ADD COLUMN IF NOT EXISTS jenis VARCHAR(100);
