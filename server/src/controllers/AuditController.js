// controllers/AuditController.js — Endpoint untuk melihat Riwayat Aktivitas (Audit Log)
// Hanya dapat diakses oleh Admin dan Super Admin.
// ─────────────────────────────────────────────────────────────────────────────
const { handle }   = require('../middleware/errorHandler');
const AuditLogRepo = require('../repositories/AuditLogRepository');

/**
 * GET /api/audit/logs
 * Query params opsional:
 *   limit       : Jumlah baris (default 100, max 1000)
 *   entity_type : Filter tipe entitas (sppg|sasaran|koperasi|pasar|buruan_sae)
 *   action      : Filter aksi (CREATE|UPDATE|DELETE|BULK_DELETE|IMPORT|RESTORE)
 *   id_user     : Filter per user ID
 *   from        : ISO date string (tanggal mulai, contoh: 2025-01-01)
 *   to          : ISO date string (tanggal akhir, contoh: 2025-12-31)
 */
const getLogs = handle(async (req, res) => {
  const { limit, entity_type, action, id_user, from, to } = req.query;
  const logs = await AuditLogRepo.findRecent({ limit, entity_type, action, id_user, from, to });
  res.json({ success: true, count: logs.length, logs });
});

/**
 * GET /api/audit/logs/entity/:id?entity=sppg
 * Riwayat lengkap aksi pada satu entitas spesifik.
 * Query params:
 *   entity : Tipe entitas (sppg|sasaran|koperasi|pasar|buruan_sae) [wajib]
 */
const getEntityHistory = handle(async (req, res) => {
  const { id }     = req.params;
  const entity     = req.query.entity;
  if (!entity) {
    return res.status(400).json({ error: 'Query param "entity" wajib diisi (contoh: ?entity=sppg)' });
  }
  const entityId = parseInt(id);
  if (isNaN(entityId)) {
    return res.status(400).json({ error: 'ID entitas tidak valid' });
  }
  const logs = await AuditLogRepo.findByEntity(entity, entityId);
  res.json({ success: true, entity_type: entity, entity_id: entityId, count: logs.length, logs });
});

/**
 * GET /api/audit/stats
 * Ringkasan statistik audit log untuk dashboard.
 */
const getStats = handle(async (req, res) => {
  const stats = await AuditLogRepo.statistics();
  res.json({ success: true, stats });
});

module.exports = { getLogs, getEntityHistory, getStats };
