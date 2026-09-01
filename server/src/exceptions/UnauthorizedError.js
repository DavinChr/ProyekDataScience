// Custom error untuk kondisi 401 Unauthorized (token tidak ada, salah, atau sudah kadaluarsa)

class UnauthorizedError extends Error {
  constructor(message) {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

module.exports = UnauthorizedError;
