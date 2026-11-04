const assert = require('assert');
const { requirePasswordSetup } = require('../../src/middleware/requirePasswordSetup');
const AuthRepo = require('../../src/repositories/AuthRepository');
const { signAccessToken } = require('../../src/lib/crypto/jwt');

async function runTests() {
  console.log('[Unit Test] requirePasswordSetup middleware');
  let passed = 0;

  // Mock response object
  function createMockRes() {
    return {
      statusCode: null,
      body: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(data) {
        this.body = data;
        return this;
      }
    };
  }

  // Save original AuthRepo functions
  const origFindUserById = AuthRepo.findUserById;
  const origIsTokenBlacklisted = AuthRepo.isTokenBlacklisted;
  AuthRepo.isTokenBlacklisted = async () => false;

  try {
    // 1. No auth header and no req.userId -> 401
    {
      const req = { headers: {} };
      const res = createMockRes();
      let nextCalled = false;
      await requirePasswordSetup(req, res, () => { nextCalled = true; });

      assert.strictEqual(res.statusCode, 401);
      assert.strictEqual(nextCalled, false);
      assert.match(res.body.error, /Autentikasi diperlukan/);
      passed++;
      console.log('  ✓ Test 1: Tanpa autentikasi mengembalikan 401');
    }

    // 2. Invalid Bearer token -> 401
    {
      const req = { headers: { authorization: 'Bearer invalid.token.value' } };
      const res = createMockRes();
      let nextCalled = false;
      await requirePasswordSetup(req, res, () => { nextCalled = true; });

      assert.strictEqual(res.statusCode, 401);
      assert.strictEqual(nextCalled, false);
      passed++;
      console.log('  ✓ Test 2: Token invalid mengembalikan 401');
    }

    // 3. User with is_first_login = true (via Bearer token) -> 403
    {
      AuthRepo.findUserById = async (id) => ({
        id_user: id,
        username: 'user_baru',
        is_first_login: true,
      });

      const { token } = signAccessToken({ id: 999, role: 'Editor' });
      const req = { headers: { authorization: `Bearer ${token}` } };
      const res = createMockRes();
      let nextCalled = false;
      await requirePasswordSetup(req, res, () => { nextCalled = true; });

      assert.strictEqual(res.statusCode, 403);
      assert.strictEqual(res.body.must_change_password, true);
      assert.strictEqual(nextCalled, false);
      passed++;
      console.log('  ✓ Test 3: Akun dengan is_first_login=true diblokir 403');
    }

    // 4. User with is_first_login = false (via req.userId already set) -> calls next()
    {
      AuthRepo.findUserById = async (id) => ({
        id_user: id,
        username: 'user_lama',
        is_first_login: false,
      });

      const req = { userId: 888 };
      const res = createMockRes();
      let nextCalled = false;
      await requirePasswordSetup(req, res, () => { nextCalled = true; });

      assert.strictEqual(nextCalled, true);
      assert.strictEqual(res.statusCode, null);
      passed++;
      console.log('  ✓ Test 4: Akun dengan is_first_login=false diizinkan lanjut (next)');
    }

    console.log(`\nSemua ${passed} unit test requirePasswordSetup berhasil!`);
    process.exit(0);
  } finally {
    AuthRepo.findUserById = origFindUserById;
    AuthRepo.isTokenBlacklisted = origIsTokenBlacklisted;
  }
}

runTests().catch(err => {
  console.error('Test gagal:', err);
  process.exit(1);
});
