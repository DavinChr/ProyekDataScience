// routes/dashboard.routes.js
const router               = require('express').Router();
const DashboardController  = require('../controllers/DashboardController');

router.get('/stats',     DashboardController.getStats);
router.get('/relations', DashboardController.getRelations);

module.exports = router;
