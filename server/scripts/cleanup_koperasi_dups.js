require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

async function run() {
  // Soft-delete duplikat "Koperasi Punya siapa" — simpan yang paling lama (id terkecil)
  // dan "Koperasi Maju Jaya" — simpan id=2
  const result1 = await pool.query(
    `UPDATE koperasi SET datedeleted = NOW(), isactive = FALSE 
     WHERE nama = 'Koperasi Punya siapa' AND id_koperasi <> 10 AND datedeleted IS NULL
     RETURNING id_koperasi, nama`
  );
  console.log('Deleted duplicates of "Koperasi Punya siapa":', result1.rows);

  const result2 = await pool.query(
    `UPDATE koperasi SET datedeleted = NOW(), isactive = FALSE 
     WHERE nama = 'Koperasi Maju Jaya' AND id_koperasi <> 2 AND datedeleted IS NULL
     RETURNING id_koperasi, nama`
  );
  console.log('Deleted duplicates of "Koperasi Maju Jaya":', result2.rows);

  pool.end();
}
run().catch(e => { console.error(e.message); pool.end(); });
