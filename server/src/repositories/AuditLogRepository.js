// repositories/AuditLogRepository.js — CRUD untuk tabel audit_logs
// Menyimpan riwayat semua operasi mutasi data (Create/Update/Delete/Bulk/Import/Restore)
// Dapat diakses oleh Admin & Super Admin untuk monitoring transparansi sistem.
// ─────────────────────────────────────────────────────────────────────────────
const pool = require('../database/connection');

/**
 * Catat satu entri audit log ke database.
 *
 * @param {object} log
 * @param {number|null}  log.id_user       - ID user yang melakukan aksi
 * @param {string|null}  log.username      - Snapshot username (fallback jika user dihapus)
 * @param {string}       log.action        - 'CREATE'|'UPDATE'|'DELETE'|'BULK_DELETE'|'IMPORT'|'RESTORE'
 * @param {string}       log.entity_type   - 'sppg'|'sasaran'|'koperasi'|'pasar'|'buruan_sae'|'backup'
 * @param {number|null}  log.entity_id     - PK entitas terdampak (null untuk BULK/IMPORT)
 * @param {string|null}  log.entity_name   - Snapshot nama entitas
 * @param {string|null}  log.ip_address    - IP request
 * @param {object|null}  log.old_values    - Data sebelum diubah (null untuk CREATE)
 * @param {object|null}  log.new_values    - Data setelah diubah (null untuk DELETE)
 * @param {string|null}  log.note          - Catatan tambahan
 * @param {object|null}  log.client        - pg PoolClient (jika dalam transaksi aktif)
 * @returns {Promise<object>}
 */
async function createLog({
  id_user     = null,
  username    = null,
  action,
  entity_type,
  entity_id   = null,
  entity_name = null,
  ip_address  = null,
  old_values  = null,
  new_values  = null,
  note        = null,
  client      = null,
}) {
  const db = client || pool;
  try {
    const res = await db.query(`
      INSERT INTO audit_logs (
        id_user, username, action, entity_type, entity_id, entity_name,
        ip_address, old_values, new_values, note
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      RETURNING *
    `, [
      id_user,
      username,
      action,
      entity_type,
      entity_id,
      entity_name,
      ip_address,
      old_values  ? JSON.stringify(old_values)  : null,
      new_values  ? JSON.stringify(new_values)  : null,
      note,
    ]);
    return res.rows[0];
  } catch (err) {
    // Log error ke console tapi JANGAN lempar ulang (audit log tidak boleh crash operasi utama)
    console.error('[AuditLog] Gagal mencatat audit log:', err.message);
    return null;
  }
}

/**
 * Ambil log audit terbaru dengan filter opsional.
 *
 * @param {object} opts
 * @param {number}  opts.limit       - Jumlah maksimum baris (default 100, max 1000)
 * @param {string}  opts.entity_type - Filter per tipe entitas
 * @param {string}  opts.action      - Filter per jenis aksi
 * @param {number}  opts.id_user     - Filter per user
 * @param {string}  opts.from        - ISO date string (tanggal mulai)
 * @param {string}  opts.to          - ISO date string (tanggal akhir)
 * @returns {Promise<object[]>}
 */
async function findRecent({ limit = 100, entity_type, action, id_user, from, to } = {}) {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (entity_type) { conditions.push(`al.entity_type = $${idx++}`); params.push(entity_type); }
  if (action)      { conditions.push(`al.action = $${idx++}`);      params.push(action); }
  if (id_user)     { conditions.push(`al.id_user = $${idx++}`);     params.push(id_user); }
  if (from)        { conditions.push(`al.created_at >= $${idx++}`); params.push(new Date(from)); }
  if (to)          { conditions.push(`al.created_at <= $${idx++}`); params.push(new Date(to)); }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const safeLimit = Math.min(parseInt(limit) || 100, 1000);
  params.push(safeLimit);

  const res = await pool.query(`
    SELECT
      al.*,
      u.username AS current_username
    FROM audit_logs al
    LEFT JOIN users u ON al.id_user = u.id_user
    ${where}
    ORDER BY al.created_at DESC
    LIMIT $${idx}
  `, params);
  return res.rows;
}

/**
 * Ambil riwayat seluruh aksi pada satu entitas spesifik.
 *
 * @param {string} entity_type - Tipe entitas
 * @param {number} entity_id   - ID entitas
 * @returns {Promise<object[]>}
 */
async function findByEntity(entity_type, entity_id) {
  const res = await pool.query(`
    SELECT
      al.*,
      u.username AS current_username
    FROM audit_logs al
    LEFT JOIN users u ON al.id_user = u.id_user
    WHERE al.entity_type = $1 AND al.entity_id = $2
    ORDER BY al.created_at DESC
  `, [entity_type, entity_id]);
  return res.rows;
}

/**
 * Statistik ringkasan audit log untuk dashboard admin.
 */
async function statistics() {
  const res = await pool.query(`
    SELECT
      COUNT(*)                                                           AS total_actions,
      COUNT(*) FILTER (WHERE action = 'CREATE')                         AS total_create,
      COUNT(*) FILTER (WHERE action = 'UPDATE')                         AS total_update,
      COUNT(*) FILTER (WHERE action = 'DELETE')                         AS total_delete,
      COUNT(*) FILTER (WHERE action = 'BULK_DELETE')                    AS total_bulk_delete,
      COUNT(*) FILTER (WHERE action = 'RESTORE')                        AS total_restore,
      COUNT(*) FILTER (WHERE created_at::date = CURRENT_DATE)           AS actions_today,
      MAX(created_at)                                                    AS last_action_at
    FROM audit_logs
  `);
  return res.rows[0];
}

module.exports = { createLog, findRecent, findByEntity, statistics };
