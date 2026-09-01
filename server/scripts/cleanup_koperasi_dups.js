require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({ 
  connectionString: process.env.DATABASE_URL, 
  ssl: { rejectUnauthorized: false } 
});

// Menjalankan proses sanitasi bertahap
// Teknik NOT IN (SELECT MIN(id) ... GROUP BY LOWER(TRIM(nama)), id_kelurahan)
  // Mencegah case-sensitivity issue (misal "Koperasi A" vs "koperasi a")
  // Mengabaikan spasi berlebih pada awal/akhir string
  // Mempertahankan record tertua (ID terkecil) sebagai sumber data historis utama
  // soft delete

async function run() {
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
  
  // Cek duplikasi tabel Pasar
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
  
  // Cek duplikasi tabel Buruan SAE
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
