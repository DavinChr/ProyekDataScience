// Handler endpoint pengelolaan data Sasaran Penerima Manfaat (Sekolah & Lembaga)
// Mendukung CRUD sasaran penerima, filter per SPPG pemasok, dan penghapusan massal

const { handle } = require('../middleware/errorHandler');
const { validateSasaranInput, validateSasaranUpdateFields } = require('../validators/sasaran.validator');
const SasaranService = require('../services/SasaranService');
const AuditLog = require('../repositories/AuditLogRepository');

// Mengambil seluruh data sasaran penerima (opsional filter status aktif dan id_sppg)
const getAll = handle(async (req, res) => {
  const { aktif, id_sppg } = req.query;
  const rows = await SasaranService.getAll(aktif, id_sppg);
  res.json(rows);
});

// Menambahkan data sasaran baru (nama sekolah, jumlah porsi siswa, relasi ke SPPG dan Kelurahan)
const create = handle(async (req, res) => {
  const { nama, alamat, latitude, longitude, jumlahporsi,
    id_sppg, id_kelurahan, id_lokasi, tanggal_pemberian, isactive } = req.body;

  const errors = validateSasaranInput(req.body);
  if (errors.length > 0) {
    return res.status(400).json({
      error: errors[0].message,
      field: errors[0].field,
      detail: errors.map(e => `${e.field}: ${e.message}`).join('; '),
    });
  }

  const result = await SasaranService.createSasaran({
    id_sppg, id_kelurahan, id_lokasi, nama, alamat,
    latitude, longitude, jumlahporsi,
    tanggal_pemberian: tanggal_pemberian || null,
    isactive: isactive !== false,
    userId: req.userId || null,
    ip_address: req.ip || req.headers['x-forwarded-for'] || null,
  });

  if (result.conflict) return res.status(409).json(result.conflict);

  if (result.data) {
    await AuditLog.createLog({
      id_user: req.userId || null,
      action: 'CREATE',
      entity_type: 'sasaran',
      entity_id: result.data.id_sasaran,
      entity_name: result.data.nama,
      ip_address: req.ip || null,
      new_values: result.data,
      note: `Menambahkan sasaran: ${result.data.nama}`,
    });
  }

  res.status(201).json(result.data);
});

// Memperbarui atribut data sasaran (nama, alamat, koordinat, jumlah porsi, atau relasi SPPG)
const update = handle(async (req, res) => {
  const { id } = req.params;
  const { nama, alamat, latitude, longitude, jumlahporsi,
    id_sppg, id_kelurahan, isactive, tanggal_pemberian } = req.body;

  const fieldError = validateSasaranUpdateFields({ latitude, longitude, jumlahporsi });
  if (fieldError) return res.status(400).json(fieldError);

  const result = await SasaranService.updateSasaran(id, {
    nama, alamat, latitude, longitude, jumlahporsi,
    id_sppg, id_kelurahan, isactive, tanggal_pemberian,
  }, {
    userRole: req.userRole,
    userId: req.userId,
    ip_address: req.ip || req.headers['x-forwarded-for'] || null,
  });

  if (result.forbidden) return res.status(403).json(result.forbidden);
  if (result.notFound) return res.status(404).json({ error: 'Sasaran tidak ditemukan' });

  if (result.data) {
    await AuditLog.createLog({
      id_user: req.userId || null,
      action: 'UPDATE',
      entity_type: 'sasaran',
      entity_id: result.data.id_sasaran || parseInt(id),
      entity_name: result.data.nama,
      ip_address: req.ip || null,
      new_values: result.data,
      note: `Memperbarui sasaran ID ${id}: ${result.data.nama || ''}`,
    });
  }

  res.json(result.data);
});

// Menghapus lunak (soft-delete) satu data sasaran sekolah berdasarkan ID
const remove = handle(async (req, res) => {
  const { id } = req.params;
  await SasaranService.deleteSasaran(id, {
    userId: req.userId,
    ip_address: req.ip || req.headers['x-forwarded-for'] || null,
  });

  await AuditLog.createLog({
    id_user: req.userId || null,
    action: 'DELETE',
    entity_type: 'sasaran',
    entity_id: parseInt(id),
    ip_address: req.ip || null,
    note: `Menghapus sasaran ID ${id}`,
  });

  res.json({ success: true, id });
});

// Menghapus banyak data sasaran sekaligus (bulk delete) secara aman dalam batch
const bulkDelete = handle(async (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'Body harus berisi array "ids" yang tidak kosong' });
  }
  if (ids.length > 500) {
    return res.status(400).json({ error: 'Maksimal 500 ID per sekali bulk delete' });
  }
  const result = await SasaranService.bulkDeleteSasaran(ids);

  await AuditLog.createLog({
    id_user: req.userId || null,
    action: 'BULK_DELETE',
    entity_type: 'sasaran',
    ip_address: req.ip || null,
    note: `Menghapus ${result.deleted || ids.length} sasaran (IDs: ${ids.join(', ')})`,
  });

  res.json({ success: true, deleted: result.deleted, ids: result.ids });
});

module.exports = { getAll, create, update, remove, bulkDelete };
