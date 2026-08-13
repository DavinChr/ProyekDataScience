// controllers/BackupController.js — Endpoint untuk Backup & Point-in-Time Restore
// ─────────────────────────────────────────────────────────────────────────────
// RBAC:
//   POST /backup/create   → requireAdminOnly (Admin & Super Admin)
//   GET  /backup/list     → requireAdminOnly (Admin & Super Admin)
//   POST /backup/restore  → requireSuperAdminOnly (Super Admin SAJA)
// ─────────────────────────────────────────────────────────────────────────────
const { handle }      = require('../middleware/errorHandler');
const BackupService   = require('../services/BackupService');

/**
 * POST /api/backup/create
 * Membuat snapshot JSON dari seluruh data aktif saat ini.
 * RBAC: Admin & Super Admin
 */
const createSnapshot = handle(async (req, res) => {
  const result = await BackupService.createSnapshot(
    req.userId || null,
    req.ip || req.headers['x-forwarded-for'] || null
  );
  res.status(201).json({
    success:    true,
    message:    `Snapshot berhasil dibuat: ${result.filename}`,
    snapshotId: result.snapshotId,
    filename:   result.filename,
    sizeKb:     (result.size / 1024).toFixed(1),
    counts:     result.counts,
  });
});

/**
 * GET /api/backup/list
 * Menampilkan daftar semua snapshot yang tersedia.
 * RBAC: Admin & Super Admin
 */
const listSnapshots = handle(async (req, res) => {
  const snapshots = BackupService.listSnapshots();
  res.json({ success: true, count: snapshots.length, snapshots });
});

/**
 * POST /api/backup/restore
 * Restore database ke snapshot tertentu.
 * OPERASI DESTRUKTIF — hanya Super Admin yang bisa memicu.
 *
 * Body: {
 *   snapshotId:    string  — nama file snapshot (misal: "backup_2025-01-01T12-00-00.json")
 *   confirmation:  string  — HARUS berisi teks persis "KONFIRMASI RESTORE"
 * }
 *
 * RBAC: Super Admin ONLY
 */
const restoreSnapshot = handle(async (req, res) => {
  const { snapshotId, confirmation } = req.body;

  if (!snapshotId) {
    return res.status(400).json({ error: 'snapshotId wajib diisi' });
  }
  if (!confirmation) {
    return res.status(400).json({
      error: 'Konfirmasi wajib diisi. Ketik persis: "KONFIRMASI RESTORE"',
      hint:  'Ini adalah operasi destruktif yang tidak dapat dibatalkan.',
    });
  }

  const result = await BackupService.restoreSnapshot(
    snapshotId,
    req.userId,
    confirmation,
    req.ip || req.headers['x-forwarded-for'] || null
  );

  res.json({
    success:        true,
    message:        `Database berhasil di-restore ke snapshot ${snapshotId}`,
    restoredFrom:   result.restoredFrom,
    emergencyBackup: result.emergencyBackup,
    restored:       result.restored,
  });
});

module.exports = { createSnapshot, listSnapshots, restoreSnapshot };
