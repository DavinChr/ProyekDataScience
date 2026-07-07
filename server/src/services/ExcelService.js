// services/ExcelService.js — Excel import & export business logic
// ─────────────────────────────────────────────────────────────────────────────
// Wraps the original excelExporter.js (generate styled .xlsx) plus
// the import-from-Excel logic (parse workbook, upsert to DB).
// ─────────────────────────────────────────────────────────────────────────────
const XLSX    = require('xlsx');
const pool    = require('../config/db');
const { generateExcel } = require('../utils/excelExporter');
const SPPGRepo    = require('../repositories/SPPGRepository');
const SasaranRepo = require('../repositories/SasaranRepository');
const LocationRepo = require('../repositories/LocationRepository');

/**
 * Generate a styled .xlsx buffer from current DB data.
 * @returns {Promise<Buffer>}
 */
async function exportToXlsx() {
  const [sppgData, sasaranData, relationsData] = await Promise.all([
    SPPGRepo.findAllForExport(),
    SasaranRepo.findAllForExport(),
    LocationRepo.findRelationsForExport(),
  ]);

  const buffer = await generateExcel({ sppgData, sasaranData, relationsData });
  return Buffer.from(buffer);
}

/**
 * Import SPPG & Sasaran rows from an Excel file buffer.
 * Upserts SPPG (updates coords if exists), skips duplicate Sasaran.
 *
 * @param {Buffer} fileBuffer  req.file.buffer
 * @returns {{ success: boolean, results: object }}
 */
async function importFromXlsx(fileBuffer) {
  const wb = XLSX.read(fileBuffer, { type: 'buffer' });
  const results = { sppg: { added: 0, skipped: 0 }, sasaran: { added: 0, skipped: 0 }, errors: [] };

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const sheetName of wb.SheetNames) {
      const ws   = wb.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json(ws, { defval: null });
      if (!rows.length) continue;

      const firstRow   = rows[0];
      const hasSPPG    = 'Nama SPPG'   in firstRow || 'nama_sppg'   in firstRow;
      const hasSekolah = 'Nama Sekolah' in firstRow || 'nama_sekolah' in firstRow ||
                         'Sekolah' in firstRow;

      // ── Import SPPG ──────────────────────────────────────────────────────
      if (hasSPPG) {
        for (const row of rows) {
          const nama   = (row['Nama SPPG']   || row['nama_sppg']   || '').toString().trim();
          const alamat = (row['Alamat']       || row['alamat']       || '').toString().trim();
          const lat    = parseFloat(row['Lat'] || row['latitude']  || row['Lat_SPPG'] || 0);
          const lng    = parseFloat(row['Lng'] || row['longitude'] || row['Long_SPPG'] || 0);
          const namaKa = (row['Nama Ka'] || row['nama_kepala'] || '').toString().trim() || null;
          const kec    = (row['Kecamatan'] || '').toString().trim();

          if (!nama) continue;

          // Upsert kelurahan/kecamatan jika ada
          let id_kelurahan = null;
          if (kec) {
            const kecRes = await client.query(
              'SELECT id_kecamatan FROM kecamatan WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1))',
              [kec]
            );
            if (kecRes.rows.length > 0) {
              id_kelurahan = null; // Simplified: skip kelurahan lookup for import
            }
          }

          // Cek duplikat
          const existing = await client.query(
            'SELECT id_sppg FROM sppg WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) AND datedeleted IS NULL',
            [nama]
          );
          if (existing.rows.length > 0) {
            // Update koordinat jika berubah
            await client.query(
              `UPDATE sppg SET latitude=$1, longitude=$2, nama_kepala=COALESCE($3,nama_kepala)
               WHERE id_sppg=$4`,
              [isNaN(lat) ? null : lat, isNaN(lng) ? null : lng, namaKa || null, existing.rows[0].id_sppg]
            );
            results.sppg.skipped++;
          } else {
            await client.query(
              `INSERT INTO sppg (id_kelurahan, nama, nama_kepala, alamat, latitude, longitude, isactive)
               VALUES ($1,$2,$3,$4,$5,$6,TRUE)`,
              [id_kelurahan, nama, namaKa, alamat || nama, isNaN(lat) ? null : lat, isNaN(lng) ? null : lng]
            );
            results.sppg.added++;
          }
        }
      }

      // ── Import Sasaran / Sekolah ─────────────────────────────────────────
      if (hasSekolah) {
        for (const row of rows) {
          const nama     = (row['Nama Sekolah'] || row['Sekolah'] || row['nama_sekolah'] || '').toString().trim();
          const alamat   = (row['Alamat'] || row['alamat'] || '').toString().trim();
          const lat      = parseFloat(row['Lat'] || row['latitude']  || row['Lat_Sekolah'] || 0);
          const lng      = parseFloat(row['Lng'] || row['longitude'] || row['Long_Sekolah'] || 0);
          const porsi    = parseInt(row['Jumlah Siswa'] || row['jumlahporsi'] || 0) || null;
          const namaSPPG = (row['SPPG Pengirim'] || row['Nama SPPG'] || '').toString().trim();

          if (!nama) continue;

          // Cari id_sppg
          let id_sppg = null;
          if (namaSPPG) {
            const spRes = await client.query(
              'SELECT id_sppg FROM sppg WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) AND datedeleted IS NULL',
              [namaSPPG]
            );
            if (spRes.rows.length > 0) id_sppg = spRes.rows[0].id_sppg;
          }

          // Cek duplikat
          const existing = await client.query(
            'SELECT id_sasaran FROM sasaran WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) AND id_sppg=$2 AND datedeleted IS NULL',
            [nama, id_sppg]
          );
          if (existing.rows.length > 0) {
            results.sasaran.skipped++;
          } else {
            await client.query(
              `INSERT INTO sasaran (id_sppg, nama, alamat, latitude, longitude, jumlahporsi, isactive)
               VALUES ($1,$2,$3,$4,$5,$6,TRUE)`,
              [id_sppg, nama, alamat || nama, isNaN(lat) ? null : lat, isNaN(lng) ? null : lng, porsi]
            );
            results.sasaran.added++;
          }
        }
      }
    }

    await client.query('COMMIT');
    return { success: true, results };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { exportToXlsx, importFromXlsx };
