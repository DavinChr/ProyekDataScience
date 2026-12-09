// Unit Test RBAC untuk Dokumentasi OpenAPI (/api/v1/integration/openapi.json, /docs, /)
// Memastikan endpoint dokumentasi hanya dapat diakses Admin dan Super Admin (401/403 untuk lainnya),
// sementara endpoint data integrasi (/sppg) tetap menggunakan autentikasi X-API-Key.

const assert = require('assert');
const http = require('http');
const express = require('express');
const integrationDocsRoutes = require('../../src/routes/integrationDocs.routes');
const integrationRoutes = require('../../src/routes/integration.routes');
const AuthRepo = require('../../src/repositories/AuthRepository');
const { signAccessToken } = require('../../src/lib/crypto/jwt');

const app = express();
app.use('/api/v1/integration', integrationDocsRoutes);
app.use('/api/v1/integration', integrationRoutes);

function makeRequest(baseUrl, path, headers = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const req = http.request(url, { method: 'GET', headers }, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(data);
        } catch {
          // non-JSON
        }
        resolve({ status: res.statusCode, headers: res.headers, body: json || data });
      });
    });
    req.on('error', reject);
    req.end();
  });
}

async function runTests() {
  console.log('\n[Unit Test] RBAC Dokumentasi OpenAPI (/api/v1/integration/*)');

  const origFindUserById = AuthRepo.findUserById;
  const origIsTokenBlacklisted = AuthRepo.isTokenBlacklisted;

  let currentMockRole = 'Admin';
  AuthRepo.isTokenBlacklisted = async () => false;
  AuthRepo.findUserById = async (id) => ({
    id_user: id,
    username: 'test_user',
    isactive: true,
    role_nama: currentMockRole,
    is_first_login: false,
  });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  let passed = 0;

  try {
    // 1. Akses publik tanpa token harus ditolak 401
    for (const p of ['/api/v1/integration/openapi.json', '/api/v1/integration/docs/', '/api/v1/integration/']) {
      const res = await makeRequest(baseUrl, p);
      assert.strictEqual(res.status, 401, `Publik tanpa token ke ${p} harus 401`);
      passed++;
    }
    console.log('  ✓ Publik tanpa token ditolak (401) di /openapi.json, /docs/, dan /');

    // 2. Token role non-admin (Kepala SPPG, Editor) harus ditolak 403
    for (const role of ['Kepala SPPG', 'Editor']) {
      currentMockRole = role;
      const { token } = signAccessToken({ id: 901, role });
      const resSpec = await makeRequest(baseUrl, '/api/v1/integration/openapi.json', {
        Authorization: `Bearer ${token}`,
      });
      assert.strictEqual(resSpec.status, 403, `Role ${role} ke /openapi.json harus 403`);

      const resDocs = await makeRequest(baseUrl, '/api/v1/integration/docs/', {
        Authorization: `Bearer ${token}`,
      });
      assert.strictEqual(resDocs.status, 403, `Role ${role} ke /docs/ harus 403`);
      passed += 2;
    }
    console.log('  ✓ Role non-admin (Kepala SPPG, Editor) ditolak (403)');

    // 3. Token Admin dan Super Admin diizinkan 200 dengan Cache-Control: private, no-store
    for (const role of ['Admin', 'Super Admin']) {
      currentMockRole = role;
      const { token } = signAccessToken({ id: 902, role });
      const resSpec = await makeRequest(baseUrl, '/api/v1/integration/openapi.json', {
        Authorization: `Bearer ${token}`,
      });
      assert.strictEqual(resSpec.status, 200, `Role ${role} ke /openapi.json harus 200`);
      assert.strictEqual(resSpec.body?.openapi, '3.0.3', 'Spec OpenAPI 3.0.3 valid');
      assert.strictEqual(resSpec.headers['cache-control'], 'private, no-store', 'Cache-Control harus private, no-store');

      const resDocs = await makeRequest(baseUrl, '/api/v1/integration/docs/', {
        Authorization: `Bearer ${token}`,
      });
      assert.strictEqual(resDocs.status, 200, `Role ${role} ke /docs/ harus 200`);
      assert.strictEqual(resDocs.headers['cache-control'], 'private, no-store', 'Cache-Control /docs/ harus private, no-store');
      passed += 2;
    }
    console.log('  ✓ Role Admin dan Super Admin diizinkan (200) + Cache-Control private, no-store');

    // 4. Endpoint data (/sppg) tetap menggunakan X-API-Key (tidak terblokir oleh JWT RBAC docs)
    const resDataNoKey = await makeRequest(baseUrl, '/api/v1/integration/sppg');
    assert.strictEqual(resDataNoKey.status, 401, 'Endpoint data /sppg tanpa X-API-Key tetap 401 dari apiKeyAuth');
    assert.strictEqual(resDataNoKey.body?.error?.code, 'UNAUTHORIZED', 'Error code /sppg tetap UNAUTHORIZED dari apiKeyAuth');
    passed++;
    console.log('  ✓ Endpoint data /sppg tetap terisolasi pada autentikasi X-API-Key');

    console.log(`\nSemua ${passed} assertion RBAC dokumentasi OpenAPI berhasil!\n`);
  } finally {
    AuthRepo.findUserById = origFindUserById;
    AuthRepo.isTokenBlacklisted = origIsTokenBlacklisted;
    await new Promise((resolve) => server.close(resolve));
  }
}

runTests().catch((err) => {
  console.error('❌ Test gagal:', err);
  process.exit(1);
});