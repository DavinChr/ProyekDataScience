// Layanan orkestrasi impor data massal V2 berbasis payload JSON (Distribusi, Buruan SAE, Pasar, Koperasi)
// Seluruh proses dieksekusi dalam satu transaksi atomik (BEGIN - COMMIT / ROLLBACK)

const pool = require('../../database/connection');
const DistribusiProcessor = require('./processors/DistribusiProcessor');
const KoperasiProcessor = require('./processors/KoperasiProcessor');
const BuruanSaeProcessor = require('./processors/BuruanSaeProcessor');
const { upsertPasar } = require('../../repositories/LocationRepository');
const kelurahanHelper = require('../../utils/kelurahanHelper');
const AuditLog = require('../../repositories/AuditLogRepository');

// Mencatat ringkasan eksekusi impor ke tabel import_logs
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
    console.error('[ImportServiceV2] Gagal menulis import log:', err);
  }
}

// Memproses payload data impor V2 dalam 1 transaksi database
exports.processImport = async (payload, adminId) => {
  const client = await pool.connect();
  let result = {
    distribusi: { sppg: { inserted: 0, updated: 0 }, sasaran: { inserted: 0, updated: 0 } },
    buruanSae: { inserted: 0, updated: 0 },
    pasar: { inserted: 0, updated: 0 },
    koperasi: { inserted: 0, updated: 0 },
  };

  try {
    // 1. Refresh cache pemetaan nama kelurahan ke id_kelurahan di memori
    await kelurahanHelper.refreshCache(client);

    await client.query('BEGIN');

    // 2. Proses data sheet Distribusi (SPPG & Sasaran)
    if (payload.distribusi && payload.distribusi.length > 0) {
      result.distribusi = await DistribusiProcessor.process(client, payload.distribusi);
    }

    // 3. Proses data sheet Buruan SAE
    if (payload.buruanSae && payload.buruanSae.length > 0) {
      result.buruanSae = await BuruanSaeProcessor.process(client, payload.buruanSae);
    }

    // 4. Proses data sheet Pasar
    if (payload.pasar && payload.pasar.length > 0) {
      const rows = kelurahanHelper.mapRows(payload.pasar, 'kelurahan');
      result.pasar = await upsertPasar(client, rows);
    }

    // 5. Proses data sheet Koperasi
    if (payload.koperasi && payload.koperasi.length > 0) {
      result.koperasi = await KoperasiProcessor.process(client, payload.koperasi);
    }

    await client.query('COMMIT');
    await logImport(client, adminId, payload, 'success', result);

    // Catat mutasi impor massal ke Audit Log terpadu
    const totalIns = (result.distribusi?.sppg?.inserted || 0) + (result.distribusi?.sasaran?.inserted || 0) +
      (result.buruanSae?.inserted || 0) + (result.pasar?.inserted || 0) + (result.koperasi?.inserted || 0);
    const totalUpd = (result.distribusi?.sppg?.updated || 0) + (result.distribusi?.sasaran?.updated || 0) +
      (result.buruanSae?.updated || 0) + (result.pasar?.updated || 0) + (result.koperasi?.updated || 0);

    await AuditLog.createLog({
      id_user: adminId || null,
      action: 'IMPORT',
      entity_type: 'import_massal',
      entity_name: payload?.filename || 'import_v2.json',
      note: `Impor massal berhasil: ${totalIns} ditambah, ${totalUpd} diperbarui across entitas.`,
      new_values: result,
    });

    return { success: true, message: 'Import berhasil', results: result };
  } catch (error) {
    await client.query('ROLLBACK');
    await logImport(client, adminId, payload, 'failed', null, error.message);

    await AuditLog.createLog({
      id_user: adminId || null,
      action: 'IMPORT',
      entity_type: 'import_massal',
      entity_name: payload?.filename || 'import_v2.json',
      note: `Impor massal gagal: ${error.message}`,
    });

    throw error;
  } finally {
    client.release();
  }
};
