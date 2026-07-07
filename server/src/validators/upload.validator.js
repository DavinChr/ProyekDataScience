// validators/upload.validator.js — Validation for file uploads
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Validate that a file was provided in the request.
 * @param {Express.Multer.File|undefined} file  req.file
 * @returns {string|null} Error message or null if valid
 */
function validateFilePresent(file) {
  if (!file) return 'File tidak ditemukan';
  return null;
}

module.exports = { validateFilePresent };
