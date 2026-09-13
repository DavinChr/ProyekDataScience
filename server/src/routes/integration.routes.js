// Routes untuk External Integration API
// Seluruh rute dilindungi dengan X-API-Key middleware dan rate limiter khusus

const router = require('express').Router();
const apiKeyAuth = require('../middleware/apiKeyAuth');
const { integrationLimiter } = require('../config/rateLimit');
const IntegrationController = require('../controllers/IntegrationController');

// Terapkan rate limiter dan autentikasi API Key untuk seluruh sub-rute integrasi
router.use(integrationLimiter);
router.use(apiKeyAuth);

router.get('/sppg',        IntegrationController.getSppg);
router.get('/sekolah',     IntegrationController.getSekolah);
router.get('/koperasi',    IntegrationController.getKoperasi);
router.get('/pasar',       IntegrationController.getPasar);
router.get('/buruan-sae',  IntegrationController.getBuruanSae);

module.exports = router;
