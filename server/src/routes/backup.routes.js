// routes/backup.routes.js — Backup & Point-in-Time Restore endpoints
// ─────────────────────────────────────────────────────────────────────────────
// RBAC matrix:
//   POST /backup/create   → requireAdminOnly      (Admin & Super Admin)
//   GET  /backup/list     → requireAdminOnly      (Admin & Super Admin)
//   POST /backup/restore  → requireSuperAdminOnly (Super Admin SAJA — operasi destruktif)
// ─────────────────────────────────────────────────────────────────────────────
const router            = require('express').Router();
const BackupController  = require('../controllers/BackupController');
const { requireAdminOnly, requireSuperAdminOnly, requirePasswordSetup } = require('../middleware/authenticate');

router.post('/backup/create',   requireAdminOnly,       requirePasswordSetup, BackupController.createSnapshot);
router.get('/backup/list',      requireAdminOnly,       requirePasswordSetup, BackupController.listSnapshots);
router.post('/backup/restore',  requireSuperAdminOnly,  requirePasswordSetup, BackupController.restoreSnapshot);

module.exports = router;
