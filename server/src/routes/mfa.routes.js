// Rute endpoint Multi-Factor Authentication (MFA / TOTP)
const router = require('express').Router();
const MfaController = require('../controllers/MfaController');
const { requireAuth } = require('../middleware/authenticate');
const { mfaLimiter } = require('../config/rateLimit');

// Endpoint terbuka dengan token sesi tantangan (challenge) login
router.post('/verify', mfaLimiter, MfaController.verify);
router.post('/recover', mfaLimiter, MfaController.recover);

// Endpoint terproteksi (pengguna sudah login ke sistem)
router.get('/status', requireAuth, MfaController.status);
router.post('/setup', requireAuth, MfaController.setup);
router.post('/confirm', requireAuth, MfaController.confirmSetup);
router.post('/disable', requireAuth, MfaController.disable);
router.post('/regenerate-codes', requireAuth, MfaController.regenerateCodes);

module.exports = router;
