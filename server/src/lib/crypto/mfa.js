// Utility kriptografi untuk Multi-Factor Authentication (RFC 6238 TOTP, AES-256-GCM, Recovery Codes)
// ponytail: TOTP menggunakan algoritma SHA-1 standar RFC 6238 interval 30 detik; jika perlu SHA-256 ubah algoritma HMAC dan parameter URI.

const crypto = require('crypto');
const QRCode = require('qrcode');
const { MFA_ENCRYPTION_KEY } = require('../../config/env');

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

// Decode string Base32 RFC 4648 ke Buffer biner
function base32Decode(str) {
  let bits = 0;
  let value = 0;
  const bytes = [];
  const clean = (str || '').replace(/=+$/, '').toUpperCase();
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

// Generate secret TOTP acak 160-bit (32 karakter Base32)
function generateSecret(length = 32) {
  const bytes = crypto.randomBytes(length);
  let result = '';
  for (let i = 0; i < length; i++) {
    result += BASE32_ALPHABET[bytes[i] % BASE32_ALPHABET.length];
  }
  return result;
}

// Hitung kode TOTP 6 digit pada interval waktu tertentu (default 30 detik)
function generateTOTP(secretBase32, timeStep = 30, time = Date.now()) {
  const counter = Math.floor(time / 1000 / timeStep);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const key = base32Decode(secretBase32);
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = (
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff)
  ) % 1000000;
  return code.toString().padStart(6, '0');
}

// Verifikasi kode TOTP dengan toleransi pergeseran waktu (window ±1 step = ±30 detik)
function verifyTOTP(token, secretBase32, window = 1) {
  if (!token || typeof token !== 'string') return false;
  const cleanToken = token.trim();
  if (cleanToken.length !== 6 || !/^\d{6}$/.test(cleanToken)) return false;

  const now = Date.now();
  for (let i = -window; i <= window; i++) {
    const expected = generateTOTP(secretBase32, 30, now + i * 30000);
    if (crypto.timingSafeEqual(Buffer.from(cleanToken), Buffer.from(expected))) {
      return true;
    }
  }
  return false;
}

// Enkripsi secret TOTP menggunakan AES-256-GCM terotentikasi
function encryptSecret(plaintextSecret) {
  const key = Buffer.from(MFA_ENCRYPTION_KEY, 'hex');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintextSecret, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

// Dekripsi secret TOTP terenkripsi
function decryptSecret(encryptedPayload) {
  const [ivHex, tagHex, cipherHex] = (encryptedPayload || '').split(':');
  if (!ivHex || !tagHex || !cipherHex) throw new Error('Format ciphertext MFA tidak valid');
  const key = Buffer.from(MFA_ENCRYPTION_KEY, 'hex');
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(tagHex, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(Buffer.from(cipherHex, 'hex')), decipher.final()]);
  return decrypted.toString('utf8');
}

// Format URI otpauth:// standard RFC 6238
function buildOtpAuthUri(username, secret, issuer = 'MBG Bandung') {
  const encIssuer = encodeURIComponent(issuer);
  const encUser = encodeURIComponent(username);
  return `otpauth://totp/${encIssuer}:${encUser}?secret=${secret}&issuer=${encIssuer}&algorithm=SHA1&digits=6&period=30`;
}

// Generate QR Code PNG Data URL (base64)
async function generateQRCode(uri) {
  return QRCode.toDataURL(uri, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 240,
    color: { dark: '#000000', light: '#ffffff' }
  });
}

// Generate kumpulan backup/recovery code (8 kode acak @ 8 karakter alfanumerik)
function generateRecoveryCodes(count = 8) {
  const codes = [];
  for (let i = 0; i < count; i++) {
    const raw = crypto.randomBytes(4).toString('hex'); // 8 hex chars
    codes.push(raw.slice(0, 4) + '-' + raw.slice(4)); // format: xxxx-xxxx
  }
  return codes;
}

// Hash kode recovery dengan SHA-256 untuk disimpan di DB
function hashRecoveryCode(code) {
  const clean = (code || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  return crypto.createHash('sha256').update(clean).digest('hex');
}

module.exports = {
  generateSecret,
  generateTOTP,
  verifyTOTP,
  encryptSecret,
  decryptSecret,
  buildOtpAuthUri,
  generateQRCode,
  generateRecoveryCodes,
  hashRecoveryCode,
};
