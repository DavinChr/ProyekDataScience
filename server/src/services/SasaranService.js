// services/SasaranService.js — Business logic for Sasaran domain
// ─────────────────────────────────────────────────────────────────────────────
const SasaranRepo = require('../repositories/SasaranRepository');

/** Fetch all Sasaran with optional filters. */
async function getAll(aktif, id_sppg) {
  return SasaranRepo.findAll(aktif, id_sppg);
}

/**
 * Create a new Sasaran.
 * Enforces: composite duplicate check (nama + id_sppg).
 * @returns {{ data: object }|{ conflict: object }}
 */
async function createSasaran({ id_sppg, id_kelurahan, id_lokasi, nama, alamat,
                                latitude, longitude, jumlahporsi }) {
  const existing = await SasaranRepo.findDuplicate(nama, id_sppg);
  if (existing) {
    return {
      conflict: {
        error: `Sasaran "${nama.trim()}" sudah terdaftar pada SPPG yang sama`,
        field: 'nama',
        detail: `Data sasaran dengan nama "${existing.nama}" sudah ada (ID: ${existing.id_sasaran}). Gunakan nama yang berbeda atau ubah SPPG pengirim.`,
        existingId: existing.id_sasaran,
      },
    };
  }

  const row = await SasaranRepo.create({
    id_sppg:      id_sppg || null,
    id_kelurahan: id_kelurahan || null,
    id_lokasi:    id_lokasi || null,
    nama:         nama.trim(),
    alamat:       alamat.trim(),
    latitude:     latitude || null,
    longitude:    longitude || null,
    jumlahporsi:  jumlahporsi || null,
  });
  return { data: row };
}

/**
 * Update an existing Sasaran.
 * @returns {{ data: object }|{ notFound: true }}
 */
async function updateSasaran(id, patch) {
  const row = await SasaranRepo.update(id, patch);
  if (!row) return { notFound: true };
  return { data: row };
}

/** Soft-delete a Sasaran. */
async function deleteSasaran(id) {
  await SasaranRepo.softDelete(id);
}

module.exports = { getAll, createSasaran, updateSasaran, deleteSasaran };
