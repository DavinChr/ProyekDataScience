// routes/sasaran.routes.js
const router              = require('express').Router();
const SasaranController   = require('../controllers/SasaranController');
const { requirePermission } = require('../middleware/authenticate');

router.get('/',     SasaranController.getAll);
router.post('/',    requirePermission('create'), SasaranController.create);
router.put('/:id',  requirePermission('update'), SasaranController.update);
router.delete('/:id', requirePermission('delete'), SasaranController.remove);

module.exports = router;
