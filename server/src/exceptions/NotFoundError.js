// Custom error untuk kondisi 404 Not Found (data atau entitas yang dicari tidak ditemukan di database)

class NotFoundError extends Error {
  constructor(message) {
    super(message);
    this.name = 'NotFoundError';
  }
}

module.exports = NotFoundError;
