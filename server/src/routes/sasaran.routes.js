// routes/sasaran.routes.js
const router              = require('express').Router();
const SasaranController   = require('../controllers/SasaranController');
const { requirePermission, requireAdminOnly } = require('../middleware/authenticate');

router.get('/',     SasaranController.getAll);
router.post('/',    requirePermission('create'), SasaranController.create);
router.put('/:id',  requirePermission('update'), SasaranController.update);

// Bulk soft-delete — Admin / Super Admin only (harus SEBELUM /:id)
router.delete('/bulk', requireAdminOnly, SasaranController.bulkDelete);
router.delete('/:id',  requirePermission('delete'), SasaranController.remove);

module.exports = router;

