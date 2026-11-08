// Layanan backup dan restore data basis data (Point-in-Time Restore via Snapshot JSON)
// Menyimpan snapshot JSONB seluruh entitas aktif ke tabel PostgreSQL system_backups
// sehingga data tidak hilang saat Railway melakukan redeploy/restart

const pool = require('../database/connection');
const AuditLog = require('../repositories/AuditLogRepository');

// Daftar entitas data yang disertakan dalam snapshot backup
const ENTITIES = [
  { name: 'sppg',       query: 'SELECT * FROM sppg WHERE datedeleted IS NULL ORDER BY id_sppg' },
  { name: 'sasaran',    query: 'SELECT * FROM sasaran WHERE datedeleted IS NULL ORDER BY id_sasaran' },
  { name: 'koperasi',   query: 'SELECT * FROM koperasi WHERE datedeleted IS NULL ORDER BY id_koperasi' },
  { name: 'pasar',      query: 'SELECT * FROM pasar WHERE datedeleted IS NULL ORDER BY id_pasar' },
  { name: 'buruan_sae', query: 'SELECT * FROM buruan_sae WHERE datedeleted IS NULL ORDER BY id_buruan' },
  { name: 'buruan_sae_bahan_baku', query: 'SELECT * FROM buruan_sae_bahan_baku ORDER BY id_buruan, id_bahan' },
];

// Whitelist kolom resmi per entitas untuk mencegah dynamic identifier injection saat restore
const ALLOWED_COLUMNS = {
  sppg: new Set([
    'id_sppg', 'id_user', 'id_kelurahan', 'nama', 'nama_kepala', 'nama_yayasan',
    'email_kepala', 'nohp_kepala', 'alamat', 'latitude', 'longitude',
    'waktu_masak', 'waktu_mulai_distribusi', 'waktu_selesai_distribusi',
    'isactive', 'datecreated', 'datedeleted'
  ]),
  sasaran: new Set([
    'id_sasaran', 'id_sppg', 'id_kelurahan', 'id_lokasi', 'nama', 'alamat',
    'latitude', 'longitude', 'jumlahporsi', 'tanggal_pemberian',
    'isactive', 'datecreated', 'datedeleted'
  ]),
  koperasi: new Set([
    'id_koperasi', 'id_kelurahan', 'nama', 'alamat', 'latitude', 'longitude',
    'isactive', 'datecreated', 'datedeleted'
  ]),
  pasar: new Set([
    'id_pasar', 'id_kelurahan', 'nama', 'alamat', 'latitude', 'longitude',
    'isactive', 'datecreated', 'datedeleted'
  ]),
  buruan_sae: new Set([
    'id_buruan', 'id_kelurahan', 'nama', 'alamat', 'latitude', 'longitude',
    'isactive', 'datecreated', 'datedeleted'
  ]),
  buruan_sae_bahan_baku: new Set([
    'id_buruan', 'id_bahan', 'rata2produksi', 'is_kg', 'datecreated', 'datedeleted'
  ]),
};

function escapeIdentifier(identifier) {
  return `"${String(identifier).replace(/"/g, '""')}"`;
}

// Pastikan tabel system_backups tersedia di database saat service dijalankan
async function ensureBackupTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS system_backups (
      id            SERIAL PRIMARY KEY,
      snapshot_id   TEXT UNIQUE NOT NULL,
      created_at    TIMESTAMPTZ DEFAULT NOW(),
      created_by    INTEGER REFERENCES users(id_user) ON DELETE SET NULL,
      size_bytes    INTEGER,
      record_counts JSONB,
      snapshot_data JSONB NOT NULL
    )
  `);
}

// Inisialisasi: buat tabel system_backups jika belum ada
ensureBackupTable().catch(err =>
  console.error('[BackupService] Gagal memastikan tabel system_backups:', err.message)
);

// Membuat snapshot JSONB dari seluruh data aktif di database dan menyimpannya ke PostgreSQL
async function createSnapshot(triggeredBy = null, ip_address = null) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const snapshotId = `backup_${timestamp}`;

  const snapshot = {
    metadata: {
      snapshotId,
      createdAt: new Date().toISOString(),
      createdBy: triggeredBy,
      version: '2.0',
    },
    data: {},
  };

  const counts = {};
  for (const entity of ENTITIES) {
    const res = await pool.query(entity.query);
    snapshot.data[entity.name] = res.rows;
    counts[entity.name] = res.rowCount;
  }

  const sizeBytes = Buffer.byteLength(JSON.stringify(snapshot), 'utf8');

  // Simpan snapshot ke tabel PostgreSQL (tidak ada ketergantungan pada filesystem)
  await pool.query(`
    INSERT INTO system_backups (snapshot_id, created_by, size_bytes, record_counts, snapshot_data)
    VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (snapshot_id) DO UPDATE SET
      snapshot_data  = EXCLUDED.snapshot_data,
      record_counts  = EXCLUDED.record_counts,
      size_bytes     = EXCLUDED.size_bytes
  `, [snapshotId, triggeredBy || null, sizeBytes, JSON.stringify(counts), JSON.stringify(snapshot)]);

  // Catat log aktivitas backup ke tabel audit_logs
  await AuditLog.createLog({
    id_user: triggeredBy,
    action: 'IMPORT',
    entity_type: 'backup',
    ip_address,
    note: `Snapshot dibuat: ${snapshotId} (${(sizeBytes / 1024).toFixed(1)} KB), records: ${JSON.stringify(counts)}`,
  });

  return { snapshotId, filename: snapshotId, size: sizeBytes, sizeKb: (sizeBytes / 1024).toFixed(1), counts };
}

// Mengambil daftar seluruh snapshot yang tersimpan di tabel system_backups
async function listSnapshots() {
  const result = await pool.query(`
    SELECT
      sb.id,
      sb.snapshot_id,
      sb.snapshot_id AS filename,
      sb.created_at,
      sb.size_bytes,
      sb.record_counts,
      u.username AS created_by_username,
      sb.created_by
    FROM system_backups sb
    LEFT JOIN users u ON sb.created_by = u.id_user
    ORDER BY sb.created_at DESC
  `);

  return result.rows.map(r => ({
    snapshotId:       r.snapshot_id,
    filename:         r.filename,
    size:             r.size_bytes,
    sizeKb:           r.size_bytes ? (r.size_bytes / 1024).toFixed(1) : '?',
    createdAt:        r.created_at,
    createdBy:        r.created_by,
    createdByUsername: r.created_by_username || `User #${r.created_by}` || 'System',
    recordCounts:     r.record_counts,
  }));
}

// Merestore database dari snapshot tertentu yang tersimpan di tabel system_backups
// Operasi destruktif — hanya dapat dilakukan oleh Super Admin
async function restoreSnapshot(snapshotId, adminId, confirmation, ip_address = null) {
  // 1. Verifikasi teks konfirmasi
  if (confirmation !== 'KONFIRMASI RESTORE') {
    throw new Error('Teks konfirmasi tidak valid. Ketik "KONFIRMASI RESTORE" persis untuk melanjutkan.');
  }

  // 2. Baca snapshot dari database
  const snapResult = await pool.query(
    'SELECT snapshot_data FROM system_backups WHERE snapshot_id = $1',
    [snapshotId]
  );
  if (!snapResult.rows.length) {
    throw new Error(`Snapshot "${snapshotId}" tidak ditemukan.`);
  }

  const snapshot = snapResult.rows[0].snapshot_data;
  if (!snapshot?.data) {
    throw new Error('Format snapshot tidak valid.');
  }

  // 3. Buat backup darurat sebelum menjalankan restore
  const emergencyBackup = await createSnapshot(adminId, ip_address);

  const restored = {};
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    for (const entity of ENTITIES) {
      const rows = snapshot.data[entity.name] || [];

      // Tandai soft-delete seluruh data aktif saat ini
      if (['sppg', 'sasaran', 'koperasi', 'pasar', 'buruan_sae'].includes(entity.name)) {
        await client.query(`UPDATE ${entity.name} SET datedeleted = NOW(), isactive = FALSE WHERE datedeleted IS NULL`);
      } else if (entity.name === 'buruan_sae_bahan_baku') {
        await client.query(`DELETE FROM buruan_sae_bahan_baku`);
      }

      // Masukkan ulang data dari snapshot menggunakan batch upsert berkecepatan tinggi
      let restoredCount = 0;
      const allowedCols = ALLOWED_COLUMNS[entity.name] || new Set();
      const conflictCols = getConflictCols(entity.name).filter(c => allowedCols.has(c));
      const escapedConflict = conflictCols.map(escapeIdentifier).join(', ');

      const validRows = rows.filter(r => r && typeof r === 'object');
      if (validRows.length > 0) {
        const allKeys = Array.from(allowedCols).filter(k => k !== 'statuschangedat');
        const entityKeys = allKeys.filter(k => validRows.some(r => r[k] !== undefined));

        const cols = entityKeys.map(escapeIdentifier).join(', ');
        const updateSet = entityKeys
          .filter(k => !conflictCols.includes(k) && k !== 'datedeleted')
          .map(k => `${escapeIdentifier(k)} = EXCLUDED.${escapeIdentifier(k)}`)
          .join(', ');

        const BATCH_SIZE = 100;
        for (let i = 0; i < validRows.length; i += BATCH_SIZE) {
          const chunk = validRows.slice(i, i + BATCH_SIZE);
          const valuesClause = [];
          const params = [];
          let paramIdx = 1;

          for (const row of chunk) {
            const rowPlaceholders = [];
            for (const key of entityKeys) {
              rowPlaceholders.push(`$${paramIdx++}`);
              params.push(row[key] !== undefined ? row[key] : null);
            }
            valuesClause.push(`(${rowPlaceholders.join(', ')})`);
          }

          try {
            const query = `
              INSERT INTO ${escapeIdentifier(entity.name)} (${cols})
              VALUES ${valuesClause.join(', ')}
              ON CONFLICT (${escapedConflict}) DO UPDATE SET
                ${updateSet || 'datedeleted = NULL'},
                datedeleted = NULL
            `;
            await client.query(query, params);
            restoredCount += chunk.length;
          } catch (batchErr) {
            // Fallback baris-per-baris jika salah satu baris dalam batch melanggar constraint
            for (const row of chunk) {
              const singleParams = entityKeys.map(k => (row[k] !== undefined ? row[k] : null));
              const singlePlaceholders = entityKeys.map((_, idx) => `$${idx + 1}`).join(', ');
              try {
                await client.query(
                  `INSERT INTO ${escapeIdentifier(entity.name)} (${cols})
                   VALUES (${singlePlaceholders})
                   ON CONFLICT (${escapedConflict}) DO UPDATE SET
                     ${updateSet || 'datedeleted = NULL'},
                     datedeleted = NULL`,
                  singleParams
                );
                restoredCount++;
              } catch (rowErr) {
                console.warn(`[Restore Fallback] Skip row in ${entity.name}:`, rowErr.message);
              }
            }
          }
        }
      }
      restored[entity.name] = { restored: restoredCount };
    }

    await client.query('COMMIT');

    // Catat log aksi restore ke tabel audit
    await AuditLog.createLog({
      id_user: adminId,
      action: 'RESTORE',
      entity_type: 'backup',
      ip_address,
      note: `Database di-restore ke snapshot: ${snapshotId}. Emergency backup: ${emergencyBackup.snapshotId}. Restored: ${JSON.stringify(restored)}`,
    });

    return { success: true, restoredFrom: snapshotId, emergencyBackup: emergencyBackup.snapshotId, restored };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Helper: mendapatkan nama kolom primary key / conflict key per entitas
function getConflictCols(entityName) {
  const map = {
    sppg:                  ['id_sppg'],
    sasaran:               ['id_sasaran'],
    koperasi:              ['id_koperasi'],
    pasar:                 ['id_pasar'],
    buruan_sae:            ['id_buruan'],
    buruan_sae_bahan_baku: ['id_buruan', 'id_bahan'],
  };
  return map[entityName] || ['id'];
}

module.exports = { createSnapshot, listSnapshots, restoreSnapshot };
