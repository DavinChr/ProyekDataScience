-- 010_widen_koperasi_coords.sql
-- Widen latitude and longitude precision on koperasi table to DECIMAL(12,8)
-- to match pasar, buruan_sae, sppg, and sasaran tables, preventing numeric field overflow.

ALTER TABLE koperasi ALTER COLUMN latitude TYPE DECIMAL(12,8);
ALTER TABLE koperasi ALTER COLUMN longitude TYPE DECIMAL(12,8);
