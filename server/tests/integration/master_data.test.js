// tests/integration/master_data.test.js — Test Master Data JENIS & KOMODITAS
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

const http = require('http');
const app = require('../../app');
const pool = require('../../src/database/connection');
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
          body: json !== null ? json : data,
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

async function run() {
  console.log('\n[Master Data JENIS & KOMODITAS Integration Tests]');
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://localhost:${port}`;

  try {
    // ── Suite 1: Integritas Basis Data & Junction Table (M:N) ──────────────
    console.log('\n[Suite 1] Database Master Data Schema & Junction Table Constraints');
    {
      const resJenisActive = await pool.query("SELECT COUNT(*) as count FROM master_jenis WHERE status = 'ACTIVE'");
      const countJenisActive = parseInt(resJenisActive.rows[0].count);
      assert(countJenisActive === 16, `Tabel master_jenis memiliki tepat 16 jenis aktif (actual: ${countJenisActive})`);

      const resKomoActive = await pool.query("SELECT COUNT(*) as count FROM master_komoditas WHERE status = 'ACTIVE'");
      const countKomoActive = parseInt(resKomoActive.rows[0].count);
      assert(countKomoActive === 102, `Tabel master_komoditas memiliki tepat 102 komoditas aktif (actual: ${countKomoActive})`);

      const resJunction = await pool.query('SELECT COUNT(*) as count FROM master_komoditas_jenis');
      const countJunction = parseInt(resJunction.rows[0].count);
      assert(countJunction === 106, `Tabel master_komoditas_jenis memiliki tepat 106 relasi (actual: ${countJunction})`);

      // Test multi-jenis commodity: BUTTERNUT (BUAH & SAYUR)
      const resButternut = await pool.query(`
        SELECT j.nama FROM master_komoditas_jenis mkj
        JOIN master_komoditas k ON mkj.komoditas_id = k.id
        JOIN master_jenis j ON mkj.jenis_id = j.id
        WHERE UPPER(k.nama) = 'BUTTERNUT'
        ORDER BY j.nama
      `);
      const butternutJenis = resButternut.rows.map(r => r.nama);
      assert(
        butternutJenis.length === 2 && butternutJenis.includes('BUAH') && butternutJenis.includes('SAYUR'),
        `Komoditas multi-jenis BUTTERNUT berelasi dengan BUAH dan SAYUR (actual: ${butternutJenis.join(', ')})`
      );

      // Test DAGING tidak memiliki relasi jenis
      const resDaging = await pool.query(`
        SELECT count(*) as count FROM master_komoditas_jenis mkj
        JOIN master_komoditas k ON mkj.komoditas_id = k.id
        WHERE UPPER(k.nama) = 'DAGING'
      `);
      assert(parseInt(resDaging.rows[0].count) === 0, 'Komoditas DAGING berstatus aktif tanpa relasi jenis (0 relasi)');

      // Test duplicate relasi pada master_komoditas_jenis ditolak
      let dupeJunctionFailed = false;
      try {
        const anyPair = await pool.query('SELECT komoditas_id, jenis_id FROM master_komoditas_jenis LIMIT 1');
        const p = anyPair.rows[0];
        await pool.query('INSERT INTO master_komoditas_jenis (komoditas_id, jenis_id) VALUES ($1, $2)', [p.komoditas_id, p.jenis_id]);
      } catch (err) {
        dupeJunctionFailed = true;
      }
      assert(dupeJunctionFailed, 'Penambahan relasi duplikat pada master_komoditas_jenis ditolak (unique constraint)');

      // Test foreign key constraint ditolak untuk jenis_id invalid
      let fkFailed = false;
      try {
        await pool.query('INSERT INTO master_komoditas_jenis (komoditas_id, jenis_id) VALUES (1, 999999)');
      } catch (err) {
        fkFailed = true;
      }
      assert(fkFailed, 'Penambahan relasi ke jenis_id fiktif ditolak (foreign key constraint)');
    }

    // ── Suite 2: API Endpoints GET JENIS & KOMODITAS ────────────────────────
    console.log('\n[Suite 2] HTTP Endpoints GET /api/jenis & GET /api/komoditas');
    {
      const resJenis = await makeRequest(baseUrl, '/api/jenis');
      assert(resJenis.status === 200, 'GET /api/jenis returns 200 OK');
      assert(Array.isArray(resJenis.body), 'Response body jenis berupa array');
      assert(resJenis.body.length === 16, `Memuat tepat 16 kategori aktif (actual: ${resJenis.body.length})`);
      assert(resJenis.body.some(j => j.nama === 'SAYUR'), 'Memuat kategori SAYUR');
      assert(resJenis.body.some(j => j.nama === 'BUAH'), 'Memuat kategori BUAH');
      assert(resJenis.body.some(j => j.nama === 'IKAN'), 'Memuat kategori IKAN');

      const resKomo = await makeRequest(baseUrl, '/api/komoditas');
      assert(resKomo.status === 200, 'GET /api/komoditas returns 200 OK');
      assert(Array.isArray(resKomo.body), 'Response komoditas body berupa array');
      assert(resKomo.body.length === 102, `Memuat tepat 102 komoditas aktif (actual: ${resKomo.body.length})`);

      // Filter berdasarkan jenis_id (SAYUR)
      const idSayur = resJenis.body.find(j => j.nama === 'SAYUR')?.id;
      const resFiltered = await makeRequest(baseUrl, `/api/komoditas?jenis_id=${idSayur}`);
      assert(resFiltered.status === 200, 'GET /api/komoditas?jenis_id=X returns 200 OK');
      assert(resFiltered.body.length > 0, 'Komoditas terfilter SAYUR tidak kosong');
      const hasBayam = resFiltered.body.some(k => k.nama === 'BAYAM');
      assert(hasBayam, 'Filter SAYUR memuat BAYAM');

      // Filter berdasarkan nama jenis (BUAH)
      const resBuah = await makeRequest(baseUrl, '/api/komoditas?jenis=BUAH');
      assert(resBuah.status === 200, 'GET /api/komoditas?jenis=BUAH returns 200 OK');
      const buahNames = resBuah.body.map(k => k.nama);
      assert(buahNames.includes('BUTTERNUT'), 'Filter BUAH memuat multi-jenis BUTTERNUT');
      assert(buahNames.includes('ALPUKAT'), 'Filter BUAH memuat ALPUKAT');

      // Filter SAYUR juga memuat BUTTERNUT
      const sayurNames = resFiltered.body.map(k => k.nama);
      assert(sayurNames.includes('BUTTERNUT'), 'Filter SAYUR memuat multi-jenis BUTTERNUT');
    }

    // ── Suite 3: Validasi Status INACTIVE pada Endpoint Dropdown ────────────
    console.log('\n[Suite 3] Dropdown Endpoint Mengecualikan Komoditas INACTIVE');
    {
      const targetKom = await pool.query("SELECT kode, nama FROM master_komoditas WHERE status = 'ACTIVE' LIMIT 1");
      const { kode } = targetKom.rows[0];

      await pool.query("UPDATE master_komoditas SET status = 'INACTIVE' WHERE kode = $1", [kode]);
      const resActive = await makeRequest(baseUrl, '/api/komoditas');
      assert(!resActive.body.some(k => k.kode === kode), 'Komoditas INACTIVE tidak muncul di dropdown aktif');

      await pool.query("UPDATE master_komoditas SET status = 'ACTIVE' WHERE kode = $1", [kode]);
      const resRestored = await makeRequest(baseUrl, '/api/komoditas');
      assert(resRestored.body.some(k => k.kode === kode), 'Komoditas ACTIVE kembali muncul');
    }

    // ── Suite 4: Validasi Relasi JENIS ↔ KOMODITAS pada Buruan SAE (M:N) ────
    console.log('\n[Suite 4] Buruan SAE Mutation Relational Validation (Many-to-Many)');
    {
      const userRes = await pool.query(
        `SELECT u.id_user, u.username, r.nama as role_nama FROM users u
         JOIN roles r ON u.id_role = r.id_role
         WHERE r.nama IN ('Admin', 'Super Admin') AND u.isactive = TRUE
         LIMIT 1`
      );

      let token = null;
      if (userRes.rows.length > 0) {
        const u = userRes.rows[0];
        const tokenResult = signAccessToken({ id: u.id_user, username: u.username, role: u.role_nama });
        token = tokenResult.token;
      }

      if (token) {
        const authHeader = {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        };

        // 1. Relasi cocok (SAYUR + BAYAM) -> Berhasil
        const validPayload = {
          nama: 'Kebun Test Valid Relasi SAYUR BAYAM',
          alamat: 'Jl. Testing No. 1',
          latitude: -6.90,
          longitude: 107.60,
          komoditi: [
            { jenis: 'SAYUR', komoditi: 'BAYAM', total: 15 }
          ]
        };
        const resValid = await makeRequest(baseUrl, '/api/buruan-sae', {
          method: 'POST',
          headers: authHeader,
          body: validPayload
        });
        assert(resValid.status === 201 || resValid.status === 200, 'Buruan SAE SAYUR + BAYAM berhasil disimpan (200/201)');

        // 2. Relasi cocok multi-jenis (BUAH + BUTTERNUT) -> Berhasil
        const validBuah = {
          nama: 'Kebun Test Valid BUAH BUTTERNUT',
          alamat: 'Jl. Testing No. 2A',
          latitude: -6.905,
          longitude: 107.605,
          komoditi: [
            { jenis: 'BUAH', komoditi: 'BUTTERNUT', total: 20 }
          ]
        };
        const resBuah = await makeRequest(baseUrl, '/api/buruan-sae', {
          method: 'POST',
          headers: authHeader,
          body: validBuah
        });
        assert(resBuah.status === 201 || resBuah.status === 200, 'Buruan SAE BUAH + BUTTERNUT (multi-type) berhasil disimpan (200/201)');

        // 3. Relasi cocok multi-jenis (SAYUR + BUTTERNUT) -> Berhasil
        const validSayur = {
          nama: 'Kebun Test Valid SAYUR BUTTERNUT',
          alamat: 'Jl. Testing No. 2B',
          latitude: -6.906,
          longitude: 107.606,
          komoditi: [
            { jenis: 'SAYUR', komoditi: 'BUTTERNUT', total: 12 }
          ]
        };
        const resSayur = await makeRequest(baseUrl, '/api/buruan-sae', {
          method: 'POST',
          headers: authHeader,
          body: validSayur
        });
        assert(resSayur.status === 201 || resSayur.status === 200, 'Buruan SAE SAYUR + BUTTERNUT (multi-type) berhasil disimpan (200/201)');

        // 4. Relasi TIDAK cocok (IKAN + BAYAM) -> Harus ditolak 400 Bad Request
        const invalidPayload = {
          nama: 'Kebun Test Invalid Relasi IKAN BAYAM',
          alamat: 'Jl. Testing No. 3',
          latitude: -6.91,
          longitude: 107.61,
          komoditi: [
            { jenis: 'IKAN', komoditi: 'BAYAM', total: 10 }
          ]
        };
        const resInvalid = await makeRequest(baseUrl, '/api/buruan-sae', {
          method: 'POST',
          headers: authHeader,
          body: invalidPayload
        });
        assert(resInvalid.status === 400, 'Buruan SAE dengan jenis & komoditas mismatched ditolak (400 Bad Request)');
        assert(typeof resInvalid.body?.error === 'string' && resInvalid.body.error.includes('tidak terdaftar dalam jenis'), 'Pesan error menjelaskan ketidakcocokan relasi');

        // 5. Komoditas DAGING tanpa jenis dipasangkan ke AYAM -> Harus ditolak 400 Bad Request
        const invalidDaging = {
          nama: 'Kebun Test Invalid DAGING AYAM',
          alamat: 'Jl. Testing No. 4',
          latitude: -6.915,
          longitude: 107.615,
          komoditi: [
            { jenis: 'AYAM', komoditi: 'DAGING', total: 5 }
          ]
        };
        const resInvalidDaging = await makeRequest(baseUrl, '/api/buruan-sae', {
          method: 'POST',
          headers: authHeader,
          body: invalidDaging
        });
        assert(resInvalidDaging.status === 400, 'Komoditas DAGING tidak otomatis dipetakan ke AYAM dan ditolak jika jenis salah (400 Bad Request)');

        // 6. Nilai negatif ditolak -> Harus ditolak 400 Bad Request
        const negativePayload = {
          nama: 'Kebun Test Negative Value',
          alamat: 'Jl. Testing No. 5',
          latitude: -6.92,
          longitude: 107.62,
          komoditi: [
            { jenis: 'SAYUR', komoditi: 'BAYAM', total: -5 }
          ]
        };
        const resNegative = await makeRequest(baseUrl, '/api/buruan-sae', {
          method: 'POST',
          headers: authHeader,
          body: negativePayload
        });
        assert(resNegative.status === 400, 'Buruan SAE dengan total panen negatif ditolak (400 Bad Request)');

        // Bersihkan data tes
        const testIds = [resValid.body?.id_buruan, resBuah.body?.id_buruan, resSayur.body?.id_buruan].filter(Boolean);
        for (const tid of testIds) {
          await pool.query('DELETE FROM buruan_sae WHERE id_buruan = $1', [tid]);
        }
      }
    }

    console.log('\n────────────────────────────────────────────────────────────');
    console.log(`Hasil Master Data Test: ${passed} passed, ${failed} failed`);
    if (failed > 0) process.exitCode = 1;
  } catch (err) {
    console.error('Fatal error saat menjalankan master data test:', err);
    process.exitCode = 1;
  } finally {
    server.close();
    await pool.end();
  }
}

run();

