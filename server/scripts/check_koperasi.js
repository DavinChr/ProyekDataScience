require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

async function run() {
  // Tampilkan duplikat koperasi
  const dups = await pool.query(`
    SELECT id_koperasi, nama, alamat, datecreated
    FROM koperasi
    WHERE datedeleted IS NULL
    ORDER BY nama, id_koperasi
  `);
  console.log('=== Semua Koperasi aktif ===');
  console.log(JSON.stringify(dups.rows, null, 2));
  pool.end();
}
run().catch(e => { console.error(e.message); pool.end(); });
