// controllers/SasaranController.js — Thin handler for Sasaran endpoints
// ─────────────────────────────────────────────────────────────────────────────
const { handle } = require('../middleware/errorHandler');
const { validateSasaranInput, validateSasaranUpdateFields } = require('../validators/sasaran.validator');
const SasaranService = require('../services/SasaranService');

/**
 * GET /api/sasaran
 * Query params: ?aktif=true|false  ?id_sppg=<id>
 */
const getAll = handle(async (req, res) => {
  const { aktif, id_sppg } = req.query;
  const rows = await SasaranService.getAll(aktif, id_sppg);
  res.json(rows);
});

/**
 * POST /api/sasaran — RBAC: requires 'create' permission
 */
const create = handle(async (req, res) => {
  const { nama, alamat, latitude, longitude, jumlahporsi,
    id_sppg, id_kelurahan, id_lokasi } = req.body;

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
    userId: req.userId || null,
    ip_address: req.ip || req.headers['x-forwarded-for'] || null,
  });

  if (result.conflict) return res.status(409).json(result.conflict);
  res.status(201).json(result.data);
});

/**
 * PUT /api/sasaran/:id — RBAC: requires 'update' permission
 */
const update = handle(async (req, res) => {
  const { id } = req.params;
  const { nama, alamat, latitude, longitude, jumlahporsi,
    id_sppg, id_kelurahan, isactive } = req.body;

  const fieldError = validateSasaranUpdateFields({ latitude, longitude, jumlahporsi });
  if (fieldError) return res.status(400).json(fieldError);

  const result = await SasaranService.updateSasaran(id, {
    nama, alamat, latitude, longitude, jumlahporsi,
    id_sppg, id_kelurahan, isactive,
  }, {
    userId: req.userId,
    ip_address: req.ip || req.headers['x-forwarded-for'] || null,
  });

  if (result.notFound) return res.status(404).json({ error: 'Sasaran tidak ditemukan' });
  res.json(result.data);
});

/**
 * DELETE /api/sasaran/:id — RBAC: requires 'delete' permission (soft-delete)
 */
const remove = handle(async (req, res) => {
  const { id } = req.params;
  await SasaranService.deleteSasaran(id, {
    userId: req.userId,
    ip_address: req.ip || req.headers['x-forwarded-for'] || null,
  });
  res.json({ success: true, id });
});

/**
 * DELETE /api/sasaran/bulk
 * Body: { ids: [1, 2, 3, ...] }
 * RBAC: requireAdminOnly (Admin / Super Admin saja)
 */
const bulkDelete = handle(async (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'Body harus berisi array "ids" yang tidak kosong' });
  }
  if (ids.length > 500) {
    return res.status(400).json({ error: 'Maksimal 500 ID per sekali bulk delete' });
  }
  const result = await SasaranService.bulkDeleteSasaran(ids, {
    userId: req.userId,
    ip_address: req.ip || req.headers['x-forwarded-for'] || null,
  });
  res.json({ success: true, deleted: result.deleted, ids: result.ids });
});

module.exports = { getAll, create, update, remove, bulkDelete };
