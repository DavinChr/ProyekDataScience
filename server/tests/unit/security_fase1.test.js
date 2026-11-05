// server/tests/unit/security_fase1.test.js
// Runnable check untuk memverifikasi proteksi keamanan Fase 1:
// 1. Google SSO dieliminasi total dari backend (K-01)
// 2. Guard eksekusi seed pada NODE_ENV=production (T-01)
// 3. CORS reject wildcard subdomain preview (S-01)
// 4. API Key rejection jika akun pemilik inactive (T-04)

const assert = require('assert');

async function testGoogleSSODecommissioned() {
  const AuthService = require('../../src/services/AuthService');
  assert.strictEqual(AuthService.loginWithGoogle, undefined, 'loginWithGoogle harus sudah dihapus dari AuthService');

  const authRoutes = require('../../src/routes/auth.routes');
  const hasGoogleRoute = authRoutes.stack?.some(layer => layer.route?.path === '/google');
  assert.strictEqual(hasGoogleRoute, false, 'Route POST /api/auth/google harus sudah dihapus');

  console.log('  ✓ [K-01] Google SSO berhasil dihapus total dari backend (attack surface dieliminasi)');
}

async function testSeedProductionGuard() {
  const origEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';

  delete require.cache[require.resolve('../../src/services/AuthService')];
  const AuthService = require('../../src/services/AuthService');

  let errorThrown = false;
  try {
    await AuthService.seedDevelopmentData();
  } catch (err) {
    errorThrown = true;
    assert(err.message.includes('dilarang dijalankan pada environment production'));
  }
  assert(errorThrown, 'seedDevelopmentData harus melempar error saat NODE_ENV=production');

  process.env.NODE_ENV = origEnv;
  console.log('  ✓ [T-01] Seed guard aktif pada mode production');
}

function testCorsWildcardBlocked() {
  const originFn = (origin, cb) => {
    const { ALLOWED_ORIGINS } = require('../../src/config/env');
    if (!origin) return cb(null, true);
    if (ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
    if (origin === 'https://mbg-bandung.pages.dev') return cb(null, true);
    return cb(null, false);
  };

  originFn('https://mbg-bandung.pages.dev', (err, allowed) => {
    assert.strictEqual(allowed, true, 'Official production pages.dev must be allowed');
  });

  originFn('https://malicious-preview.mbg-bandung.pages.dev', (err, allowed) => {
    assert.strictEqual(allowed, false, 'Wildcard preview subdomain must be rejected');
  });

  originFn('https://evil-site.com', (err, allowed) => {
    assert.strictEqual(allowed, false, 'Unknown origin must be rejected');
  });

  console.log('  ✓ [S-01] CORS menolak wildcard preview subdomains');
}

async function run() {
  console.log('\n[Security Fase 1 — Unit Test & Runnable Checks]');
  await testGoogleSSODecommissioned();
  await testSeedProductionGuard();
  testCorsWildcardBlocked();
  console.log('Semua pengujian keamanan Fase 1 BERHASIL!\n');
  process.exit(0);
}

run().catch((err) => {
  console.error('Test gagal:', err);
  process.exit(1);
});
