// Handler endpoint pengelolaan data Satuan Pelayanan Pangan Gizi (SPPG)
// Mendukung CRUD data SPPG, filter status aktif, dan penghapusan massal (bulk delete)

const { handle } = require('../middleware/errorHandler');
const { validateSPPGInput, validateCoordinatesOnly } = require('../validators/sppg.validator');
const SPPGService = require('../services/SPPGService');

// Mengambil seluruh data SPPG aktif atau semua (opsional via ?aktif=true|false|all)
const getAll = handle(async (req, res) => {
  const rows = await SPPGService.getAll(req.query.aktif);
  res.json(rows);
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
  res.json(result.data);
});

// Menghapus lunak (soft-delete) satu data SPPG berdasarkan ID
const remove = handle(async (req, res) => {
  const { id } = req.params;
  await SPPGService.deleteSPPG(id, {
    userId: req.userId,
    ip_address: req.ip || req.headers['x-forwarded-for'] || null,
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
  res.json({ success: true, deleted: result.deleted, ids: result.ids });
});

module.exports = { getAll, create, update, remove, bulkDelete };
