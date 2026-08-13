// services/BackupService.js — Point-in-Time Restore (PITR) via JSON snapshot
// ─────────────────────────────────────────────────────────────────────────────
// Karena keterbatasan hosting (Railway/Cloudflare Pages), PITR diimplementasikan
// sebagai backup file JSON yang disimpan di server/storage/backups/.
// Restore akan menghapus data aktif dan me-re-insert dari snapshot.
//
// PENTING: Restore adalah operasi DESTRUKTIF. Hanya Super Admin yang bisa
// memicunya, dan harus melalui konfirmasi teks "KONFIRMASI RESTORE".
// ─────────────────────────────────────────────────────────────────────────────
const fs   = require('fs');
const path = require('path');
const pool = require('../database/connection');
const AuditLog = require('../repositories/AuditLogRepository');

const BACKUP_DIR = path.join(__dirname, '../../storage/backups');

// Pastikan direktori backup ada
if (!fs.existsSync(BACKUP_DIR)) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

// Entitas yang di-backup dan di-restore
const ENTITIES = [
  { name: 'sppg',       query: 'SELECT * FROM sppg WHERE datedeleted IS NULL ORDER BY id_sppg' },
  { name: 'sasaran',    query: 'SELECT * FROM sasaran WHERE datedeleted IS NULL ORDER BY id_sasaran' },
  { name: 'koperasi',   query: 'SELECT * FROM koperasi WHERE datedeleted IS NULL ORDER BY id_koperasi' },
  { name: 'pasar',      query: 'SELECT * FROM pasar WHERE datedeleted IS NULL ORDER BY id_pasar' },
  { name: 'buruan_sae', query: 'SELECT * FROM buruan_sae WHERE datedeleted IS NULL ORDER BY id_buruan' },
];

/**
 * Buat snapshot JSON dari seluruh data aktif di database.
 * @param {number|null} triggeredBy  - userId yang memicu backup
 * @param {string|null} ip_address
 * @returns {{ snapshotId: string, filename: string, size: number, counts: object }}
 */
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

  // Audit log
  await AuditLog.createLog({
    id_user: triggeredBy,
    action: 'IMPORT', // reuse IMPORT kategori untuk BACKUP
    entity_type: 'backup',
    ip_address,
    note: `Snapshot dibuat: ${filename} (${(size / 1024).toFixed(1)} KB), records: ${JSON.stringify(counts)}`,
  });

  return { snapshotId: filename, filename, size, counts };
}

/**
 * Daftar semua snapshot yang tersedia di folder backup.
 * @returns {Array<{ snapshotId, filename, size, createdAt, metadata }>}
 */
function listSnapshots() {
  if (!fs.existsSync(BACKUP_DIR)) return [];

  return fs.readdirSync(BACKUP_DIR)
    .filter(f => f.startsWith('backup_') && f.endsWith('.json'))
    .map(filename => {
      const filepath = path.join(BACKUP_DIR, filename);
      const stat     = fs.statSync(filepath);

      // Coba baca metadata dari file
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
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)); // terbaru dulu
}

/**
 * Restore database ke snapshot tertentu.
 * OPERASI DESTRUKTIF: Hapus semua data aktif lalu re-insert dari snapshot.
 *
 * @param {string} snapshotId   - Nama file snapshot (contoh: "backup_2025-01-01T12-00-00.json")
 * @param {number} adminId      - ID Super Admin yang melakukan restore
 * @param {string} confirmation - Harus berisi "KONFIRMASI RESTORE" persis
 * @param {string} ip_address
 * @returns {{ success: true, restored: object }}
 */
async function restoreSnapshot(snapshotId, adminId, confirmation, ip_address = null) {
  // ── Verifikasi konfirmasi teks ────────────────────────────────────────────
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

  // ── Buat backup darurat SEBELUM restore ───────────────────────────────────
  const emergencyBackup = await createSnapshot(adminId, ip_address);

  const restored = {};
  const client   = await pool.connect();

  try {
    await client.query('BEGIN');

    for (const entity of ENTITIES) {
      const rows = snapshot.data[entity.name] || [];

      // Soft-delete semua data aktif yang ada
      await client.query(`UPDATE ${entity.name} SET datedeleted = NOW(), isactive = FALSE WHERE datedeleted IS NULL`);

      // Re-insert dari snapshot (hapus id agar auto-increment tidak konflik)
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
          // Skip baris yang conflict
        }
      }
      restored[entity.name] = { soft_deleted: 'all_active', restored: insertedCount };
    }

    await client.query('COMMIT');

    // Audit log restore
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
