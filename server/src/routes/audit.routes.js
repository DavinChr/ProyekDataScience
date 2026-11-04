// routes/audit.routes.js — Audit Log endpoints (Admin & Super Admin only)
// ─────────────────────────────────────────────────────────────────────────────
const router          = require('express').Router();
const AuditController = require('../controllers/AuditController');
const { requireAdminOnly, requirePasswordSetup } = require('../middleware/authenticate');

router.use(requirePasswordSetup);

// Semua endpoint audit hanya bisa diakses Admin dan Super Admin
router.get('/audit/logs',              requireAdminOnly, AuditController.getLogs);
router.get('/audit/logs/entity/:id',   requireAdminOnly, AuditController.getEntityHistory);
router.get('/audit/stats',             requireAdminOnly, AuditController.getStats);

module.exports = router;
