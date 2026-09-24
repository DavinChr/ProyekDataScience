// Handler endpoint backup dan restore snapshot data point-in-time
// Fitur proteksi bencana: Snapshot dibuat oleh Admin/Super Admin, Restore khusus Super Admin

const { handle } = require('../middleware/errorHandler');
const BackupService = require('../services/BackupService');

// Membuat snapshot berkas JSON dari seluruh tabel data aktif saat ini
const createSnapshot = handle(async (req, res) => {
  const result = await BackupService.createSnapshot(
    req.userId || null,
    req.ip || req.headers['x-forwarded-for'] || null
  );
  res.status(201).json({
    success:    true,
    message:    `Snapshot berhasil dibuat: ${result.filename}`,
    snapshotId: result.snapshotId,
    filename:   result.filename,
    sizeKb:     (result.size / 1024).toFixed(1),
    counts:     result.counts,
  });
});

// Menampilkan daftar seluruh berkas snapshot backup yang tersedia di storage
const listSnapshots = handle(async (req, res) => {
  const snapshots = await BackupService.listSnapshots();
  res.json({ success: true, count: snapshots.length, snapshots });
});

// Memulihkan (restore) basis data kembali ke titik snapshot yang dipilih
// Operasi bersifat destruktif: wajib menyertakan kata konfirmasi persis "KONFIRMASI RESTORE"
const restoreSnapshot = handle(async (req, res) => {
  const { snapshotId, confirmation } = req.body;

  if (!snapshotId) {
    return res.status(400).json({ error: 'snapshotId wajib diisi' });
  }
  if (!confirmation) {
    return res.status(400).json({
      error: 'Konfirmasi wajib diisi. Ketik persis: "KONFIRMASI RESTORE"',
      hint:  'Ini adalah operasi destruktif yang akan menimpa data saat ini.',
    });
  }

  const result = await BackupService.restoreSnapshot(
    snapshotId,
    req.userId,
    confirmation,
    req.ip || req.headers['x-forwarded-for'] || null
  );

  res.json({
    success:         true,
    message:         `Database berhasil di-restore ke snapshot ${snapshotId}`,
    restoredFrom:    result.restoredFrom,
    emergencyBackup: result.emergencyBackup,
    restored:        result.restored,
  });
});

module.exports = { createSnapshot, listSnapshots, restoreSnapshot };
