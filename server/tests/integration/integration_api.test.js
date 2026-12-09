// tests/integration/integration_api.test.js — Test External Integration API HTTP Endpoints
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

const http = require('http');
const app = require('../../app');
const pool = require('../../src/database/connection');
const ApiKeyService = require('../../src/services/ApiKeyService');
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

function makeRequest(baseUrl, path, options = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const reqOptions = {
      method: options.method || 'GET',
      headers: options.headers || {},
    };

    const req = http.request(url, reqOptions, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(data);
        } catch {
          // not JSON
        }
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: json || data,
        });
      });
    });

    req.on('error', reject);
    if (options.body) {
      req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
    }
    req.end();
  });
}

async function main() {
  console.log('\n[External Integration API HTTP Endpoints Test]');
  console.log('Memverifikasi OpenAPI docs, autentikasi X-API-Key, dan DTO security...\n');

  let server = null;
  let baseUrl = '';
  let validKey = null;
  let revokedKey = null;
  let testUserId = null;
  let adminToken = null;
  let nonAdminToken = null;

  try {
    // 1. Setup port dan server
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;
    baseUrl = `http://127.0.0.1:${port}`;
    console.log(`[Setup] Ephemeral test server aktif di ${baseUrl}`);

    // 2. Siapkan test keys & JWT admin/non-admin
    const userRes = await pool.query(
      `SELECT u.id_user, r.nama AS role FROM users u
       JOIN roles r ON u.id_role = r.id_role
       WHERE r.nama IN ('Admin', 'Super Admin') AND u.isactive = TRUE AND COALESCE(u.is_first_login, FALSE) = FALSE
       LIMIT 1`
    );
    testUserId = userRes.rows[0].id_user;
    adminToken = signAccessToken({ id: testUserId, role: userRes.rows[0].role }).token;

    const nonAdminRes = await pool.query(
      `SELECT u.id_user, r.nama AS role FROM users u
       JOIN roles r ON u.id_role = r.id_role
       WHERE r.nama NOT IN ('Admin', 'Super Admin') AND u.isactive = TRUE
       LIMIT 1`
    );
    if (nonAdminRes.rows[0]) {
      nonAdminToken = signAccessToken({ id: nonAdminRes.rows[0].id_user, role: nonAdminRes.rows[0].role }).token;
    }

    validKey = await ApiKeyService.createKey(testUserId, 'HTTP Test Active Key');
    revokedKey = await ApiKeyService.createKey(testUserId, 'HTTP Test Revoked Key');
    await ApiKeyService.revokeKey(revokedKey.id, testUserId);
    console.log('[Setup] Test API Keys siap (1 active, 1 revoked)\n');

    // ── Suite 1: Autentikasi & Otorisasi ─────────────────────────────────────
    console.log('[Suite 1] Keamanan Autentikasi (Header X-API-Key)');
    {
      // 1.1 Tanpa header
      const resNoKey = await makeRequest(baseUrl, '/api/v1/integration/sppg');
      assert(resNoKey.status === 401, 'Request tanpa X-API-Key ditolak dengan status 401');
      assert(resNoKey.body?.error?.code === 'UNAUTHORIZED', 'Error code UNAUTHORIZED saat key tidak disertakan');

      // 1.2 Key palsu
      const resFakeKey = await makeRequest(baseUrl, '/api/v1/integration/sppg', {
        headers: { 'X-API-Key': 'mbg_invalid_key_1234567890abcdef1234567890abcdef' },
      });
      assert(resFakeKey.status === 401, 'Request dengan key palsu ditolak dengan status 401');

      // 1.3 Key revoked
      const resRevoked = await makeRequest(baseUrl, '/api/v1/integration/sppg', {
        headers: { 'X-API-Key': revokedKey.key },
      });
      assert(resRevoked.status === 403, 'Request dengan key revoked ditolak dengan status 403 FORBIDDEN');
      assert(resRevoked.body?.error?.code === 'FORBIDDEN', 'Error code FORBIDDEN untuk key dicabut');
    }

    // ── Suite 2: Endpoint Data MBG (Valid Key) ──────────────────────────────
    console.log('\n[Suite 2] Endpoint Data Integrasi MBG (Valid Key)');
    const authHeader = { 'X-API-Key': validKey.key };

    // 2.1 SPPG
    {
      const res = await makeRequest(baseUrl, '/api/v1/integration/sppg', { headers: authHeader });
      assert(res.status === 200, 'GET /api/v1/integration/sppg mengembalikan status 200');
      assert(res.body?.success === true, 'Response memiliki field success: true');
      assert(Array.isArray(res.body?.data), 'Response data adalah array');

      // VERIFIKASI KEAMANAN PRIVASI: nama_kepala, email_kepala, nohp_kepala TIDAK boleh ada
      let sensitiveLeak = false;
      for (const item of res.body.data) {
        if ('nama_kepala' in item || 'email_kepala' in item || 'nohp_kepala' in item) {
          sensitiveLeak = true;
          break;
        }
      }
      assert(!sensitiveLeak, 'KEAMANAN TERJAMIN: Field sensitif kepala dapur (nama, email, nohp) TIDAK ADA di response SPPG');
    }

    // 2.2 Sekolah
    {
      const res = await makeRequest(baseUrl, '/api/v1/integration/sekolah', { headers: authHeader });
      assert(res.status === 200, 'GET /api/v1/integration/sekolah mengembalikan status 200');
      assert(res.body?.success === true, 'Response memiliki field success: true');
      assert(Array.isArray(res.body?.data), 'Response data sekolah berupa array');
      if (res.body.data.length > 0) {
        const item = res.body.data[0];
        assert('id_sekolah' in item, 'Item sekolah memiliki field id_sekolah');
        assert('jumlah_porsi' in item, 'Item sekolah memiliki field jumlah_porsi');
        assert('sppg' in item, 'Item sekolah memiliki field sppg');
      }
    }

    // 2.3 Koperasi
    {
      const res = await makeRequest(baseUrl, '/api/v1/integration/koperasi', { headers: authHeader });
      assert(res.status === 200, 'GET /api/v1/integration/koperasi mengembalikan status 200');
      assert(res.body?.success === true, 'Response koperasi sukses');
      assert(Array.isArray(res.body?.data), 'Response data koperasi berupa array');
    }

    // 2.4 Pasar
    {
      const res = await makeRequest(baseUrl, '/api/v1/integration/pasar', { headers: authHeader });
      assert(res.status === 200, 'GET /api/v1/integration/pasar mengembalikan status 200');
      assert(res.body?.success === true, 'Response pasar sukses');
      assert(Array.isArray(res.body?.data), 'Response data pasar berupa array');
    }

    // 2.5 Buruan SAE
    {
      const res = await makeRequest(baseUrl, '/api/v1/integration/buruan-sae', { headers: authHeader });
      assert(res.status === 200, 'GET /api/v1/integration/buruan-sae mengembalikan status 200');
      assert(res.body?.success === true, 'Response buruan-sae sukses');
      assert(Array.isArray(res.body?.data), 'Response data buruan-sae berupa array');
      if (res.body.data.length > 0) {
        assert('bahan_baku' in res.body.data[0], 'Buruan SAE memuat field bahan_baku');
      }
    }

    // ── Suite 3: Endpoint Dokumentasi Terproteksi RBAC ──────────────────────
    console.log('\n[Suite 3] Dokumentasi OpenAPI & Swagger UI (RBAC: Admin & Super Admin)');
    {
      const adminAuth = { Authorization: `Bearer ${adminToken}` };

      // 3.0 Akses publik & non-admin ditolak
      const resPublicSpec = await makeRequest(baseUrl, '/api/v1/integration/openapi.json');
      assert(resPublicSpec.status === 401, 'GET /api/v1/integration/openapi.json tanpa JWT ditolak 401');

      const resPublicDocs = await makeRequest(baseUrl, '/api/v1/integration/docs/');
      assert(resPublicDocs.status === 401, 'GET /api/v1/integration/docs/ tanpa JWT ditolak 401');

      if (nonAdminToken) {
        const resNonAdminSpec = await makeRequest(baseUrl, '/api/v1/integration/openapi.json', { headers: { Authorization: `Bearer ${nonAdminToken}` } });
        assert(resNonAdminSpec.status === 403, 'GET /api/v1/integration/openapi.json role non-admin ditolak 403');
      }

      // 3.1 openapi.json oleh Admin / Super Admin
      const resSpec = await makeRequest(baseUrl, '/api/v1/integration/openapi.json', { headers: adminAuth });
      assert(resSpec.status === 200, 'GET /api/v1/integration/openapi.json oleh Admin mengembalikan 200');
      assert(resSpec.body?.openapi === '3.0.3', 'Spesifikasi mengacu pada OpenAPI 3.0.3');
      assert(Boolean(resSpec.body?.paths?.['/sppg']), 'Path /sppg terdefinisi di spesifikasi');
      assert(Boolean(resSpec.body?.paths?.['/sekolah']), 'Path /sekolah terdefinisi di spesifikasi');
      assert(Boolean(resSpec.body?.paths?.['/koperasi']), 'Path /koperasi terdefinisi di spesifikasi');
      assert(Boolean(resSpec.body?.paths?.['/pasar']), 'Path /pasar terdefinisi di spesifikasi');
      assert(Boolean(resSpec.body?.paths?.['/buruan-sae']), 'Path /buruan-sae terdefinisi di spesifikasi');
      assert(
        resSpec.headers['cache-control'] === 'private, no-store',
        'Header Cache-Control terpasang pada /openapi.json (private, no-store)'
      );

      // 3.2 Swagger UI HTML oleh Admin / Super Admin
      const resDocs = await makeRequest(baseUrl, '/api/v1/integration/docs/', { headers: adminAuth });
      assert(resDocs.status === 200, 'GET /api/v1/integration/docs/ oleh Admin mengembalikan status 200');
      assert(typeof resDocs.body === 'string' && resDocs.body.includes('swagger-ui'), 'Halaman memuat elemen Swagger UI');
      assert(
        resDocs.headers['cache-control'] === 'private, no-store',
        'Header Cache-Control terpasang pada /docs/ (private, no-store)'
      );

      // 3.3 Rate Limiting Dokumentasi (Max 30 req/menit)
      console.log('    Menguji batas laju (rate limit) dokumentasi (30 req)...');
      let rateLimitHit = false;
      for (let i = 0; i < 35; i++) {
        const checkLimit = await makeRequest(baseUrl, '/api/v1/integration/openapi.json', { headers: adminAuth });
        if (checkLimit.status === 429) {
          rateLimitHit = true;
          assert(
            checkLimit.body?.error?.code === 'DOCS_RATE_LIMIT_EXCEEDED',
            'Response 429 memuat error code DOCS_RATE_LIMIT_EXCEEDED'
          );
          break;
        }
      }
      assert(rateLimitHit, 'Dokumentasi memicu HTTP 429 setelah melebihi kuota 30 request/menit');

      // 3.4 Pastikan rate limit dokumentasi TIDAK memblokir data endpoint
      const resDataAfterDocsLimit = await makeRequest(baseUrl, '/api/v1/integration/sppg', { headers: authHeader });
      assert(
        resDataAfterDocsLimit.status === 200,
        'ISOLASI RATE LIMIT TERJAMIN: Endpoint data /sppg tetap 200 dan tidak terblokir limit dokumentasi'
      );
    }

    // ── Suite 4: Strict Read-Only Enforcement ───────────────────────────────
    console.log('\n[Suite 4] Kepastian Sifat Read-Only (Non-GET method ditolak)');
    {
      const resPost = await makeRequest(baseUrl, '/api/v1/integration/sppg', {
        method: 'POST',
        headers: authHeader,
        body: { nama: 'Test Dapur Baru' },
      });
      assert(resPost.status === 404, 'POST pada endpoint integration ditolak (404 / Read-Only)');

      const resDelete = await makeRequest(baseUrl, '/api/v1/integration/sekolah', {
        method: 'DELETE',
        headers: authHeader,
      });
      assert(resDelete.status === 404, 'DELETE pada endpoint integration ditolak (404 / Read-Only)');
    }

    // Cleanup: hapus test keys
    await pool.query('DELETE FROM api_keys WHERE id IN ($1, $2)', [validKey.id, revokedKey.id]);
    console.log('\n[Cleanup] Test keys dibersihkan dari basis data');

  } catch (err) {
    console.error('\n❌ Test berhenti dengan error:', err.message);
    failed++;
  } finally {
    if (server) {
      server.close();
    }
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
