// services/import/ImportServiceV2.js — Import orchestrator v2 (JSON payload)
// ─────────────────────────────────────────────────────────────────────────────
// Menerima payload JSON yang sudah di-parse dari frontend (bukan file buffer).
// Membungkus seluruh proses dalam SATU transaksi ACID:
//   - Jika salah satu processor gagal → ROLLBACK semua
//   - Mencatat hasil (sukses/gagal) ke import_logs SETELAH transaksi selesai
//
// Perbedaan dari ImportService v1 (file-based):
//   v1: Menerima Buffer → parse workbook → process sheet-by-sheet (per-sheet commit)
//   v2: Menerima JSON payload → process semua dalam 1 transaksi → log hasilnya
// ─────────────────────────────────────────────────────────────────────────────
const pool                 = require('../../database/connection');
const ImportLogRepo        = require('../../repositories/ImportLogRepository');
const DistribusiProcessor  = require('./processors/DistribusiProcessor');
const BuruanSaeProcessor   = require('./processors/BuruanSaeProcessor');
const PasarProcessor       = require('./processors/PasarProcessor');
const KoperasiProcessor    = require('./processors/KoperasiProcessor');

// Versi template yang diterima oleh pipeline v2
const SUPPORTED_TEMPLATE_VERSIONS = ['2.0'];

/**
 * Validasi struktur payload yang masuk dari frontend.
 * Memastikan semua key yang dibutuhkan ada dan berupa array.
 *
 * @param {object} payload
 * @returns {string|null}  Error message atau null jika valid
 */
function validatePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return 'Payload tidak valid: bukan objek JSON.';
  }

  const requiredKeys = ['distribusi', 'buruanSae', 'pasar', 'koperasi'];
  for (const key of requiredKeys) {
    if (!Array.isArray(payload[key])) {
      return `Payload tidak valid: key "${key}" harus berupa array.`;
    }
  }

  // Validasi versi template jika disertakan
  if (payload.templateVersion && !SUPPORTED_TEMPLATE_VERSIONS.includes(payload.templateVersion)) {
    return (
      `Versi template tidak didukung: "${payload.templateVersion}". ` +
      `Gunakan template v${SUPPORTED_TEMPLATE_VERSIONS.join(' atau ')} ` +
      `dari /api/import/template.`
    );
  }

  // Cegah import total kosong
  const totalRows = (payload.distribusi?.length || 0) +
                    (payload.buruanSae?.length  || 0) +
                    (payload.pasar?.length       || 0) +
                    (payload.koperasi?.length    || 0);
  if (totalRows === 0) {
    return 'Payload kosong: tidak ada baris data di semua sheet.';
  }

  return null;
}

/**
 * Entry point utama pipeline import v2.
 *
 * @param {object} payload
 * @param {object[]} payload.distribusi     Baris dari sheet Distribusi
 * @param {object[]} payload.buruanSae      Baris dari sheet Buruan_Sae
 * @param {object[]} payload.pasar          Baris dari sheet Pasar
 * @param {object[]} payload.koperasi       Baris dari sheet Koperasi
 * @param {string}   [payload.filename]     Nama file asli
 * @param {string}   [payload.templateVersion]  Versi template
 * @param {number|null} userId              ID user dari req.userId
 * @param {string|null} ipAddress           IP address dari req.ip
 * @returns {Promise<object>}               Structured result
 */
async function processPayload(
  payload,
  userId      = null,
  ipAddress   = null
) {
  const startTime = Date.now();

  // ── Validasi payload ──────────────────────────────────────────────────────
  const validationError = validatePayload(payload);
  if (validationError) {
    const err = new Error(validationError);
    err.statusCode = 400;
    throw err;
  }

  const {
    distribusi       = [],
    buruanSae        = [],
    pasar            = [],
    koperasi         = [],
    filename         = 'unknown',
    templateVersion  = null,
  } = payload;

  const results  = {};
  const warnings = [];

  const client = await pool.connect();
  let commitSucceeded = false;

  try {
    await client.query('BEGIN');

    // ── 1. Sheet Distribusi (SPPG + Sasaran) ─────────────────────────────────
    if (distribusi.length > 0) {
      console.log(`[ImportServiceV2] Processing Distribusi: ${distribusi.length} rows`);
      const distResult = await DistribusiProcessor.process(client, distribusi, 'Distribusi');
      results.distribusi = distResult;
    } else {
      warnings.push('Sheet Distribusi kosong — tidak ada SPPG/Sasaran yang di-import.');
      results.distribusi = {
        sppg:    { inserted: 0, updated: 0 },
        sasaran: { inserted: 0, updated: 0, skipped: 0, errored: 0, errors: [] },
      };
    }

    // ── 2. Sheet Buruan SAE ───────────────────────────────────────────────────
    if (buruanSae.length > 0) {
      console.log(`[ImportServiceV2] Processing Buruan SAE: ${buruanSae.length} rows`);
      results.buruanSae = await BuruanSaeProcessor.process(client, buruanSae, 'Buruan_Sae');
    } else {
      results.buruanSae = { inserted: 0, updated: 0, skipped: 0, errored: 0, errors: [] };
    }

    // ── 3. Sheet Pasar ────────────────────────────────────────────────────────
    if (pasar.length > 0) {
      console.log(`[ImportServiceV2] Processing Pasar: ${pasar.length} rows`);
      results.pasar = await PasarProcessor.process(client, pasar, 'Pasar');
    } else {
      results.pasar = { inserted: 0, updated: 0, skipped: 0, errored: 0, errors: [] };
    }

    // ── 4. Sheet Koperasi ─────────────────────────────────────────────────────
    if (koperasi.length > 0) {
      console.log(`[ImportServiceV2] Processing Koperasi: ${koperasi.length} rows`);
      results.koperasi = await KoperasiProcessor.process(client, koperasi, 'Koperasi');
    } else {
      results.koperasi = { inserted: 0, updated: 0, skipped: 0, errored: 0, errors: [] };
    }

    await client.query('COMMIT');
    commitSucceeded = true;

  } catch (err) {
    // ── ROLLBACK jika ada error di mana pun ──────────────────────────────────
    try { await client.query('ROLLBACK'); } catch (_) { /* ignore rollback error */ }

    const durationMs = Date.now() - startTime;
    console.error('[ImportServiceV2] ROLLBACK karena error:', err.message);

    // Log kegagalan ke import_logs (di luar transaksi yang sudah di-rollback)
    await ImportLogRepo.createLog({
      id_user     : userId,
      filename,
      entity_type : 'all',
      template_ver: templateVersion,
      status      : 'failed',
      error_detail: err.message,
      duration_ms : durationMs,
      ip_address  : ipAddress,
    }).catch(logErr => console.error('[ImportServiceV2] Gagal menulis import_log:', logErr.message));

    throw err;

  } finally {
    client.release();
  }

  // ── Log sukses ke import_logs (di luar transaksi, non-blocking) ───────────
  const durationMs = Date.now() - startTime;

  if (commitSucceeded) {
    const totalInserted = sumStat(results, 'inserted');
    const totalUpdated  = sumStat(results, 'updated');
    const totalSkipped  = sumStat(results, 'skipped');
    const totalErrored  = sumStat(results, 'errored');

    const status = totalErrored > 0 ? 'partial' : 'success';

    // Kumpulkan semua error messages untuk dicatat
    const allErrors = collectAllErrors(results);

    await ImportLogRepo.createLog({
      id_user       : userId,
      filename,
      entity_type   : 'all',
      template_ver  : templateVersion,
      rows_inserted : totalInserted,
      rows_updated  : totalUpdated,
      rows_skipped  : totalSkipped,
      rows_errored  : totalErrored,
      status,
      error_detail  : allErrors.length ? JSON.stringify(allErrors.slice(0, 20)) : null,
      duration_ms   : durationMs,
      ip_address    : ipAddress,
    }).catch(logErr => console.error('[ImportServiceV2] Gagal menulis import_log:', logErr.message));
  }

  return {
    success          : true,
    duration_ms      : durationMs,
    template_version : templateVersion,
    warnings,
    results,
  };
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Jumlahkan sebuah properti statistik dari semua processor results.
 * Mendukung hasil nested (seperti results.distribusi.sppg.inserted).
 */
function sumStat(results, statKey) {
  let total = 0;
  for (const key of Object.keys(results)) {
    const r = results[key];
    if (r === null || r === undefined) continue;
    // Nested result (distribusi) — jumlahkan dari sub-objek
    if (key === 'distribusi') {
      total += (r.sppg?.[statKey]    || 0);
      total += (r.sasaran?.[statKey] || 0);
    } else {
      total += (r[statKey] || 0);
    }
  }
  return total;
}

/**
 * Kumpulkan semua error dari semua processor results menjadi array flat.
 */
function collectAllErrors(results) {
  const all = [];
  for (const [entityKey, r] of Object.entries(results)) {
    if (!r) continue;
    if (entityKey === 'distribusi') {
      if (r.sasaran?.errors?.length) {
        all.push(...r.sasaran.errors.map(e => ({ entity: 'sasaran', ...e })));
      }
    } else {
      if (r.errors?.length) {
        all.push(...r.errors.map(e => ({ entity: entityKey, ...e })));
      }
    }
  }
  return all;
}

module.exports = { processPayload, SUPPORTED_TEMPLATE_VERSIONS };
