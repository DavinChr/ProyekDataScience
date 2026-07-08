-- Menghapus tabel relasional dan log (Child)
DROP TABLE IF EXISTS buruan_sae_bahan_baku CASCADE;
DROP TABLE IF EXISTS sppg_bahan_baku CASCADE;
DROP TABLE IF EXISTS sppg_sertifikat CASCADE;
DROP TABLE IF EXISTS log_sasaran CASCADE;
DROP TABLE IF EXISTS log_sppg CASCADE;

-- Menghapus tabel operasional (Parent/Child)
DROP TABLE IF EXISTS pasar CASCADE;
DROP TABLE IF EXISTS buruan_sae CASCADE;
DROP TABLE IF EXISTS kendaraan CASCADE;
DROP TABLE IF EXISTS sasaran CASCADE;
DROP TABLE IF EXISTS sppg CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- Menghapus tabel referensi / master (Parent)
DROP TABLE IF EXISTS kelurahan CASCADE;
DROP TABLE IF EXISTS kecamatan CASCADE;
DROP TABLE IF EXISTS lokasi CASCADE;
DROP TABLE IF EXISTS bahan_baku CASCADE;
DROP TABLE IF EXISTS tipe_kendaraan CASCADE;
DROP TABLE IF EXISTS sertifikat CASCADE;
DROP TABLE IF EXISTS roles CASCADE;

-- Kembalikan pesan sukses
DO $$ 
BEGIN 
    RAISE NOTICE 'Seluruh tabel lama berhasil dihapus'; 
END $$;