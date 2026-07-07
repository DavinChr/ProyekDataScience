// services/SPPGService.js — Business logic for SPPG domain
// ─────────────────────────────────────────────────────────────────────────────
const SPPGRepo = require('../repositories/SPPGRepository');
const { resolveKepalaOwnedSPPGIds } = require('../config/permissions');

/** Fetch all SPPG with optional aktif filter. */
async function getAll(aktif) {
  return SPPGRepo.findAll(aktif);
}

/**
 * Create a new SPPG.
 * Enforces: duplicate name check.
 * @returns {{ data: object }|{ conflict: object }}
 */
async function createSPPG({ userId, id_kelurahan, nama, nama_kepala, alamat,
                             latitude, longitude, waktu_masak,
                             waktu_mulai_distribusi, waktu_selesai_distribusi }) {
  const existing = await SPPGRepo.findDuplicateByName(nama);
  if (existing) {
    return {
      conflict: {
        error: `SPPG "${nama.trim()}" sudah terdaftar`,
        field: 'nama',
        detail: `Data SPPG dengan nama "${existing.nama}" sudah ada (ID: ${existing.id_sppg}). Gunakan nama yang berbeda atau edit data yang sudah ada.`,
        existingId: existing.id_sppg,
      },
    };
  }

  const row = await SPPGRepo.create({
    userId: userId || null,
    id_kelurahan: id_kelurahan || null,
    nama: nama.trim(),
    nama_kepala: nama_kepala || null,
    alamat: alamat.trim(),
    latitude: latitude || null,
    longitude: longitude || null,
    waktu_masak: waktu_masak || null,
    waktu_mulai_distribusi: waktu_mulai_distribusi || null,
    waktu_selesai_distribusi: waktu_selesai_distribusi || null,
  });
  return { data: row };
}

/**
 * Update an existing SPPG.
 * Enforces: Kepala SPPG can only edit their own SPPG.
 * @returns {{ data: object }|{ forbidden: object }|{ notFound: true }}
 */
async function updateSPPG(id, patch, { userRole, userId } = {}) {
  // ── RBAC: Kepala SPPG can only edit their own SPPG ─────────────────────
  if (userRole === 'Kepala SPPG' && userId) {
    const ownedIds = await resolveKepalaOwnedSPPGIds(userId);
    if (!ownedIds.includes(parseInt(id))) {
      return {
        forbidden: {
          error: 'Akses ditolak: Anda hanya dapat mengubah data SPPG yang Anda kepalai',
          role: userRole,
          allowedSPPGs: ownedIds,
        },
      };
    }
  }

  const row = await SPPGRepo.update(id, patch);
  if (!row) return { notFound: true };
  return { data: row };
}

/** Soft-delete a SPPG. */
async function deleteSPPG(id) {
  await SPPGRepo.softDelete(id);
}

module.exports = { getAll, createSPPG, updateSPPG, deleteSPPG };
