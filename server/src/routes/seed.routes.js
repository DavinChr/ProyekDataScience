// routes/seed.routes.js — Dev-only: create dummy roles & users
const router         = require('express').Router();
const SeedController = require('../controllers/SeedController');

// POST /api/seed
// Note: add a NODE_ENV check here to disable in production if needed:
//   if (process.env.NODE_ENV === 'production') router.use((_, res) => res.status(404).json({ error: 'Not found' }));
router.post('/', SeedController.seed);

module.exports = router;
