// tests/integration/mfa_flow.test.js — E2E Integration test for MFA / TOTP flow
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

const http = require('http');
const app = require('../../app');
const pool = require('../../src/database/connection');
const { generateTOTP } = require('../../src/lib/crypto/mfa');
const { signAccessToken, signMfaSessionToken } = require('../../src/lib/crypto/jwt');

let passed = 0;
let failed = 0;

function assert(condition, label) {
  if (condition) {
    console.log(`  ✓ ${label}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${label}`);
    failed++;
  }
}

function makeRequest(server, options, body = null) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const reqOpts = {
      hostname: '127.0.0.1',
      port: addr.port,
      path: options.path,
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    };

    const req = http.request(reqOpts, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(data); } catch (_) { json = data; }
        resolve({ status: res.statusCode, headers: res.headers, body: json });
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}


async function runMfaFlowTest() {
  console.log('\n[MFA / TOTP End-to-End Integration Tests]');

  const server = http.createServer(app);
  await new Promise(r => server.listen(0, '127.0.0.1', r));

  let testUser = null;
  let authToken = null;
  let totpSecret = null;
  let recoveryCodes = null;
  let mfaSessionToken = null;

  try {
    const uRes = await pool.query(
      `SELECT u.id_user, u.username, u.email, r.nama as role_nama
       FROM users u
       JOIN roles r ON u.id_role = r.id_role
       WHERE r.nama IN ('Admin', 'Super Admin') AND u.isactive = TRUE
       LIMIT 1`
    );
    if (!uRes.rows.length) throw new Error('User admin tidak ditemukan di DB');
    testUser = uRes.rows[0];

    await pool.query('UPDATE users SET mfa_enabled = FALSE, mfa_secret_enc = NULL, mfa_enabled_at = NULL WHERE id_user = $1', [testUser.id_user]);
    await pool.query('DELETE FROM user_recovery_codes WHERE id_user = $1', [testUser.id_user]);
    await pool.query('DELETE FROM mfa_attempts WHERE id_user = $1', [testUser.id_user]);

    authToken = signAccessToken({ id: testUser.id_user, role: testUser.role_nama }).token;

    // 1. Status Awal
    const status1 = await makeRequest(server, {
      path: '/api/auth/mfa/status',
      method: 'GET',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert(status1.status === 200, 'GET /api/auth/mfa/status mengembalikan 200');
    assert(status1.body.mfaEnabled === false, 'MFA awalnya berstatus nonaktif');

    // 2. Setup
    const setupRes = await makeRequest(server, {
      path: '/api/auth/mfa/setup',
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert(setupRes.status === 200, 'POST /api/auth/mfa/setup mengembalikan 200');
    assert(typeof setupRes.body.secret === 'string' && setupRes.body.secret.length === 32, 'Setup mengembalikan secret Base32');
    assert(setupRes.body.qrCode.startsWith('data:image/png;base64,'), 'Setup mengembalikan QR code Data URL PNG');
    totpSecret = setupRes.body.secret;

    // 3. Confirm Gagal
    const failConfirm = await makeRequest(server, {
      path: '/api/auth/mfa/confirm',
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    }, { token: '999999' });
    assert(failConfirm.status === 400, 'Konfirmasi dengan token salah ditolak (HTTP 400)');

    // 4. Confirm Berhasil
    const validOtp = generateTOTP(totpSecret);
    const okConfirm = await makeRequest(server, {
      path: '/api/auth/mfa/confirm',
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    }, { token: validOtp });
    assert(okConfirm.status === 200, 'Konfirmasi dengan token valid berhasil');
    assert(Array.isArray(okConfirm.body.recoveryCodes) && okConfirm.body.recoveryCodes.length === 8, 'Mendapatkan 8 recovery codes');
    recoveryCodes = okConfirm.body.recoveryCodes;

    // 5. Cek Status Aktif
    const status2 = await makeRequest(server, {
      path: '/api/auth/mfa/status',
      method: 'GET',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert(status2.body.mfaEnabled === true, 'Status MFA aktif');
    assert(status2.body.remainingRecoveryCodes === 8, 'Sisa recovery codes adalah 8');

    // 6. Challenge Verification
    mfaSessionToken = signMfaSessionToken({ id: testUser.id_user, username: testUser.username });
    const verifyRes = await makeRequest(server, {
      path: '/api/auth/mfa/verify',
      method: 'POST',
    }, { mfaSessionToken, token: generateTOTP(totpSecret) });
    assert(verifyRes.status === 200, 'POST /api/auth/mfa/verify berhasil');
    assert(typeof verifyRes.body.accessToken === 'string', 'MFA verify mengembalikan accessToken');

    // 7. Recovery Code Verification
    const recoverRes = await makeRequest(server, {
      path: '/api/auth/mfa/recover',
      method: 'POST',
    }, { mfaSessionToken, recoveryCode: recoveryCodes[0] });
    assert(recoverRes.status === 200, 'POST /api/auth/mfa/recover berhasil');
    assert(recoverRes.body.remainingCodes === 7, 'Sisa kode berkurang menjadi 7');

    const reuseRes = await makeRequest(server, {
      path: '/api/auth/mfa/recover',
      method: 'POST',
    }, { mfaSessionToken, recoveryCode: recoveryCodes[0] });
    assert(reuseRes.status === 401, 'Penggunaan kembali kode pemulihan ditolak');

  } finally {
    if (testUser) {
      await pool.query('UPDATE users SET mfa_enabled = FALSE, mfa_secret_enc = NULL, mfa_enabled_at = NULL WHERE id_user = $1', [testUser.id_user]);
      await pool.query('DELETE FROM user_recovery_codes WHERE id_user = $1', [testUser.id_user]);
      await pool.query('DELETE FROM mfa_attempts WHERE id_user = $1', [testUser.id_user]);
    }
    server.close();
    await pool.end();
  }

  console.log(`\nHasil: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
  process.exit(0);
}

runMfaFlowTest().catch(err => {
  console.error('Fatal Error:', err);
  process.exit(1);
});
