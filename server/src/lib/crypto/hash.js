// Utility pembuatan fingerprint hash SHA-256 untuk checksum atau token lookup

const crypto = require('crypto');

// Menghasilkan string hash SHA-256 (heksadesimal) dari teks input
exports.sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');
