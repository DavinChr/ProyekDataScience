// repositories/ImportLogRepository.js — CRUD for the import_logs audit table
// ─────────────────────────────────────────────────────────────────────────────
// Run `npm run migrate` before using this repository to ensure the
// import_logs table exists (migration 001_create_import_logs.sql).
// ─────────────────────────────────────────────────────────────────────────────
const pool = require('../database/connection');
const { LOG_RETENTION_DAYS } = require('../config/import');

/**
 * Write a single import run record to import_logs.
 *
 * @param {object} log
 * @param {number|null}  log.id_user
 * @param {string}       log.filename
 * @param {string}       log.entity_type  — 'sppg'|'sekolah'|'pasar'|'buruan_sae'|'unknown'
 * @param {string|null}  log.template_ver
 * @param {number}       log.rows_inserted
 * @param {number}       log.rows_updated
 * @param {number}       log.rows_skipped
 * @param {number}       log.rows_errored
 * @param {string}       log.status        — 'success'|'partial'|'failed'|'warning'
 * @param {string|null}  log.error_detail
 * @param {number|null}  log.duration_ms
 * @param {number|null}  log.file_size
 * @param {string|null}  log.ip_address
 * @returns {Promise<object>}  The created row
 */
async function createLog({
  id_user      = null,
  filename,
  entity_type,
  template_ver = null,
  rows_inserted = 0,
  rows_updated  = 0,
  rows_skipped  = 0,
  rows_errored  = 0,
  status,
  error_detail  = null,
  duration_ms   = null,
  file_size     = null,
  ip_address    = null,
}) {
  const res = await pool.query(`
    INSERT INTO import_logs (
      id_user, filename, entity_type, template_ver,
      rows_inserted, rows_updated, rows_skipped, rows_errored,
      status, error_detail, duration_ms, file_size, ip_address
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
    RETURNING *
  `, [
    id_user, filename, entity_type, template_ver,
    rows_inserted, rows_updated, rows_skipped, rows_errored,
    status, error_detail, duration_ms, file_size, ip_address,
  ]);
  return res.rows[0];
}

/**
 * Fetch the most recent import log entries.
 * @param {number} limit  Max rows to return (default 50)
 * @returns {Promise<object[]>}
 */
async function findRecentLogs(limit = 50) {
  const res = await pool.query(`
    SELECT
      il.*,
      u.username AS uploaded_by
    FROM import_logs il
    LEFT JOIN users u ON il.id_user = u.id_user
    ORDER BY il.created_at DESC
    LIMIT $1
  `, [limit]);
  return res.rows;
}

/**
 * Fetch a single import log by its primary key.
 * @param {number} id  id_log
 * @returns {Promise<object|null>}
 */
async function findById(id) {
  const res = await pool.query(`
    SELECT
      il.*,
      u.username AS uploaded_by
    FROM import_logs il
    LEFT JOIN users u ON il.id_user = u.id_user
    WHERE il.id_log = $1
  `, [id]);
  return res.rows[0] || null;
}

/**
 * Delete import log rows older than LOG_RETENTION_DAYS.
 * Intended for scheduled maintenance (cron / manual admin call).
 * @param {number} days  Override retention days (defaults to config value)
 * @returns {Promise<number>}  Number of rows deleted
 */
async function deleteOldLogs(days = LOG_RETENTION_DAYS) {
  const res = await pool.query(`
    DELETE FROM import_logs
    WHERE created_at < NOW() - ($1 || ' days')::INTERVAL
    RETURNING id_log
  `, [days]);
  return res.rowCount;
}

/**
 * Aggregate statistics for the dashboard.
 * @returns {Promise<object>}
 */
async function statistics() {
  const res = await pool.query(`
    SELECT
      COUNT(*)                                                  AS total_imports,
      COUNT(*) FILTER (WHERE status = 'success')               AS total_success,
      COUNT(*) FILTER (WHERE status = 'failed')                AS total_failed,
      COUNT(*) FILTER (WHERE created_at::date = CURRENT_DATE)  AS imports_today,
      COALESCE(SUM(rows_inserted), 0)                          AS total_inserted,
      COALESCE(SUM(rows_updated),  0)                          AS total_updated,
      MAX(created_at)                                          AS last_import_at
    FROM import_logs
  `);
  return res.rows[0];
}

module.exports = { createLog, findRecentLogs, findById, deleteOldLogs, statistics };
