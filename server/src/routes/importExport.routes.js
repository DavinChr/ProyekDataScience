// routes/importExport.routes.js — Import, export, log, and template routes
// ─────────────────────────────────────────────────────────────────────────────
// RBAC matrix:
//   POST /import/excel       → requireAdminOnly (Admin, Super Admin only)
//   GET  /export/xlsx        → open (no role check)
//   GET  /import/logs        → requireAdminOnly
//   GET  /import/logs/:id    → requireAdminOnly
//   GET  /import/stats       → requireAdminOnly
//   GET  /import/template    → open (any role — enables download before login)
//
// SECURITY: requireAdminOnly is placed BEFORE multer on the upload route so
// unauthenticated requests are rejected before any file is parsed into memory.
// ─────────────────────────────────────────────────────────────────────────────
const router     = require('express').Router();
const ctrl       = require('../controllers/ImportExportController');
const { requireAdminOnly } = require('../middleware/authenticate');
const { upload }           = require('../lib/upload/multer');

// ── Export ────────────────────────────────────────────────────────────────────
router.get('/export/xlsx', ctrl.exportXlsx);

// ── Import (Admin / Super Admin only) ─────────────────────────────────────────
// requireAdminOnly → upload.single (multer) → handler
// Auth check BEFORE file parsing — prevents DoS via unauthenticated uploads
router.post('/import/excel',
  requireAdminOnly,
  upload.single('file'),
  ctrl.importExcel
);

// ── Import Logs (Admin only) ──────────────────────────────────────────────────
router.get('/import/logs',     requireAdminOnly, ctrl.getImportLogs);
router.get('/import/logs/:id', requireAdminOnly, ctrl.getImportLogById);
router.get('/import/stats',    requireAdminOnly, ctrl.getImportStats);

// ── Template (public — enable download for any user) ──────────────────────────
router.get('/import/template', ctrl.getImportTemplate);

module.exports = router;
