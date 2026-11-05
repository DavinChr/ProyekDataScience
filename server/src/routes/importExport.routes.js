// routes/importExport.routes.js — Import, export, log, and template routes
// ─────────────────────────────────────────────────────────────────────────────
// RBAC matrix:
//   POST /import/excel       → requireAdminOnly (Admin, Super Admin only) [v1: multipart]
//   POST /import/v2          → requireAdminOnly (Admin, Super Admin only) [v2: JSON body]
//   GET  /export/xlsx        → open (no role check)
//   GET  /import/logs        → requireAdminOnly
//   GET  /import/logs/:id    → requireAdminOnly
//   GET  /import/stats       → requireAdminOnly
//   GET  /import/template    → open (any role — enables download before login)
//
// SECURITY: requireAdminOnly is placed BEFORE any parser middleware so
// unauthenticated requests are rejected before any payload is read.
// ─────────────────────────────────────────────────────────────────────────────
const express    = require('express');
const router     = express.Router();
const ctrl       = require('../controllers/ImportExportController');
const ctrlV2     = require('../controllers/ImportControllerV2');
const { requireAuth, requireAdminOnly, requirePasswordSetup, requirePermission } = require('../middleware/authenticate');
const { upload }           = require('../lib/upload/multer');
const { importLimiter, importConcurrencyGuard } = require('../config/rateLimit');

// ── Export (Authorized users with export permission: Admin, Super Admin, Editor) ─
router.get('/export/xlsx', requirePermission('export'), requirePasswordSetup, ctrl.exportXlsx);

// ── Import v1 (Admin / Super Admin only) — multipart file upload ──────────────
// requireAdminOnly → upload.single (multer) → handler
// Auth check BEFORE file parsing — prevents DoS via unauthenticated uploads
router.post('/import/excel',
  requireAdminOnly,
  importLimiter,
  importConcurrencyGuard,
  requirePasswordSetup,
  upload.single('file'),
  ctrl.importExcel
);

// ── Import v2 (Admin / Super Admin only) — JSON payload from frontend ─────────
// Frontend parses Excel with xlsx library, sends structured JSON.
// express.json({ limit: '10mb' }) applied AFTER auth check for safety.
router.post('/import/v2',
  requireAdminOnly,
  importLimiter,
  importConcurrencyGuard,
  requirePasswordSetup,
  express.json({ limit: '10mb' }),
  ctrlV2.importExcelV2
);

// ── Import Logs (Admin only) ──────────────────────────────────────────────────
router.get('/import/logs',     requireAdminOnly, requirePasswordSetup, ctrl.getImportLogs);
router.get('/import/logs/:id', requireAdminOnly, requirePasswordSetup, ctrl.getImportLogById);
router.get('/import/stats',    requireAdminOnly, requirePasswordSetup, ctrl.getImportStats);

// ── Template (public — enable download for any user) ──────────────────────────
router.get('/import/template', ctrl.getImportTemplate);

module.exports = router;
