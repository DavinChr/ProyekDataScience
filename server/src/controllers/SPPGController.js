// controllers/SPPGController.js — Thin handler for SPPG endpoints
// ─────────────────────────────────────────────────────────────────────────────
const { handle }                                 = require('../middleware/errorHandler');
const { validateSPPGInput, validateCoordinatesOnly } = require('../validators/sppg.validator');
const SPPGService                                = require('../services/SPPGService');

/**
 * GET /api/sppg
 * Query params: ?aktif=true|false|all
 */
const getAll = handle(async (req, res) => {
  const rows = await SPPGService.getAll(req.query.aktif);
  res.json(rows);
});

/**
 * POST /api/sppg — RBAC: requires 'create' permission
 */
const create = handle(async (req, res) => {
  const { nama, nama_kepala, alamat, latitude, longitude,
          id_kelurahan, waktu_masak, waktu_mulai_distribusi,
          waktu_selesai_distribusi, id_user } = req.body;

  const errors = validateSPPGInput(req.body);
  if (errors.length > 0) {
    return res.status(400).json({
      error:  errors[0].message,
      field:  errors[0].field,
      detail: errors.map(e => `${e.field}: ${e.message}`).join('; '),
    });
  }

  const result = await SPPGService.createSPPG({
    userId:   req.userId || id_user || null,
    id_kelurahan, nama, nama_kepala, alamat,
    latitude, longitude, waktu_masak,
    waktu_mulai_distribusi, waktu_selesai_distribusi,
  });

  if (result.conflict) return res.status(409).json(result.conflict);
  res.status(201).json(result.data);
});

/**
 * PUT /api/sppg/:id — RBAC: requires 'update' permission
 */
const update = handle(async (req, res) => {
  const { id } = req.params;
  const { nama, nama_kepala, alamat, latitude, longitude,
          id_kelurahan, waktu_masak, waktu_mulai_distribusi,
          waktu_selesai_distribusi, isactive } = req.body;

  const coordError = validateCoordinatesOnly({ latitude, longitude });
  if (coordError) return res.status(400).json(coordError);

  const result = await SPPGService.updateSPPG(
    id,
    { nama, nama_kepala, alamat, latitude, longitude, id_kelurahan,
      waktu_masak, waktu_mulai_distribusi, waktu_selesai_distribusi, isactive },
    { userRole: req.userRole, userId: req.userId }
  );

  if (result.forbidden) return res.status(403).json(result.forbidden);
  if (result.notFound)  return res.status(404).json({ error: 'SPPG tidak ditemukan' });
  res.json(result.data);
});

/**
 * DELETE /api/sppg/:id — RBAC: requires 'delete' permission (soft-delete)
 */
const remove = handle(async (req, res) => {
  const { id } = req.params;
  await SPPGService.deleteSPPG(id);
  res.json({ success: true, id });
});

module.exports = { getAll, create, update, remove };
