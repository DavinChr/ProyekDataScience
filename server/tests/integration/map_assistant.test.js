// tests/integration/map_assistant.test.js — Map assistant route tests
//
// These checks do not require PostgreSQL or a live Groq API key because they
// exercise the route's validation and configuration guards before model access.

const http = require('http');

const originalGroqApiKey = process.env.GROQ_API_KEY;
delete process.env.GROQ_API_KEY;

const app = require('../../app');
delete process.env.GROQ_API_KEY;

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
    const request = http.request(new URL(path, baseUrl), {
      method: options.method || 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    }, (response) => {
      let data = '';
      response.on('data', (chunk) => {
        data += chunk;
      });
      response.on('end', () => {
        let body = null;
        try {
          body = JSON.parse(data);
        } catch {
          body = data;
        }
        resolve({ status: response.statusCode, body });
      });
    });

    request.on('error', reject);
    if (options.body !== undefined) {
      request.write(JSON.stringify(options.body));
    }
    request.end();
  });
}

async function main() {
  console.log('\n[Map Assistant Route Tests]');
  console.log('Tidak membutuhkan koneksi database atau GROQ_API_KEY.\n');

  const server = http.createServer(app);

  try {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    console.log('[Suite 1] Validasi payload');
    {
      const emptyMessage = await makeRequest(baseUrl, '/api/map-assistant', {
        body: {},
      });
      assert(emptyMessage.status === 400, 'Pesan kosong ditolak dengan status 400');
      assert(
        emptyMessage.body?.error === 'Pesan wajib diisi dan maksimal 2000 karakter.',
        'Pesan kosong mengembalikan pesan validasi yang benar'
      );

      const longMessage = await makeRequest(baseUrl, '/api/map-assistant', {
        body: { message: 'a'.repeat(2001) },
      });
      assert(longMessage.status === 400, 'Pesan lebih dari 2000 karakter ditolak dengan status 400');
    }

    console.log('\n[Suite 2] Konfigurasi layanan AI');
    {
      const configuredMessage = await makeRequest(baseUrl, '/api/map-assistant', {
        headers: { 'X-Chat-Session-Id': 'test-session-validation' },
        body: { message: 'Tampilkan sekolah di peta' },
      });
      assert(
        configuredMessage.status === 503,
        'Pesan valid tanpa GROQ_API_KEY mengembalikan status 503'
      );
      assert(
        configuredMessage.body?.error === 'Layanan AI belum dikonfigurasi.',
        'Konfigurasi AI yang hilang menghasilkan pesan yang benar'
      );
    }
  } catch (error) {
    console.error('\n❌ Test berhenti dengan error:', error.message);
    failed++;
  } finally {
    await new Promise((resolve) => server.close(resolve));
    if (originalGroqApiKey === undefined) {
      delete process.env.GROQ_API_KEY;
    } else {
      process.env.GROQ_API_KEY = originalGroqApiKey;
    }
  }

  console.log(`\n${'─'.repeat(60)}`);
  console.log(`Hasil: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    console.error('❌ BEBERAPA TEST GAGAL');
    process.exit(1);
  }

  console.log('✅ SEMUA TEST BERHASIL');
  process.exit(0);
}

main();
