/**
 * @file check_koperasi.js
 * @description Skrip diagnostik untuk memeriksa data entitas koperasi yang aktif pada basis data.
 * Membantu developer atau auditor dalam mengidentifikasi potensi data ganda (anomali duplikasi nama).
 * @module ScriptsCheckKoperasi
 */

require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({ 
  connectionString: process.env.DATABASE_URL, 
  ssl: { rejectUnauthorized: false } 
});

/**
 * Menjalankan kueri inspeksi data koperasi aktif.
 *
 * @async
 * @function run
 * @returns {Promise<void>}
 */
async function run() {
  const dups = await pool.query(`
    SELECT id_koperasi, nama, alamat, datecreated
    FROM koperasi
    WHERE datedeleted IS NULL
    ORDER BY nama, id_koperasi
  `);
  
  console.log('Daftar Entitas Koperasi Aktif:');
  console.log(JSON.stringify(dups.rows, null, 2));
  
  await pool.end();
}

run().catch(e => { 
  console.error('Terjadi kesalahan saat memeriksa data koperasi:', e.message); 
  pool.end(); 
});
