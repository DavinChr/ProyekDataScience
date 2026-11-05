// Handler endpoint pengelolaan data Satuan Pelayanan Pangan Gizi (SPPG)
// Mendukung CRUD data SPPG, filter status aktif, dan penghapusan massal (bulk delete)

const { handle } = require('../middleware/errorHandler');
const { validateSPPGInput, validateCoordinatesOnly } = require('../validators/sppg.validator');
const SPPGService = require('../services/SPPGService');
const AuditLog = require('../repositories/AuditLogRepository');

// Mengambil seluruh data SPPG aktif atau semua (opsional via ?aktif=true|false|all)
const PRIVILEGED_ROLES = new Set(['Admin', 'Super Admin', 'Editor', 'Kepala SPPG']);

// Mengambil seluruh data SPPG aktif atau semua (opsional via ?aktif=true|false|all)
// PRIVACY: Menyembunyikan kontak pribadi (email_kepala, nohp_kepala) untuk pengunjung publik tanpa login
const getAll = handle(async (req, res) => {
  const rows = await SPPGService.getAll(req.query.aktif);
  const isPrivileged = req.userRole && PRIVILEGED_ROLES.has(req.userRole);

  if (isPrivileged) {
    return res.json(rows);
  }

  // Response DTO publik: sanitasi nomor HP dan email penanggung jawab
  const publicRows = rows.map(({ email_kepala, nohp_kepala, ...rest }) => rest);
  res.json(publicRows);
});

// Menambahkan data SPPG baru (validasi input nama, alamat, koordinat, dan waktu operasional)
const create = handle(async (req, res) => {
  const { nama, nama_kepala, alamat, latitude, longitude,
    id_kelurahan, waktu_masak, waktu_mulai_distribusi,
    waktu_selesai_distribusi, id_user,
    nama_yayasan, email_kepala, nohp_kepala } = req.body;

  const errors = validateSPPGInput(req.body);
  if (errors.length > 0) {
    return res.status(400).json({
      error: errors[0].message,
      field: errors[0].field,
      detail: errors.map(e => `${e.field}: ${e.message}`).join('; '),
    });
  }

  const result = await SPPGService.createSPPG({
    userId: req.userId || id_user || null,
    id_kelurahan, nama, nama_kepala, alamat,
    latitude, longitude, waktu_masak,
    waktu_mulai_distribusi, waktu_selesai_distribusi,
    nama_yayasan: nama_yayasan || null,
    email_kepala: email_kepala || null,
    nohp_kepala: nohp_kepala || null,
    ip_address: req.ip || req.headers['x-forwarded-for'] || null,
  });

  if (result.conflict) return res.status(409).json(result.conflict);

  if (result.data) {
    await AuditLog.createLog({
      id_user: req.userId || null,
      action: 'CREATE',
      entity_type: 'sppg',
      entity_id: result.data.id_sppg,
      entity_name: result.data.nama,
      ip_address: req.ip || null,
      new_values: result.data,
      note: `Menambahkan SPPG: ${result.data.nama}`,
    });
  }

  res.status(201).json(result.data);
});

// Memperbarui atribut data SPPG (didukung pengecekan wewenang role Kepala SPPG dan Admin)
const update = handle(async (req, res) => {
  const { id } = req.params;
  const { nama, nama_kepala, alamat, latitude, longitude,
    id_kelurahan, waktu_masak, waktu_mulai_distribusi,
    waktu_selesai_distribusi, isactive,
    nama_yayasan, email_kepala, nohp_kepala } = req.body;

  const coordError = validateCoordinatesOnly({ latitude, longitude });
  if (coordError) return res.status(400).json(coordError);

  const result = await SPPGService.updateSPPG(
    id,
    {
      nama, nama_kepala, alamat, latitude, longitude, id_kelurahan,
      waktu_masak, waktu_mulai_distribusi, waktu_selesai_distribusi, isactive,
      nama_yayasan, email_kepala, nohp_kepala,
    },
    {
      userRole: req.userRole,
      userId: req.userId,
      ip_address: req.ip || req.headers['x-forwarded-for'] || null
    }
  );

  if (result.forbidden) return res.status(403).json(result.forbidden);
  if (result.notFound) return res.status(404).json({ error: 'SPPG tidak ditemukan' });

  if (result.data) {
    await AuditLog.createLog({
      id_user: req.userId || null,
      action: 'UPDATE',
      entity_type: 'sppg',
      entity_id: result.data.id_sppg || parseInt(id),
      entity_name: result.data.nama,
      ip_address: req.ip || null,
      new_values: result.data,
      note: `Memperbarui SPPG ID ${id}: ${result.data.nama || ''}`,
    });
  }

  res.json(result.data);
});

// Menghapus lunak (soft-delete) satu data SPPG berdasarkan ID
const remove = handle(async (req, res) => {
  const { id } = req.params;
  await SPPGService.deleteSPPG(id, {
    userId: req.userId,
    ip_address: req.ip || req.headers['x-forwarded-for'] || null,
  });

  await AuditLog.createLog({
    id_user: req.userId || null,
    action: 'DELETE',
    entity_type: 'sppg',
    entity_id: parseInt(id),
    ip_address: req.ip || null,
    note: `Menghapus SPPG ID ${id}`,
  });

  res.json({ success: true, id });
});

// Menghapus banyak data SPPG sekaligus (bulk delete) secara aman dalam batch
const bulkDelete = handle(async (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'Body harus berisi array "ids" yang tidak kosong' });
  }
  if (ids.length > 500) {
    return res.status(400).json({ error: 'Maksimal 500 ID per sekali bulk delete' });
  }
  const result = await SPPGService.bulkDeleteSPPG(ids);

  await AuditLog.createLog({
    id_user: req.userId || null,
    action: 'BULK_DELETE',
    entity_type: 'sppg',
    ip_address: req.ip || null,
    note: `Menghapus ${result.deleted || ids.length} SPPG (IDs: ${ids.join(', ')})`,
  });

  res.json({ success: true, deleted: result.deleted, ids: result.ids });
});

module.exports = { getAll, create, update, remove, bulkDelete };
