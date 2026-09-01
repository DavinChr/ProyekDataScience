// Custom error untuk kondisi 400 Bad Request (format data input dari pengguna tidak valid)

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
  }
}

module.exports = ValidationError;
