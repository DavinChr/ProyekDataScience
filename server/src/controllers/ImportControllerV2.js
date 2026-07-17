// controllers/ImportControllerV2.js — Controller untuk import pipeline v2
// ─────────────────────────────────────────────────────────────────────────────
// Endpoint ini menerima JSON body dari frontend (bukan multipart file upload).
// Frontend bertanggung jawab mem-parse file Excel dengan library xlsx,
// lalu mengirimkan payload terstruktur ke endpoint ini.
//
// Route: POST /api/import/v2
// Auth:  requireAdminOnly (diatur di router)
// Body:  { distribusi[], buruanSae[], pasar[], koperasi[], filename?, templateVersion? }
// ─────────────────────────────────────────────────────────────────────────────
const { handle }      = require('../middleware/errorHandler');
const ImportServiceV2 = require('../services/import/ImportServiceV2');

/**
 * POST /api/import/v2
 *
 * Menerima payload JSON dari frontend yang sudah mem-parse file Excel.
 * Mendelegasikan ke ImportServiceV2.processPayload() yang menjalankan
 * seluruh operasi dalam satu transaksi ACID.
 *
 * Request Body (JSON):
 * {
 *   "filename": "Data_MBG_Juli.xlsx",           // opsional, untuk logging
 *   "templateVersion": "2.0",                    // opsional, untuk validasi
 *   "distribusi": [                              // wajib (bisa [])
 *     {
 *       "sppg_nama": "SPPG Kota Bandung ...",
 *       "sppg_alamat": "Jl. ...",
 *       "sppg_latitude": -6.9,
 *       "sppg_longitude": 107.6,
 *       "sppg_kelurahan": "Antapani Kidul",
 *       "sasaran_nama": "SDN 1 Antapani",
 *       "sasaran_alamat": "Jl. ...",
 *       "sasaran_latitude": -6.91,
 *       "sasaran_longitude": 107.61,
 *       "sasaran_jumlah_porsi": 120,
 *       "sasaran_kelurahan": "Antapani Kidul"
 *     },
 *     ...
 *   ],
 *   "buruanSae": [{ "nama": "...", "alamat": "...", ... }],
 *   "pasar":     [{ "nama": "...", "alamat": "...", ... }],
 *   "koperasi":  [{ "nama": "...", "alamat": "...", ... }]
 * }
 *
 * Response (success):
 * {
 *   "success": true,
 *   "duration_ms": 1234,
 *   "template_version": "2.0",
 *   "warnings": [],
 *   "results": {
 *     "distribusi": {
 *       "sppg":    { "inserted": 10, "updated": 5 },
 *       "sasaran": { "inserted": 87, "updated": 12, "skipped": 0, "errored": 0, "errors": [] }
 *     },
 *     "buruanSae": { "inserted": 3, "updated": 1, "skipped": 0, "errored": 0, "errors": [] },
 *     "pasar":     { "inserted": 2, "updated": 0, "skipped": 0, "errored": 0, "errors": [] },
 *     "koperasi":  { "inserted": 1, "updated": 0, "skipped": 0, "errored": 0, "errors": [] }
 *   }
 * }
 */
const importV2 = handle(async (req, res) => {
  const payload   = req.body;
  const userId    = req.userId    || null;
  const ipAddress = req.ip        || req.headers['x-forwarded-for'] || null;

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return res.status(400).json({
      error: 'Request body harus berupa JSON object dengan key distribusi, buruanSae, pasar, koperasi.',
    });
  }

  const result = await ImportServiceV2.processPayload(payload, userId, ipAddress);

  res.json(result);
});

module.exports = { importV2 };
