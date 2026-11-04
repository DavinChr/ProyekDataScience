// Routes untuk API Key management
// Semua endpoint dilindungi requireAdminOnly (Admin / Super Admin)

const router = require('express').Router();
const ApiKeyController = require('../controllers/ApiKeyController');
const { requireAdminOnly, requirePasswordSetup } = require('../middleware/authenticate');

router.use(requirePasswordSetup);

router.post('/',                  requireAdminOnly, ApiKeyController.generate);
router.post('/generate',          requireAdminOnly, ApiKeyController.generate);
router.get('/',                   requireAdminOnly, ApiKeyController.list);
router.post('/:id/revoke',        requireAdminOnly, ApiKeyController.revoke);
router.delete('/:id',             requireAdminOnly, ApiKeyController.revoke);
router.post('/:id/regenerate',    requireAdminOnly, ApiKeyController.regenerate);

module.exports = router;
