// routes/importExport.routes.js
const router                  = require('express').Router();
const ImportExportController  = require('../controllers/ImportExportController');
const { requirePermission }   = require('../middleware/authenticate');
const { upload }              = require('../lib/upload/multer');

// GET /api/export/xlsx
router.get('/export/xlsx', ImportExportController.exportXlsx);

// POST /api/import/excel — multer first, then RBAC check, then handler
router.post('/import/excel',
  upload.single('file'),
  requirePermission('create'),
  ImportExportController.importExcel
);

module.exports = router;
