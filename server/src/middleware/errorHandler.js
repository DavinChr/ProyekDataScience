// Wrapper fungsi asinkron (async wrapper) untuk menangkap error pada controller rute Express
// Mencegah penulisan try-catch berulang dan memetakan exception domain ke status HTTP yang sesuai

const NotFoundError = require('../exceptions/NotFoundError');
const ValidationError = require('../exceptions/ValidationError');
const ForbiddenError = require('../exceptions/ForbiddenError');
const UnauthorizedError = require('../exceptions/UnauthorizedError');

// Membungkus handler controller dalam blok try-catch
const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res, next);
  } catch (err) {
    console.error('[API ERROR]', err.message || err);

    // Pemetaan custom exception ke status kode HTTP
    if (err instanceof ValidationError) {
      return res.status(400).json({ error: err.message, detail: err.detail });
    }
    if (err instanceof UnauthorizedError) {
      return res.status(401).json({ error: err.message });
    }
    if (err instanceof ForbiddenError) {
      return res.status(403).json({ error: err.message });
    }
    if (err instanceof NotFoundError) {
      return res.status(404).json({ error: err.message });
    }

    // Default status 500 untuk error internal yang tidak terduga
    res.status(500).json({ error: 'Terjadi kesalahan pada server', message: err.message });
  }
};

module.exports = { handle };
