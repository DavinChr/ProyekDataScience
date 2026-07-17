require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

async function run() {
  const result = await pool.query(`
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
  console.log('Deleted duplicates in Koperasi:', result.rows);
  
  const result2 = await pool.query(`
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
  console.log('Deleted duplicates in Pasar:', result2.rows);

  const result3 = await pool.query(`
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
  console.log('Deleted duplicates in Buruan Sae:', result3.rows);

  pool.end();
}
run().catch(e => { console.error(e.message); pool.end(); });
