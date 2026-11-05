// server/scripts/clear-all-data.js
// Mengosongkan seluruh data operasional (SPPG, Sasaran/Sekolah, Buruan SAE, Pasar, Koperasi, Log)
// Tabel User, Role, Master Wilayah (Kelurahan, Kecamatan) dan Lokasi DIJAMIN TETAP AMAN.

const path = require('path');
const { execSync } = require('child_process');

async function main() {
  console.log('====================================================');
  console.log('  MBG Bandung — Pembersihan Total Data Operasional  ');
  console.log('====================================================');

  const sql = `
    TRUNCATE TABLE 
      log_sasaran,
      sasaran,
      kendaraan,
      log_sppg,
      sppg_bahan_baku,
      sppg_sertifikat,
      sppg,
      buruan_sae_bahan_baku,
      buruan_sae,
      pasar,
      koperasi,
      import_logs
    RESTART IDENTITY CASCADE;
  `;

  // 1. Coba jalankan via Docker container mbg_postgres jika aktif
  try {
    console.log('Menjalankan TRUNCATE di kontainer PostgreSQL (mbg_postgres)...');
    const cmd = `docker exec mbg_postgres psql -U postgres -d mbg_bandung -c "${sql.replace(/\n/g, ' ')}"`;
    execSync(cmd, { stdio: 'inherit' });
    console.log('\n✅ BERHASIL! Seluruh data operasional di PostgreSQL telah bersih total.');
    console.log('Tabel Users, Roles, Kelurahan, dan Kecamatan tetap aman.');
    console.log('Database siap di-impor ulang menggunakan file MBG_Bandung_2026-11-04.xlsx.');
    return;
  } catch (dockerErr) {
    console.log('Kontainer Docker tidak merespons atau tidak aktif, mencoba via node-pg...');
  }

  // 2. Fallback via connection pool
  try {
    const pool = require('../src/database/connection');
    const client = await pool.connect();
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('COMMIT');
    client.release();
    await pool.end();
    console.log('\n✅ BERHASIL! Seluruh data operasional di PostgreSQL telah bersih total.');
  } catch (err) {
    console.error('❌ Gagal mengosongkan data:', err.message);
    process.exit(1);
  }
}

main();

