// services/import/ImportService.js — Import orchestrator
// ─────────────────────────────────────────────────────────────────────────────
// Single responsibility: coordinate parsing → routing → logging.
// Never touches HTTP request/response objects.
// Designed to be drop-in compatible with a job queue (Milestone 5).
// ─────────────────────────────────────────────────────────────────────────────
const pool = require('../../database/connection');
const { readExcelBuffer, sheetToJson } = require('../../lib/excel/reader');
const { validateXlsxMagicBytes, validateWorkbookShape } = require('../../validators/upload.validator');
const ImportLogRepo   = require('../../repositories/ImportLogRepository');
const SPPGProcessor   = require('./processors/SPPGProcessor');
const SasaranProcessor = require('./processors/SasaranProcessor');
const PasarProcessor  = require('./processors/PasarProcessor');
const BuruanProcessor = require('./processors/BuruanSaeProcessor');
const { SUPPORTED_VERSIONS } = require('../../config/import');

// ── Sheet name → processor mapping (stable, not header-sniffing) ────────────
// Keyed by the exact sheet name as it appears in the template.
const PROCESSOR_MAP = {
  'SPPG'      : SPPGProcessor,
  'Sekolah'   : SasaranProcessor,
  'Pasar'     : PasarProcessor,
  'Buruan SAE': BuruanProcessor,
};

/** Sheet names this pipeline explicitly ignores with a logged warning */
const KNOWN_UNSUPPORTED_SHEETS = new Set(['Koperasi', 'Metadata']);

/**
 * Parse the Metadata sheet and return { version, sheets }.
 * If the Metadata sheet is missing, returns null.
 *
 * Metadata sheet structure (2 columns: Key | Value):
 *   Version | 1.0
 *   Sheets  | SPPG,Sekolah,Pasar,Buruan SAE
 */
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
    sheets : meta['sheets']  ? meta['sheets'].split(',').map(s => s.trim()) : [],
  };
}

/**
 * Main import entry point.
 *
 * @param {Buffer} fileBuffer     req.file.buffer
 * @param {number|null} userId    req.userId (from requireAdminOnly)
 * @param {string} filename       req.file.originalname
 * @param {string|null} ipAddress req.ip
 * @returns {Promise<object>}     Structured result with per-entity stats and warnings
 */
async function importFromXlsx(fileBuffer, userId = null, filename = 'unknown', ipAddress = null) {
  const startTime = Date.now();

  // ── Step 0: Magic byte check ─────────────────────────────────────────────
  const magicErr = validateXlsxMagicBytes(fileBuffer);
  if (magicErr) {
    throw Object.assign(new Error(magicErr), { statusCode: 400 });
  }

  // ── Step 1: Parse workbook ───────────────────────────────────────────────
  const workbook = readExcelBuffer(fileBuffer);

  // ── Step 2: Shape limits check ───────────────────────────────────────────
  const shapeErr = validateWorkbookShape(workbook);
  if (shapeErr) {
    throw Object.assign(new Error(shapeErr), { statusCode: 400 });
  }

  // ── Step 3: Read Metadata sheet ──────────────────────────────────────────
  const meta = readMetadataSheet(workbook);
  const templateVer = meta?.version || null;

  if (templateVer && !SUPPORTED_VERSIONS.includes(templateVer)) {
    throw Object.assign(
      new Error(`Versi template tidak didukung: "${templateVer}". Versi yang didukung: ${SUPPORTED_VERSIONS.join(', ')}`),
      { statusCode: 400 }
    );
  }

  // ── Step 4: Route sheets and process ─────────────────────────────────────
  const results   = {};
  const warnings  = [];
  const logPromises = [];

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const sheetName of workbook.SheetNames) {
      // Skip metadata silently
      if (sheetName === 'Metadata') continue;

      const processor = PROCESSOR_MAP[sheetName];

      // ── Option C: Known unsupported sheet (e.g. Koperasi) ────────────────
      if (!processor) {
        const msg = `Sheet "${sheetName}" tidak didukung oleh pipeline import dan akan diabaikan.`;
        warnings.push(msg);
        console.warn(`[ImportService] WARNING: ${msg}`);

        // Write a warning log entry for traceability
        logPromises.push(
          ImportLogRepo.createLog({
            id_user      : userId,
            filename,
            entity_type  : sheetName.toLowerCase(),
            template_ver : templateVer,
            status       : 'warning',
            error_detail : msg,
            file_size    : fileBuffer.length,
            ip_address   : ipAddress,
          })
        );
        continue;
      }

      // ── Process recognized sheet ──────────────────────────────────────────
      const ws   = workbook.Sheets[sheetName];
      const rows = sheetToJson(ws, null);
      let entityResult;
      let status = 'success';
      let errorDetail = null;

      try {
        entityResult = await processor.process(client, rows, sheetName);
        if (entityResult.errored > 0) status = 'partial';
      } catch (err) {
        // Processor-level error (e.g. missing required header) — abort this sheet
        status      = 'failed';
        errorDetail = err.message;
        entityResult = { inserted: 0, updated: 0, skipped: 0, errored: rows.length, errors: [{ reason: err.message }] };
        console.error(`[ImportService] Sheet "${sheetName}" failed:`, err.message);
      }

      results[sheetName] = entityResult;

      logPromises.push(
        ImportLogRepo.createLog({
          id_user       : userId,
          filename,
          entity_type   : sheetName.toLowerCase(),
          template_ver  : templateVer,
          rows_inserted : entityResult.inserted,
          rows_updated  : entityResult.updated,
          rows_skipped  : entityResult.skipped,
          rows_errored  : entityResult.errored,
          status,
          error_detail  : errorDetail || (entityResult.errors.length ? JSON.stringify(entityResult.errors.slice(0, 10)) : null),
          duration_ms   : Date.now() - startTime,
          file_size     : fileBuffer.length,
          ip_address    : ipAddress,
        })
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    // Log the catastrophic failure before re-throwing
    await ImportLogRepo.createLog({
      id_user     : userId,
      filename,
      entity_type : 'unknown',
      template_ver: templateVer,
      status      : 'failed',
      error_detail: err.message,
      duration_ms : Date.now() - startTime,
      file_size   : fileBuffer.length,
      ip_address  : ipAddress,
    });
    throw err;
  } finally {
    client.release();
    // Fire log writes after DB transaction — non-blocking for warnings
    await Promise.allSettled(logPromises);
  }

  return {
    success : true,
    duration_ms: Date.now() - startTime,
    template_version: templateVer,
    warnings,
    results,
  };
}

module.exports = { importFromXlsx };
