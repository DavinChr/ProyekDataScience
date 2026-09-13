// Utility pembuatan hash SHA-256 untuk checksum atau token lookup

const crypto = require('crypto');

// Menghasilkan string hash SHA-256 (heksadesimal) dari teks input (digunakan auth existing)
exports.sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');

// Validasi dan pengambilan secret HMAC-SHA256 untuk API Key
function getApiKeyHmacSecret() {
  const secret = process.env.API_KEY_HMAC_SECRET;
  if (!secret) {
    throw new Error('Konfigurasi Keamanan Error: API_KEY_HMAC_SECRET wajib dikonfigurasi pada environment variables.');
  }
  if (typeof secret !== 'string' || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error('Konfigurasi Keamanan Error: API_KEY_HMAC_SECRET harus memiliki panjang minimal 32 karakter.');
  }
  return secret;
}

// Menghasilkan string HMAC-SHA256 (heksadesimal) untuk API Key menggunakan server-side secret
exports.hmacSha256 = (rawKey, customSecret = null) => {
  const secret = customSecret || getApiKeyHmacSecret();
  return crypto.createHmac('sha256', secret).update(rawKey).digest('hex');
};

exports.getApiKeyHmacSecret = getApiKeyHmacSecret;

