// controllers/SeedController.js — Dev-only seed endpoint handler
// ─────────────────────────────────────────────────────────────────────────────
// Separated from AuthController: seed is NOT authentication.
// Easy to remove in production by excluding this route.
// ─────────────────────────────────────────────────────────────────────────────
const { handle }    = require('../middleware/errorHandler');
const AuthService   = require('../services/AuthService');

/**
 * POST /api/seed
 * Creates roles and dummy user accounts if they don't exist.
 * Only works in development (no production guard added here — add at route level).
 */
const seed = handle(async (req, res) => {
  const result = await AuthService.seedDevelopmentData();
  res.json(result);
});

module.exports = { seed };
