// tests/integration/auth_first_login.test.js — First-Login Flow Integration Test
// ─────────────────────────────────────────────────────────────────────────────
// Validates AuthService.login() first-login enforcement:
//   - Dummy accounts (is_first_login=FALSE) → login langsung
//   - Akun non-dummy (is_first_login=TRUE) → ditolak dengan first_login flag
//   - Setelah changePassword → is_first_login = false, login normal
//
// Run: node tests/integration/auth_first_login.test.js
// Requires: DB connection via DATABASE_URL in server/.env
// ─────────────────────────────────────────────────────────────────────────────
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

const AuthService = require('../../src/services/AuthService');
const pool        = require('../../src/database/connection');

// ── Helpers ──────────────────────────────────────────────────────────────────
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

// ── Test Suite ────────────────────────────────────────────────────────────────
async function main() {
  console.log('\n[Auth First-Login Integration Tests]');
  console.log('Membutuhkan koneksi DB aktif (DATABASE_URL)\n');

  let testUserId = null;
  const testUsername = `test_firstlogin_${Date.now()}`;
  const testEmail    = `${testUsername}@test.local`;
  const testPassword = 'Test@Password123!';

  try {
    // ── Setup: seed dummy accounts & create a test non-dummy account ────────
    console.log('[Setup] Seeding dummy accounts...');
    await AuthService.seedDevelopmentData();
    console.log('  ✓ Seed selesai\n');

    // Create test non-dummy account directly via SQL
    const { hash } = require('../../src/lib/crypto/bcrypt');
    const hashedPw = await hash(testPassword, 12);
    const roleRes = await pool.query("SELECT id_role FROM roles WHERE nama = 'Editor' LIMIT 1");
    const roleId  = roleRes.rows[0]?.id_role;
    if (!roleId) throw new Error('Role Editor tidak ditemukan. Jalankan seed terlebih dahulu.');

    const insRes = await pool.query(
      `INSERT INTO users (id_role, username, email, password, isactive, is_first_login)
       VALUES ($1, $2, $3, $4, TRUE, TRUE)
       RETURNING id_user`,
      [roleId, testUsername, testEmail, hashedPw]
    );
    testUserId = insRes.rows[0].id_user;
    console.log(`[Setup] Test user dibuat: "${testUsername}" (id=${testUserId})\n`);

    // ── Suite 1: Dummy accounts bypass first-login ──────────────────────────
    console.log('[Suite 1] Dummy accounts tidak terkena first-login enforcement');
    {
      const dummies = ['admin', 'editor', 'kepala', 'guest', 'superadmin'];
      for (const uname of dummies) {
        const result = await AuthService.login(uname, 'changepass123');
        assert(
          result.accessToken && !result.first_login,
          `Login "${uname}" berhasil tanpa first_login prompt`
        );
      }
    }

    // ── Suite 2: Non-dummy account gets first_login enforcement ────────────
    console.log('\n[Suite 2] Akun non-dummy dengan is_first_login=TRUE ditolak');
    {
      const result = await AuthService.login(testUsername, testPassword);
      assert(result.first_login === true, 'Login mengembalikan first_login: true');
      assert(result.status === 403, 'HTTP status 403 pada first-login');
      assert(result.user_id === testUserId, 'user_id dikembalikan untuk flow ganti password');
      assert(!result.accessToken, 'Tidak ada accessToken diberikan sebelum ganti password');
    }

    // ── Suite 3: After changePassword, login succeeds ───────────────────────
    console.log('\n[Suite 3] Setelah ganti password, login berhasil');
    {
      const newPassword = 'NewSecurePass456!';
      const changeResult = await AuthService.changePassword(testUserId, newPassword, testPassword);
      assert(changeResult.success === true, 'changePassword() mengembalikan success: true');

      const loginResult = await AuthService.login(testUsername, newPassword);
      assert(loginResult.accessToken != null, 'accessToken diberikan setelah password diubah');
      assert(!loginResult.first_login, 'first_login tidak ada di response sukses');
    }

    // ── Suite 4: Old password no longer works ───────────────────────────────
    console.log('\n[Suite 4] Password lama tidak bisa digunakan setelah ganti');
    {
      const result = await AuthService.login(testUsername, testPassword);
      assert(result.error != null, 'Login dengan password lama ditolak');
      assert(result.status === 401, 'Status 401 untuk password salah');
    }

    // ── Suite 5: Inactive account cannot login ──────────────────────────────
    console.log('\n[Suite 5] Akun non-aktif tidak bisa login');
    {
      await pool.query('UPDATE users SET isactive = FALSE WHERE id_user = $1', [testUserId]);
      const newPassword = 'NewSecurePass456!'; // current password after change
      const result = await AuthService.login(testUsername, newPassword);
      assert(result.error != null, 'Login akun non-aktif ditolak');
      assert(result.status === 403, 'Status 403 untuk akun non-aktif');
    }

  } catch (err) {
    console.error('\n❌ Test berhenti dengan error:', err.message);
    failed++;
  } finally {
    // ── Cleanup: hapus test user ────────────────────────────────────────────
    if (testUserId) {
      try {
        await pool.query('DELETE FROM users WHERE id_user = $1', [testUserId]);
        console.log(`\n[Cleanup] Test user "${testUsername}" dihapus.`);
      } catch (e) {
        console.warn('[Cleanup] Gagal menghapus test user:', e.message);
      }
    }
    await pool.end();
  }

  // ── Summary ───────────────────────────────────────────────────────────────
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
