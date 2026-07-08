// controllers/AuthController.js — Thin handler for auth endpoints
// ─────────────────────────────────────────────────────────────────────────────
const { handle }    = require('../middleware/errorHandler');
const { validateLoginInput } = require('../validators/auth.validator');
const AuthService   = require('../services/AuthService');

/**
 * POST /api/auth/login
 * Body: { username, password }
 * Response: { user: { id, username, email, role } } or 4xx
 */
const login = handle(async (req, res) => {
  const validationError = validateLoginInput(req.body);
  if (validationError) return res.status(400).json({ error: validationError });

  const result = await AuthService.login(req.body.username, req.body.password);
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json(result);
});

module.exports = { login };
