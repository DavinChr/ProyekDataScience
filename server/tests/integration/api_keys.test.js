// tests/integration/api_keys.test.js — Test API Key Management & Validation (HMAC-SHA256)
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

const http = require('http');
const app = require('../../app');
const pool = require('../../src/database/connection');
const ApiKeyService = require('../../src/services/ApiKeyService');
const ApiKeyRepo = require('../../src/repositories/ApiKeyRepository');
const { hmacSha256, getApiKeyHmacSecret } = require('../../src/lib/crypto/hash');
const { signAccessToken } = require('../../src/lib/crypto/jwt');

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

async function main() {
  console.log('\n[API Key Management Integration Tests (HMAC-SHA256)]');
  console.log('Membutuhkan koneksi DB aktif (DATABASE_URL)\n');

  let testUserId = null;

  try {
    // 1. Ambil salah satu user admin dari database
    const userRes = await pool.query(
      `SELECT u.id_user FROM users u
       JOIN roles r ON u.id_role = r.id_role
       WHERE r.nama IN ('Admin', 'Super Admin') AND u.isactive = TRUE
       LIMIT 1`
    );

    if (userRes.rows.length === 0) {
      throw new Error('Tidak ada user Admin/Super Admin ditemukan di DB untuk pengujian.');
    }
    testUserId = userRes.rows[0].id_user;

    // ── Suite 0: Validasi Konfigurasi HMAC Secret ────────────────────────────
    console.log('[Suite 0] Validasi Konfigurasi API_KEY_HMAC_SECRET');
    {
      const currentSecret = getApiKeyHmacSecret();
      assert(Boolean(currentSecret), 'API_KEY_HMAC_SECRET terdefinisi');
      assert(currentSecret.length >= 32, 'Panjang API_KEY_HMAC_SECRET minimal 32 karakter');

      // Test secret validation failure behavior
      const origSecret = process.env.API_KEY_HMAC_SECRET;
      try {
        delete process.env.API_KEY_HMAC_SECRET;
        let threwMissing = false;
        try {
          getApiKeyHmacSecret();
        } catch (e) {
          threwMissing = e.message.includes('API_KEY_HMAC_SECRET wajib dikonfigurasi');
        }
        assert(threwMissing, 'Server menolak jika API_KEY_HMAC_SECRET tidak dikonfigurasi');

        process.env.API_KEY_HMAC_SECRET = 'short_secret_under_32_bytes';
        let threwShort = false;
        try {
          getApiKeyHmacSecret();
        } catch (e) {
          threwShort = e.message.includes('minimal 32 karakter');
        }
        assert(threwShort, 'Server menolak jika API_KEY_HMAC_SECRET kurang dari 32 karakter');
      } finally {
        process.env.API_KEY_HMAC_SECRET = origSecret;
      }
    }

    // ── Suite 1: Generate API Key dengan HMAC-SHA256 ────────────────────────
    console.log('\n[Suite 1] Generate API Key (HMAC-SHA256)');
    const createdKey = await ApiKeyService.createKey(testUserId, 'Key Pengujian Integrasi HMAC');

    assert(Boolean(createdKey.key), 'Plaintext key dikembalikan saat generate');
    assert(createdKey.key.startsWith('mbg_'), 'Format key diawali prefix mbg_');
    assert(createdKey.key.length >= 64, 'Panjang key memenuhi standar keamanan (>= 64 chars)');
    assert(createdKey.key_prefix === createdKey.key.substring(0, 12), 'Key prefix tersimpan dengan benar (12 char pertama)');
    assert(createdKey.status === 'active', 'Status default key adalah active');
    assert(createdKey.name === 'Key Pengujian Integrasi HMAC', 'Label nama key tersimpan');

    // Pastikan plaintext key TIDAK tersimpan di database, melainkan HMAC-SHA256
    const dbRecord = await pool.query('SELECT * FROM api_keys WHERE id = $1', [createdKey.id]);
    assert(dbRecord.rows.length === 1, 'Record key ditemukan di tabel api_keys');
    assert(dbRecord.rows[0].key_hash === hmacSha256(createdKey.key), 'Kolom key_hash berisi HMAC-SHA256 dari plaintext key');
    assert(!('key' in dbRecord.rows[0]), 'Tabel DB tidak memiliki kolom plaintext "key"');

    // ── Suite 2: Validasi API Key ───────────────────────────────────────────
    console.log('\n[Suite 2] Validasi API Key');
    {
      const validCheck = await ApiKeyService.validateKey(createdKey.key);
      assert(validCheck.valid === true, 'Key valid divalidasi dengan status valid=true');
      assert(validCheck.key.id === createdKey.id, 'Metadata key terverifikasi akurat');

      const invalidCheck = await ApiKeyService.validateKey('mbg_invalidkey0000000000000000000000000000000000000000');
      assert(invalidCheck.valid === false && invalidCheck.reason === 'NOT_FOUND', 'Key palsu ditolak dengan NOT_FOUND');

      const nullCheck = await ApiKeyService.validateKey(null);
      assert(nullCheck.valid === false, 'Key null ditolak');

      const emptyCheck = await ApiKeyService.validateKey('');
      assert(emptyCheck.valid === false, 'Key string kosong ditolak');
    }

    // ── Suite 3: List API Keys ──────────────────────────────────────────────
    console.log('\n[Suite 3] List API Keys');
    {
      const list = await ApiKeyService.listKeys(testUserId);
      assert(Array.isArray(list), 'listKeys mengembalikan array');
      const found = list.find((k) => k.id === createdKey.id);
      assert(Boolean(found), 'Key yang baru dibuat muncul dalam daftar');
      assert(!('key_hash' in (found || {})), 'Hash key tidak diekspos di daftar list');
      assert(!('key' in (found || {})), 'Plaintext key tidak ada di daftar list');
    }

    // ── Suite 4: Regenerate API Key ─────────────────────────────────────────
    console.log('\n[Suite 4] Regenerate API Key');
    let newKeyObj = null;
    {
      newKeyObj = await ApiKeyService.regenerateKey(createdKey.id, testUserId);
      assert(Boolean(newKeyObj.key), 'Regenerate menghasilkan plaintext key baru');
      assert(newKeyObj.key !== createdKey.key, 'Key baru berbeda dari key lama');
      assert(newKeyObj.name === createdKey.name, 'Nama key dipertahankan saat regenerasi');

      // Validasi key lama harus gagal (status REVOKED)
      const oldCheck = await ApiKeyService.validateKey(createdKey.key);
      assert(oldCheck.valid === false && oldCheck.reason === 'REVOKED', 'Key lama sekarang berstatus REVOKED');

      // Validasi key baru harus berhasil
      const newCheck = await ApiKeyService.validateKey(newKeyObj.key);
      assert(newCheck.valid === true, 'Key baru berhasil divalidasi');
    }

    // ── Suite 5: Revoke API Key ─────────────────────────────────────────────
    console.log('\n[Suite 5] Revoke API Key');
    {
      const revoked = await ApiKeyService.revokeKey(newKeyObj.id, testUserId);
      assert(revoked.status === 'revoked', 'Status key berubah menjadi revoked');

      const checkRevoked = await ApiKeyService.validateKey(newKeyObj.key);
      assert(checkRevoked.valid === false && checkRevoked.reason === 'REVOKED', 'Validasi key yang di-revoke mengembalikan REVOKED');
    }

    // ── Suite 6: HTTP Endpoints (/api/api-keys) ─────────────────────────────
    console.log('\n[Suite 6] HTTP Endpoints (/api/api-keys/generate, list, revoke)');
    const testServer = http.createServer(app);
    await new Promise((resolve) => testServer.listen(0, '127.0.0.1', resolve));
    const port = testServer.address().port;
    const baseUrl = `http://127.0.0.1:${port}`;

    const { token: adminToken } = signAccessToken({ id: testUserId, role: 'Admin' });
    let createdHttpKeyId = null;

    try {
      // Test POST /api/api-keys/generate
      const postRes = await fetch(`${baseUrl}/api/api-keys/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ name: 'HTTP Generated Key' }),
      });
      assert(postRes.status === 201, 'POST /api/api-keys/generate mengembalikan status 201');
      const postBody = await postRes.json();
      assert(postBody.success === true, 'POST /api/api-keys/generate success === true');
      assert(Boolean(postBody.data && postBody.data.key), 'POST /api/api-keys/generate mengembalikan plaintext key');
      createdHttpKeyId = postBody.data.id;

      // Test POST /api/api-keys (endpoint root create)
      const postRootRes = await fetch(`${baseUrl}/api/api-keys`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ name: 'HTTP Root Key' }),
      });
      assert(postRootRes.status === 201, 'POST /api/api-keys mengembalikan status 201');
      const postRootBody = await postRootRes.json();
      assert(postRootBody.success === true, 'POST /api/api-keys success === true');
      if (postRootBody.data?.id) {
        await pool.query('DELETE FROM api_keys WHERE id = $1', [postRootBody.data.id]);
      }

      // Test GET /api/api-keys
      const getRes = await fetch(`${baseUrl}/api/api-keys`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`,
        },
      });
      assert(getRes.status === 200, 'GET /api/api-keys mengembalikan status 200');
      const getBody = await getRes.json();
      assert(getBody.success === true, 'GET /api/api-keys success === true');
      assert(Array.isArray(getBody.data), 'GET /api/api-keys data berupa array');
      const foundInList = getBody.data.find((k) => k.id === createdHttpKeyId);
      assert(Boolean(foundInList), 'Key HTTP yang dibuat ada di list');
    } finally {
      await new Promise((resolve) => testServer.close(resolve));
      if (createdHttpKeyId) {
        await pool.query('DELETE FROM api_keys WHERE id = $1', [createdHttpKeyId]);
      }
    }

    // Cleanup: hapus key pengujian
    await pool.query('DELETE FROM api_keys WHERE id IN ($1, $2)', [createdKey.id, newKeyObj.id]);
    console.log('\n[Cleanup] Data dummy API Key berhasil dibersihkan');

  } catch (err) {
    console.error('\n❌ Test berhenti dengan error:', err.message);
    failed++;
  } finally {
    await pool.end();
  }

  console.log(`\n${'─'.repeat(60)}`);
  console.log(`Hasil: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    console.error('❌ BEBERAPA TEST GAGAL');
    process.exit(1);
  } else {
    console.log('✅ SEMUA TEST BERHASIL');
    process.exit(0);
  }
}

main();
