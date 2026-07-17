const pool = require('../../database/connection');
const DistribusiProcessor = require('./processors/DistribusiProcessor');
const KoperasiProcessor = require('./processors/KoperasiProcessor');
const BuruanSaeProcessor = require('./processors/BuruanSaeProcessor');
const { upsertPasar } = require('../../repositories/LocationRepository');
const kelurahanHelper = require('../../utils/kelurahanHelper');

/**
 * Mencatat log import ke tabel import_logs.
 */
async function logImport(client, id_user, payload, status, resultData, errorMsg = null) {
  try {
    let inserted = 0, updated = 0;
    if (resultData) {
      inserted = (resultData.distribusi?.sppg?.inserted || 0) + (resultData.distribusi?.sasaran?.inserted || 0) +
                 (resultData.buruanSae?.inserted || 0) + (resultData.pasar?.inserted || 0) + (resultData.koperasi?.inserted || 0);
      updated = (resultData.distribusi?.sppg?.updated || 0) + (resultData.distribusi?.sasaran?.updated || 0) +
                (resultData.buruanSae?.updated || 0) + (resultData.pasar?.updated || 0) + (resultData.koperasi?.updated || 0);
    }
    await client.query(`
      INSERT INTO import_logs (id_user, filename, entity_type, template_ver, rows_inserted, rows_updated, status, error_detail, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
    `, [
      id_user,
      payload?.filename || 'import_v2.json',
      'all_entities',
      payload?.templateVersion || '2.0',
      inserted,
      updated,
      status,
      errorMsg ? errorMsg : (resultData ? JSON.stringify(resultData) : null)
    ]);
  } catch (err) {
    console.error('[ImportServiceV2] Failed to write import log:', err);
  }
}

/**
 * Memproses payload import V2 dalam 1 transaksi database.
 * Jika ada error pada tipe data atau null constraint, proses dibatalkan (ROLLBACK).
 */
exports.processImport = async (payload, adminId) => {
  const client = await pool.connect();
  let result = {
    distribusi: { sppg: { inserted: 0, updated: 0 }, sasaran: { inserted: 0, updated: 0 } },
    buruanSae:  { inserted: 0, updated: 0 },
    pasar:      { inserted: 0, updated: 0 },
    koperasi:   { inserted: 0, updated: 0 },
  };

  try {
    // 1. Persiapkan mapping kelurahan di memory agar lebih cepat
    await kelurahanHelper.refreshCache(client);

    await client.query('BEGIN');

    // 2. Proses sheet Distribusi
    if (payload.distribusi && payload.distribusi.length > 0) {
      result.distribusi = await DistribusiProcessor.process(client, payload.distribusi);
    }

    // 3. Proses sheet Buruan_Sae
    if (payload.buruanSae && payload.buruanSae.length > 0) {
      result.buruanSae = await BuruanSaeProcessor.process(client, payload.buruanSae);
    }

    // 4. Proses sheet Pasar
    if (payload.pasar && payload.pasar.length > 0) {
      const rows = kelurahanHelper.mapRows(payload.pasar, 'kelurahan');
      result.pasar = await upsertPasar(client, rows);
    }

    // 5. Proses sheet Koperasi
    if (payload.koperasi && payload.koperasi.length > 0) {
      result.koperasi = await KoperasiProcessor.process(client, payload.koperasi);
    }

    await client.query('COMMIT');
    await logImport(client, adminId, payload, 'SUCCESS', result);
    
    return { success: true, message: 'Import berhasil', results: result };
  } catch (error) {
    await client.query('ROLLBACK');
    await logImport(client, adminId, payload, 'FAILED', null, error.message);
    throw error;
  } finally {
    client.release();
  }
};
