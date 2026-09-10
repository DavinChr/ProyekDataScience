// Layanan logika bisnis untuk domain SPPG (validasi nama duplikat, pembatasan hak akses kepemilikan, CRUD, bulk delete)

const SPPGRepo = require('../repositories/SPPGRepository');
const { resolveKepalaOwnedSPPGIds } = require('../config/permissions');

// Mengambil seluruh data SPPG dengan opsi filter status aktif
async function getAll(aktif) {
  return SPPGRepo.findAll(aktif);
}

// Menambahkan data unit SPPG baru dengan pengecekan nama ganda
async function createSPPG({ userId, id_kelurahan, nama, nama_kepala, alamat,
  latitude, longitude, waktu_masak,
  waktu_mulai_distribusi, waktu_selesai_distribusi,
  nama_yayasan, email_kepala, nohp_kepala }) {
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
    nama_yayasan: nama_yayasan || null,
    email_kepala: email_kepala || null,
    nohp_kepala: nohp_kepala || null,
  });
  return { data: row };
}

// Memperbarui data SPPG dan memastikan Kepala SPPG hanya dapat mengubah unit yang dimilikinya
async function updateSPPG(id, patch, { userRole, userId } = {}) {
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

// Menghapus lunak (soft-delete) data SPPG
async function deleteSPPG(id) {
  await SPPGRepo.softDelete(id);
}

// Menghapus banyak data SPPG sekaligus (bulk soft-delete)
async function bulkDeleteSPPG(ids) {
  const result = await SPPGRepo.bulkSoftDelete(ids);
  return result;
}

module.exports = { getAll, createSPPG, updateSPPG, deleteSPPG, bulkDeleteSPPG };
