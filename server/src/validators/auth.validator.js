// validators/auth.validator.js — Validation for auth endpoints
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Validate login request body.
 * @returns {string|null} error message or null if valid
 */
function validateLoginInput({ username, password } = {}) {
  if (!username || !password) {
    return 'Username dan password diperlukan';
  }
  return null;
}

module.exports = { validateLoginInput };
