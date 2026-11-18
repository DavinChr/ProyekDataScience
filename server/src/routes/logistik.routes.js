// routes/logistik.routes.js — Endpoints untuk integrasi & sinkronisasi modul optimasi logistik MBG
const router = require('express').Router();
const LogistikController = require('../controllers/LogistikController');
const { requireAdminOnly, requirePasswordSetup } = require('../middleware/authenticate');
const { syncLimiter } = require('../config/rateLimit');

router.get('/logistik/status',      requireAdminOnly, requirePasswordSetup, LogistikController.getStatus);
router.get('/logistik/summary',     requireAdminOnly, requirePasswordSetup, LogistikController.getSummary);
router.get('/logistik/assignments', requireAdminOnly, requirePasswordSetup, LogistikController.getAssignments);
router.post('/logistik/sync',        syncLimiter, requireAdminOnly, requirePasswordSetup, LogistikController.syncData);

module.exports = router;
