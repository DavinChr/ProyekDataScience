// Orkestrator alur impor berkas fisik Excel (.xlsx) di sisi backend (Pipeline V1)
// Membaca workbook, memvalidasi magic bytes dan versi template, mendistribusikan ke masing-masing processor, dan mencatat log

const pool = require('../../database/connection');
const { readExcelBuffer, sheetToJson } = require('../../lib/excel/reader');
const { validateXlsxMagicBytes, validateZipDecompressionLimit, validateWorkbookShape } = require('../../validators/upload.validator');
const ImportLogRepo = require('../../repositories/ImportLogRepository');
const SPPGProcessor = require('./processors/SPPGProcessor');
const SasaranProcessor = require('./processors/SasaranProcessor');
const PasarProcessor = require('./processors/PasarProcessor');
const BuruanProcessor = require('./processors/BuruanSaeProcessor');
const { SUPPORTED_VERSIONS } = require('../../config/import');

// Pemetaan nama sheet template ke processor entitas terkait
const PROCESSOR_MAP = {
  'SPPG': SPPGProcessor,
  'Sekolah': SasaranProcessor,
  'Pasar': PasarProcessor,
  'Buruan SAE': BuruanProcessor,
};

// Sheet yang diabaikan secara sengaja dengan pesan warning
const KNOWN_UNSUPPORTED_SHEETS = new Set(['Koperasi', 'Metadata']);

// Membaca metadata versi template dari hidden sheet 'Metadata'
function readMetadataSheet(workbook) {
  const ws = workbook.Sheets['Metadata'];
  if (!ws) return null;

  const rows = sheetToJson(ws, '');
  const meta = {};
  for (const row of rows) {
    const key = String(Object.values(row)[0] || '').trim();
    const val = String(Object.values(row)[1] || '').trim();
    if (key) meta[key.toLowerCase()] = val;
  }
  return {
    version: meta['version'] || null,
    sheets: meta['sheets'] ? meta['sheets'].split(',').map(s => s.trim()) : [],
  };
}

// Fungsi utama pemrosesan berkas fisik Excel
async function importFromXlsx(fileBuffer, userId = null, filename = 'unknown', ipAddress = null) {
  const startTime = Date.now();

  // 1. Validasi magic bytes file Excel (mencegah ekstensi palsu)
  const magicErr = validateXlsxMagicBytes(fileBuffer);
  if (magicErr) {
    throw Object.assign(new Error(magicErr), { statusCode: 400 });
  }

  // 1b. Validasi batas dekompresi arsip ZIP/XLSX (mencegah Zip Bomb / Decompression Bomb DoS)
  const zipErr = validateZipDecompressionLimit(fileBuffer);
  if (zipErr) {
    throw Object.assign(new Error(zipErr), { statusCode: 400 });
  }

  // 2. Parse workbook dan periksa batas ukuran shape
  const workbook = await readExcelBuffer(fileBuffer);
  const shapeErr = validateWorkbookShape(workbook);
  if (shapeErr) {
    throw Object.assign(new Error(shapeErr), { statusCode: 400 });
  }

  // 3. Periksa kecocokan versi template
  const meta = readMetadataSheet(workbook);
  const templateVer = meta?.version || null;

  if (templateVer && !SUPPORTED_VERSIONS.includes(templateVer)) {
    throw Object.assign(
      new Error(`Versi template tidak didukung: "${templateVer}". Versi yang didukung: ${SUPPORTED_VERSIONS.join(', ')}`),
      { statusCode: 400 }
    );
  }

  // 4. Proses masing-masing sheet dalam transaksi database
  const results = {};
  const warnings = [];
  const logPromises = [];

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const sheetName of workbook.SheetNames) {
      if (sheetName === 'Metadata') continue;

      const processor = PROCESSOR_MAP[sheetName];

      if (!processor) {
        const msg = `Sheet "${sheetName}" tidak didukung oleh pipeline import dan akan diabaikan.`;
        warnings.push(msg);
        console.warn(`[ImportService] WARNING: ${msg}`);

        logPromises.push(
          ImportLogRepo.createLog({
            id_user: userId,
            filename,
            entity_type: sheetName.toLowerCase(),
            template_ver: templateVer,
            status: 'warning',
            error_detail: msg,
            file_size: fileBuffer.length,
            ip_address: ipAddress,
          })
        );
        continue;
      }

      const ws = workbook.Sheets[sheetName];
      const rows = sheetToJson(ws, null);
      let entityResult;
      let status = 'success';
      let errorDetail = null;

      try {
        entityResult = await processor.process(client, rows, sheetName);
        if (entityResult.errored > 0) status = 'partial';
      } catch (err) {
        status = 'failed';
        errorDetail = err.message;
        entityResult = { inserted: 0, updated: 0, skipped: 0, errored: rows.length, errors: [{ reason: err.message }] };
        console.error(`[ImportService] Sheet "${sheetName}" gagal:`, err.message);
      }

      results[sheetName] = entityResult;

      logPromises.push(
        ImportLogRepo.createLog({
          id_user: userId,
          filename,
          entity_type: sheetName.toLowerCase(),
          template_ver: templateVer,
          rows_inserted: entityResult.inserted,
          rows_updated: entityResult.updated,
          rows_skipped: entityResult.skipped,
          rows_errored: entityResult.errored,
          status,
          error_detail: errorDetail || (entityResult.errors.length ? JSON.stringify(entityResult.errors.slice(0, 10)) : null),
          duration_ms: Date.now() - startTime,
          file_size: fileBuffer.length,
          ip_address: ipAddress,
        })
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    await ImportLogRepo.createLog({
      id_user: userId,
      filename,
      entity_type: 'unknown',
      template_ver: templateVer,
      status: 'failed',
      error_detail: err.message,
      duration_ms: Date.now() - startTime,
      file_size: fileBuffer.length,
      ip_address: ipAddress,
    });
    throw err;
  } finally {
    client.release();
    await Promise.allSettled(logPromises);
  }

  return {
    success: true,
    duration_ms: Date.now() - startTime,
    template_version: templateVer,
    warnings,
    results,
  };
}

module.exports = { importFromXlsx };
