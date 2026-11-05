// server/scripts/clean-gudang-coords.js
// Membersihkan 376 koordinat palsu Gudang Utara di tabel sasaran yang tersimpan di database

const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function main() {
  const client = await pool.connect();
  try {
    console.log('Memeriksa koordinat palsu Gudang Utara di tabel sasaran...');
    const checkRes = await client.query(`
      SELECT COUNT(*) as count 
      FROM sasaran 
      WHERE latitude BETWEEN -6.920 AND -6.914 
        AND longitude BETWEEN 107.623 AND 107.629
        AND datedeleted IS NULL
    `);
    
    console.log(`Ditemukan ${checkRes.rows[0].count} sasaran aktif di kotak Gudang Utara.`);

    if (parseInt(checkRes.rows[0].count) > 0) {
      console.log('Mereset koordinat menjadi NULL...');
      const updateRes = await client.query(`
        UPDATE sasaran 
        SET latitude = NULL, longitude = NULL, statuschangedat = NOW()
        WHERE latitude BETWEEN -6.920 AND -6.914 
          AND longitude BETWEEN 107.623 AND 107.629
          AND datedeleted IS NULL
      `);
      console.log(`Berhasil! ${updateRes.rowCount} sasaran telah dibersihkan koordinatnya.`);
    } else {
      console.log('Tidak ada koordinat palsu yang perlu dibersihkan.');
    }
  } catch (err) {
    console.error('Error:', err);
  } finally {
    client.release();
    await pool.end();
  }
}

main();
