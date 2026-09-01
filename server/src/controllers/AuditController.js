// Handler endpoint untuk history aktivitas dan audit log
// Khusus diakses oleh Admin dan Super Admin untuk memantau jejak perubahan data

const { handle } = require('../middleware/errorHandler');
const AuditLogRepo = require('../repositories/AuditLogRepository');

// Mengambil daftar history aktivitas
const getLogs = handle(async (req, res) => {
  const { limit, entity_type, action, id_user, from, to } = req.query;
  const logs = await AuditLogRepo.findRecent({ limit, entity_type, action, id_user, from, to });
  res.json({ success: true, count: logs.length, logs });
});

// Mengambil history lengkap pada satu objek data tertentu
const getEntityHistory = handle(async (req, res) => {
  const { id } = req.params;
  const entity = req.query.entity;
  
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

// Mengambil ringkasan statistik aktivitas audit
const getStats = handle(async (req, res) => {
  const stats = await AuditLogRepo.statistics();
  res.json({ success: true, stats });
});

module.exports = { getLogs, getEntityHistory, getStats };
