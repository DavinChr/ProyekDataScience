// server/scripts/reset-sasaran.js
// Mengosongkan data sekolah (sasaran) di database agar siap di-import ulang dari awal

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
    await client.query('BEGIN');
    console.log('1. Mengosongkan log_sasaran...');
    await client.query('DELETE FROM log_sasaran');
    
    console.log('2. Menghapus seluruh data sekolah di tabel sasaran...');
    const delRes = await client.query('DELETE FROM sasaran');
    console.log(`   Dihapus ${delRes.rowCount} baris dari tabel sasaran.`);
    
    await client.query('COMMIT');
    console.log('3. SUKSES! Tabel sasaran kini bersih total dan siap di-import ulang.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Gagal:', err);
  } finally {
    client.release();
    await pool.end();
  }
}

main();
