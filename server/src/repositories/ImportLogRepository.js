// Query database untuk pencatatan dan pelaporan riwayat impor berkas Excel (import_logs)
// Menyimpan jumlah baris sukses, gagal, durasi pemrosesan, dan status impor

const pool = require('../database/connection');
const { LOG_RETENTION_DAYS } = require('../config/import');

// Mencatat hasil jalannya satu proses impor berkas ke tabel import_logs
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

// Mengambil daftar log riwayat impor terbaru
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

// Mengambil detail satu entri log impor berdasarkan primary key (id_log)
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

// Membersihkan log impor lama yang sudah melewati batas retensi hari
async function deleteOldLogs(days = LOG_RETENTION_DAYS) {
  const res = await pool.query(`
    DELETE FROM import_logs
    WHERE created_at < NOW() - ($1 || ' days')::INTERVAL
    RETURNING id_log
  `, [days]);
  return res.rowCount;
}

// Menghitung statistik ringkasan impor untuk tampilan dashboard admin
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
