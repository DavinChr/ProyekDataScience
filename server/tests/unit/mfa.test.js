/**
 * @file mfa.test.js
 * @description Unit test untuk modul kriptografi Multi-Factor Authentication (TOTP, AES-256-GCM, Recovery Codes)
 */

const assert = require('assert');
const {
  generateSecret,
  generateTOTP,
  verifyTOTP,
  encryptSecret,
  decryptSecret,
  buildOtpAuthUri,
  generateQRCode,
  generateRecoveryCodes,
  hashRecoveryCode,
} = require('../../src/lib/crypto/mfa');
const {
  signMfaSessionToken,
  verifyMfaSessionToken,
} = require('../../src/lib/crypto/jwt');

async function runMfaTests() {
  console.log('\n[Unit Test] Multi-Factor Authentication (MFA / TOTP)');

  // 1. Generate Secret
  const secret = generateSecret(32);
  assert.strictEqual(typeof secret, 'string', 'Secret harus bertipe string');
  assert.strictEqual(secret.length, 32, 'Panjang secret harus 32 karakter Base32');
  assert.match(secret, /^[A-Z2-7]+$/, 'Secret hanya boleh berisi karakter Base32 RFC 4648');
  console.log('✓ Test 1: Generate Base32 secret berhasil (160-bit entropy)');

  // 2. TOTP Generation & Verification
  const currentToken = generateTOTP(secret);
  assert.strictEqual(currentToken.length, 6, 'Token TOTP harus 6 digit');
  assert.match(currentToken, /^\d{6}$/, 'Token TOTP harus numerik');

  const isValidCurrent = verifyTOTP(currentToken, secret);
  assert.strictEqual(isValidCurrent, true, 'Token saat ini harus valid');

  const isInvalidWrong = verifyTOTP('000000', secret);
  // Bisa jadi 000000 kebetulan sama jika probabilitas 1 banding sejuta, pastikan beda:
  const wrongCode = currentToken === '123456' ? '654321' : '123456';
  assert.strictEqual(verifyTOTP(wrongCode, secret), false, 'Token sembarangan harus ditolak');
  assert.strictEqual(verifyTOTP('123', secret), false, 'Token kurang dari 6 digit harus ditolak');
  assert.strictEqual(verifyTOTP(null, secret), false, 'Token null harus ditolak');
  console.log('✓ Test 2: Validasi RFC 6238 TOTP berfungsi akurat');

  // 3. Time Window Drift Tolerance (±30s)
  const pastToken = generateTOTP(secret, 30, Date.now() - 30000);
  assert.strictEqual(verifyTOTP(pastToken, secret, 1), true, 'Toleransi window -1 step (30s) harus diterima');

  const farPastToken = generateTOTP(secret, 30, Date.now() - 120000); // 2 menit lalu
  assert.strictEqual(verifyTOTP(farPastToken, secret, 1), false, 'Token 2 menit lalu harus ditolak');
  console.log('✓ Test 3: Toleransi drift waktu window ±1 step bekerja sesuai spesifikasi');

  // 4. AES-256-GCM Encryption / Decryption
  const encrypted = encryptSecret(secret);
  assert.strictEqual(typeof encrypted, 'string', 'Ciphertext harus string terformat');
  const parts = encrypted.split(':');
  assert.strictEqual(parts.length, 3, 'Format encrypted secret harus iv:tag:ciphertext');

  const decrypted = decryptSecret(encrypted);
  assert.strictEqual(decrypted, secret, 'Hasil dekripsi AES-256-GCM harus identik dengan plaintext');
  console.log('✓ Test 4: Enkripsi simetris terotentikasi AES-256-GCM bekerja sempurna');

  // 5. Recovery Codes & Hashing
  const codes = generateRecoveryCodes(8);
  assert.strictEqual(codes.length, 8, 'Harus menghasilkan 8 recovery code');
  codes.forEach((c) => {
    assert.match(c, /^[a-f0-9]{4}-[a-f0-9]{4}$/, 'Format recovery code harus xxxx-xxxx');
  });

  const hash1 = hashRecoveryCode(codes[0]);
  const hash2 = hashRecoveryCode(codes[0].toUpperCase()); // Case insensitive
  assert.strictEqual(hash1, hash2, 'Hash recovery code harus case-insensitive');
  assert.strictEqual(hash1.length, 64, 'Hash harus berukuran 64 karakter hex (SHA-256)');
  console.log('✓ Test 5: Pembuatan dan hashing kode pemulihan (recovery codes) berhasil');

  // 6. OTP Auth URI & QR Code Generation
  const uri = buildOtpAuthUri('testuser', secret, 'MBG Bandung');
  assert.ok(uri.startsWith('otpauth://totp/MBG%20Bandung:testuser?secret='), 'URI otpauth harus sesuai format');
  const qrDataUrl = await generateQRCode(uri);
  assert.ok(qrDataUrl.startsWith('data:image/png;base64,'), 'QR Code harus berformat PNG data URL');
  console.log('✓ Test 6: Pembuatan URI otpauth dan QR code data URL berhasil');

  // 7. MFA Session Token
  const mfaSessionToken = signMfaSessionToken({ id: 99, username: 'tester' });
  const decoded = verifyMfaSessionToken(mfaSessionToken);
  assert.strictEqual(decoded.id, 99);
  assert.strictEqual(decoded.username, 'tester');
  assert.strictEqual(decoded.purpose, 'mfa_challenge');
  console.log('✓ Test 7: Sesi tantangan MFA (5-min token) terverifikasi aman');

  console.log('\nSemua 7 unit test Multi-Factor Authentication BERHASIL! ✅\n');
}

runMfaTests().catch((err) => {
  console.error('Test MFA Gagal:', err);
  process.exit(1);
});
