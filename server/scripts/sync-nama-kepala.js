// Skrip sinkronisasi pemulihan data nama_kepala SPPG dari file master Excel ke database
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const pool = require('../src/database/connection');
const ExcelJS = require('exceljs');

async function syncNamaKepala() {
  const excelPath = path.resolve(__dirname, '../../Database SPPG Kota Bandung 3-11.xlsx');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(excelPath);

  const ws = wb.getWorksheet('SPPG Ops Kota Bandung');
  if (!ws) {
    console.error('Sheet "SPPG Ops Kota Bandung" tidak ditemukan.');
    process.exit(1);
  }

  const sppgMap = new Map();
  for (let r = 5; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const sppg = row.getCell(2).value;
    const ka = row.getCell(8).value;
    if (sppg && ka) {
      const cleanSppg = String(sppg).trim().toLowerCase();
      const cleanKa = String(ka).trim();
      if (!sppgMap.has(cleanSppg)) {
        sppgMap.set(cleanSppg, cleanKa);
      }
    }
  }

  console.log(`Ditemukan ${sppgMap.size} entri Nama Ka SPPG unik di master Excel.`);

  let updated = 0;
  for (const [sppgName, namaKepala] of sppgMap.entries()) {
    const res = await pool.query(
      `UPDATE sppg 
       SET nama_kepala = $1 
       WHERE LOWER(TRIM(nama)) = $2 AND datedeleted IS NULL`,
      [namaKepala, sppgName]
    );
    updated += res.rowCount;
  }

  console.log(`Berhasil memperbarui nama_kepala untuk ${updated} baris SPPG di database.`);
  await pool.end();
}

syncNamaKepala().catch(err => {
  console.error('Gagal sinkronisasi nama_kepala:', err);
  process.exit(1);
});
