// Validasi payload input untuk endpoint autentikasi

// Memvalidasi keberadaan username dan password pada body login
function validateLoginInput({ username, password } = {}) {
  if (!username || !password) {
    return 'Username dan password diperlukan';
  }
  return null;
}

module.exports = { validateLoginInput };
