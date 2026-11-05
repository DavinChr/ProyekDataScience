// server/tests/unit/security_fase2_3.test.js
// Runnable checks untuk memverifikasi proteksi keamanan Fase 2 & 3:
// 1. DTO Sanitasi data kontak SPPG (T-02)
// 2. Pembersihan file dataset mentah dari repo & build context (T-03)
// 3. Batas proteksi upload Multer 2.x (T-05, S-05)

const assert = require('assert');
const fs = require('fs');
const path = require('path');

function testSppgDtoSanitization() {
  const SPPGService = require('../../src/services/SPPGService');
  const originalGetAll = SPPGService.getAll;

  // Mock data dengan kontak sensitif
  const mockSPPGList = [
    {
      id_sppg: 1,
      nama: 'SPPG Cibiru 01',
      nama_kepala: 'Budi Santoso',
      alamat: 'Jl. Raya Cibiru No. 12',
      latitude: -6.9123,
      longitude: 107.7123,
      email_kepala: 'budi.rahasia@gmail.com',
      nohp_kepala: '081234567890',
      nama_yayasan: 'Yayasan Peduli Gizi'
    }
  ];

  SPPGService.getAll = async () => mockSPPGList;

  const SPPGController = require('../../src/controllers/SPPGController');

  // Case 1: Pengunjung publik (unauthenticated)
  let publicResult = null;
  const mockReqPublic = { query: {}, headers: {} };
  const mockResPublic = {
    json: (data) => { publicResult = data; return mockResPublic; }
  };

  SPPGController.getAll(mockReqPublic, mockResPublic, () => {}).then(() => {
    assert(Array.isArray(publicResult), 'Response harus berupa array');
    assert.strictEqual(publicResult[0].nama, 'SPPG Cibiru 01');
    assert.strictEqual(publicResult[0].latitude, -6.9123);
    assert.strictEqual(publicResult[0].email_kepala, undefined, 'email_kepala TIDAK boleh ada di response publik');
    assert.strictEqual(publicResult[0].nohp_kepala, undefined, 'nohp_kepala TIDAK boleh ada di response publik');
    console.log('  ✓ [T-02] DTO publik berhasil menyembunyikan kontak pribadi (email & no HP)');

    // Case 2: Pengguna login Admin
    let adminResult = null;
    const mockReqAdmin = { query: {}, headers: {}, userRole: 'Admin', userId: 99 };
    const mockResAdmin = {
      json: (data) => { adminResult = data; return mockResAdmin; }
    };

    SPPGController.getAll(mockReqAdmin, mockResAdmin, () => {}).then(() => {
      assert(Array.isArray(adminResult), 'Response harus berupa array');
      assert.strictEqual(adminResult[0].email_kepala, 'budi.rahasia@gmail.com', 'Admin berhak melihat email_kepala');
      assert.strictEqual(adminResult[0].nohp_kepala, '081234567890', 'Admin berhak melihat nohp_kepala');
      console.log('  ✓ [T-02] Authenticated Admin tetap menerima data kontak untuk manajemen');

      // Restore
      SPPGService.getAll = originalGetAll;
    });
  });
}

function testDatasetCleanup() {
  const repoRoot = path.resolve(__dirname, '../../..');

  // 1. Cek docs tidak ada file xlsx
  const docsDir = path.join(repoRoot, 'docs');
  const xlsxInDocs = fs.readdirSync(docsDir).filter(f => f.endsWith('.xlsx'));
  assert.strictEqual(xlsxInDocs.length, 0, `docs/ tidak boleh memiliki file xlsx mentah (ditemukan: ${xlsxInDocs.join(', ')})`);

  // 2. Cek public/data tidak ada csv operasional
  const publicDataDir = path.join(repoRoot, 'public/data');
  if (fs.existsSync(publicDataDir)) {
    const csvInPublic = fs.readdirSync(publicDataDir).filter(f => f.endsWith('.csv'));
    assert.strictEqual(csvInPublic.length, 0, `public/data/ tidak boleh memuat file CSV mentah (ditemukan: ${csvInPublic.join(', ')})`);
  }

  // 3. Cek .dockerignore berisi rules penting
  const dockerignoreContent = fs.readFileSync(path.join(repoRoot, 'server/.dockerignore'), 'utf8');
  assert(dockerignoreContent.includes('storage/datasets/**'), 'dockerignore harus mengecualikan datasets');
  assert(dockerignoreContent.includes('**/*.xlsx'), 'dockerignore harus mengecualikan file xlsx');

  console.log('  ✓ [T-03] Dataset operasional bersih dari repositori, public assets, dan docker build context');
}

function testMulterLimits() {
  const { upload } = require('../../src/lib/upload/multer');
  assert(upload.limits, 'Multer harus memiliki konfigurasi limits');
  assert.strictEqual(upload.limits.files, 1, 'Maksimal 1 file per upload');
  assert.strictEqual(upload.limits.fields, 10, 'Maksimal 10 multipart fields');
  assert.strictEqual(upload.limits.parts, 20, 'Maksimal 20 multipart parts');
  console.log('  ✓ [T-05/S-05] Multer limits aktif (files: 1, fields: 10, parts: 20)');
}

async function run() {
  console.log('\n[Security Fase 2 & 3 — Unit Test & Runnable Checks]');
  testSppgDtoSanitization();
  testDatasetCleanup();
  testMulterLimits();
  console.log('Semua pengujian keamanan Fase 2 & 3 BERHASIL!\n');
  process.exit(0);
}

run().catch((err) => {
  console.error('Test gagal:', err);
  process.exit(1);
});

