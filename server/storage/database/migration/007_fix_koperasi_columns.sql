-- 007_fix_koperasi_columns.sql
-- Fix koperasi table columns to match other tables convention

ALTER TABLE koperasi RENAME COLUMN createdat TO datecreated;
ALTER TABLE koperasi RENAME COLUMN updatedat TO statuschangedat;
