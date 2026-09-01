// Custom error untuk kondisi 403 Forbidden (pengguna login tapi tidak punya hak akses)

class ForbiddenError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ForbiddenError';
  }
}

module.exports = ForbiddenError;
