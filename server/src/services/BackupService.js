// Layanan backup dan restore data basis data (Point-in-Time Restore via Snapshot JSON)
// Menyimpan snapshot JSON dari seluruh entitas aktif ke storage dan menyediakan mekanisme restore dengan audit trail

const fs   = require('fs');
const path = require('path');
const pool = require('../database/connection');
const AuditLog = require('../repositories/AuditLogRepository');

const BACKUP_DIR = path.join(__dirname, '../../storage/backups');

// Pastikan direktori penyimpanan snapshot backup tersedia
if (!fs.existsSync(BACKUP_DIR)) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

// Daftar entitas data yang disertakan dalam snapshot backup
const ENTITIES = [
  { name: 'sppg',       query: 'SELECT * FROM sppg WHERE datedeleted IS NULL ORDER BY id_sppg' },
  { name: 'sasaran',    query: 'SELECT * FROM sasaran WHERE datedeleted IS NULL ORDER BY id_sasaran' },
  { name: 'koperasi',   query: 'SELECT * FROM koperasi WHERE datedeleted IS NULL ORDER BY id_koperasi' },
  { name: 'pasar',      query: 'SELECT * FROM pasar WHERE datedeleted IS NULL ORDER BY id_pasar' },
  { name: 'buruan_sae', query: 'SELECT * FROM buruan_sae WHERE datedeleted IS NULL ORDER BY id_buruan' },
];

// Membuat snapshot JSON dari seluruh data aktif di database
async function createSnapshot(triggeredBy = null, ip_address = null) {
  const timestamp  = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename   = `backup_${timestamp}.json`;
  const filepath   = path.join(BACKUP_DIR, filename);

  const snapshot = {
    metadata: {
      snapshotId:   filename,
      createdAt:    new Date().toISOString(),
      createdBy:    triggeredBy,
      version:      '1.0',
    },
    data: {},
  };

  const counts = {};
  for (const entity of ENTITIES) {
    const res = await pool.query(entity.query);
    snapshot.data[entity.name] = res.rows;
    counts[entity.name] = res.rowCount;
  }

  fs.writeFileSync(filepath, JSON.stringify(snapshot, null, 2), 'utf8');
  const size = fs.statSync(filepath).size;

  // Catat log aktivitas backup ke tabel audit_logs
  await AuditLog.createLog({
    id_user: triggeredBy,
    action: 'IMPORT',
    entity_type: 'backup',
    ip_address,
    note: `Snapshot dibuat: ${filename} (${(size / 1024).toFixed(1)} KB), records: ${JSON.stringify(counts)}`,
  });

  return { snapshotId: filename, filename, size, counts };
}

// Mengambil daftar seluruh berkas snapshot yang tersedia di folder penyimpanan
function listSnapshots() {
  if (!fs.existsSync(BACKUP_DIR)) return [];

  return fs.readdirSync(BACKUP_DIR)
    .filter(f => f.startsWith('backup_') && f.endsWith('.json'))
    .map(filename => {
      const filepath = path.join(BACKUP_DIR, filename);
      const stat     = fs.statSync(filepath);

      let metadata = {};
      try {
        const content  = JSON.parse(fs.readFileSync(filepath, 'utf8'));
        metadata = content.metadata || {};
      } catch (_) {}

      return {
        snapshotId: filename,
        filename,
        size:       stat.size,
        sizeKb:     (stat.size / 1024).toFixed(1),
        createdAt:  metadata.createdAt || stat.mtime.toISOString(),
        createdBy:  metadata.createdBy || null,
      };
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

// Merestore database dari berkas snapshot tertentu (Operasi destruktif khusus Super Admin)
async function restoreSnapshot(snapshotId, adminId, confirmation, ip_address = null) {
  // 1. Verifikasi teks konfirmasi
  if (confirmation !== 'KONFIRMASI RESTORE') {
    throw new Error('Teks konfirmasi tidak valid. Ketik "KONFIRMASI RESTORE" persis untuk melanjutkan.');
  }

  const filepath = path.join(BACKUP_DIR, snapshotId);
  if (!fs.existsSync(filepath)) {
    throw new Error(`Snapshot "${snapshotId}" tidak ditemukan.`);
  }

  const snapshot = JSON.parse(fs.readFileSync(filepath, 'utf8'));
  if (!snapshot.data) {
    throw new Error('Format snapshot tidak valid.');
  }

  // 2. Buat backup darurat sebelum menjalankan restore
  const emergencyBackup = await createSnapshot(adminId, ip_address);

  const restored = {};
  const client   = await pool.connect();

  try {
    await client.query('BEGIN');

    for (const entity of ENTITIES) {
      const rows = snapshot.data[entity.name] || [];

      // Tandai soft-delete seluruh data aktif saat ini
      await client.query(`UPDATE ${entity.name} SET datedeleted = NOW(), isactive = FALSE WHERE datedeleted IS NULL`);

      // Masukkan ulang data dari berkas snapshot
      let insertedCount = 0;
      for (const row of rows) {
        const keys   = Object.keys(row).filter(k => k !== 'datedeleted' && k !== 'statuschangedat');
        const cols   = keys.join(', ');
        const params = keys.map((_, i) => `$${i + 1}`).join(', ');
        const vals   = keys.map(k => row[k]);

        try {
          await client.query(
            `INSERT INTO ${entity.name} (${cols}) VALUES (${params}) ON CONFLICT DO NOTHING`,
            vals
          );
          insertedCount++;
        } catch (_) {
          // Lewati baris yang conflict
        }
      }
      restored[entity.name] = { soft_deleted: 'all_active', restored: insertedCount };
    }

    await client.query('COMMIT');

    // Catat log aksi restore ke tabel audit
    await AuditLog.createLog({
      id_user: adminId,
      action: 'RESTORE',
      entity_type: 'backup',
      ip_address,
      note: `Database di-restore ke snapshot: ${snapshotId}. Emergency backup: ${emergencyBackup.filename}. Restored: ${JSON.stringify(restored)}`,
    });

    return { success: true, restoredFrom: snapshotId, emergencyBackup: emergencyBackup.filename, restored };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { createSnapshot, listSnapshots, restoreSnapshot };
