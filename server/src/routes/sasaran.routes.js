// routes/sasaran.routes.js
const router              = require('express').Router();
const SasaranController   = require('../controllers/SasaranController');
const { requirePermission, requireAdminOnly, requirePasswordSetup } = require('../middleware/authenticate');

router.get('/',     SasaranController.getAll);
router.post('/',    requirePermission('create'), requirePasswordSetup, SasaranController.create);
router.put('/:id',  requirePermission('update'), requirePasswordSetup, SasaranController.update);

// Bulk soft-delete — Admin / Super Admin only (harus SEBELUM /:id)
router.delete('/bulk', requireAdminOnly, requirePasswordSetup, SasaranController.bulkDelete);
router.delete('/:id',  requirePermission('delete'), requirePasswordSetup, SasaranController.remove);

module.exports = router;

