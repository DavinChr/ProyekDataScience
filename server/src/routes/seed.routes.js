// routes/seed.routes.js — Dev-only: create dummy roles & users
// SECURITY: Endpoint ini HANYA aktif di mode development.
// Di production, request ke endpoint ini akan ditolak dengan 404.

const router         = require('express').Router();
const { NODE_ENV }   = require('../config/env');
const SeedController = require('../controllers/SeedController');

if (NODE_ENV !== 'production') {
  // POST /api/seed — hanya tersedia di development/test
  router.post('/', SeedController.seed);
} else {
  // Production: sembunyikan endpoint seed sepenuhnya
  router.post('/', (req, res) => res.status(404).json({ error: 'Not Found' }));
}

module.exports = router;
