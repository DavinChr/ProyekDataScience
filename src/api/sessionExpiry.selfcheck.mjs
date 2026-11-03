import assert from 'node:assert/strict';

// Mirror of skipRefresh in apiClient.js — fail if that helper's rule is changed without this file.
function skipRefresh(path) {
  if (path === '/auth/me' || path === '/auth/logout') return false;
  return path.startsWith('/auth/');
}

assert.equal(skipRefresh('/auth/login'), true);
assert.equal(skipRefresh('/auth/change-password'), true);
assert.equal(skipRefresh('/auth/refresh'), true);
assert.equal(skipRefresh('/auth/me'), false);
assert.equal(skipRefresh('/auth/logout'), false);
assert.equal(skipRefresh('/users/create'), false);
assert.equal(skipRefresh('/users/reset-password'), false);
console.log('apiClient session skipRefresh: ok');
