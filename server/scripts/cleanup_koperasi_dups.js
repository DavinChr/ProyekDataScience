/**
 * @file cleanup_koperasi_dups.js
 * @description Skrip sanitasi dan deduplikasi data master lokasi (Koperasi, Pasar, dan Buruan SAE).
 * Menerapkan penghapusan lunak (soft-delete) pada data duplikat dengan mempertahankan record ID terendah (id master pertama).
 * @module ScriptsCleanupKoperasiDups
 */

require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({ 
  connectionString: process.env.DATABASE_URL, 
  ssl: { rejectUnauthorized: false } 
});

/**
 * Menjalankan proses sanitasi bertahap untuk ketiga entitas lokasi.
 *
 * Mengapa menggunakan teknik `NOT IN (SELECT MIN(id) ... GROUP BY LOWER(TRIM(nama)), id_kelurahan)`?
 * 1. Mencegah case-sensitivity issue (misal "Koperasi A" vs "koperasi a").
 * 2. Mengabaikan spasi berlebih pada awal/akhir string.
 * 3. Mempertahankan record tertua (ID terkecil) sebagai sumber data historis utama.
 * 4. Menerapkan soft delete (datedeleted = NOW(), isactive = FALSE) agar riwayat audit data tetap utuh.
 *
 * @async
 * @function run
 * @returns {Promise<void>}
 */
async function run() {
  // 1. Sanitasi duplikasi tabel Koperasi
  const resultKoperasi = await pool.query(`
    UPDATE koperasi 
    SET datedeleted = NOW(), isactive = FALSE 
    WHERE datedeleted IS NULL 
      AND id_koperasi NOT IN (
        SELECT MIN(id_koperasi)
        FROM koperasi
        WHERE datedeleted IS NULL
        GROUP BY LOWER(TRIM(nama)), COALESCE(id_kelurahan, 0)
      )
    RETURNING id_koperasi, nama
  `);
  console.log('Duplikasi data Koperasi yang dinonaktifkan:', resultKoperasi.rows);
  
  // 2. Sanitasi duplikasi tabel Pasar
  const resultPasar = await pool.query(`
    UPDATE pasar 
    SET datedeleted = NOW(), isactive = FALSE 
    WHERE datedeleted IS NULL 
      AND id_pasar NOT IN (
        SELECT MIN(id_pasar)
        FROM pasar
        WHERE datedeleted IS NULL
        GROUP BY LOWER(TRIM(nama)), COALESCE(id_kelurahan, 0)
      )
    RETURNING id_pasar, nama
  `);
  console.log('Duplikasi data Pasar yang dinonaktifkan:', resultPasar.rows);

  // 3. Sanitasi duplikasi tabel Buruan SAE
  const resultBuruan = await pool.query(`
    UPDATE buruan_sae 
    SET datedeleted = NOW(), isactive = FALSE 
    WHERE datedeleted IS NULL 
      AND id_buruan NOT IN (
        SELECT MIN(id_buruan)
        FROM buruan_sae
        WHERE datedeleted IS NULL
        GROUP BY LOWER(TRIM(nama)), COALESCE(id_kelurahan, 0)
      )
    RETURNING id_buruan, nama
  `);
  console.log('Duplikasi data Buruan SAE yang dinonaktifkan:', resultBuruan.rows);

  await pool.end();
}

run().catch(e => { 
  console.error('Terjadi kesalahan saat membersihkan duplikasi data:', e.message); 
  pool.end(); 
});
