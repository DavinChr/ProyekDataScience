/**
 * @file permissions.js
 * @description Definisi matriks perizinan CRUD (Create, Read, Update, Delete)
 * berdasarkan level role pengguna di sistem.
 * @module ConstantsPermissions
 */

/**
 * Matriks hak akses untuk setiap role.
 * Digunakan oleh middleware requirePermission untuk membatasi aksi pada resource.
 *
 * @type {Record<string, { create: boolean, read: boolean, update: boolean, delete: boolean }>}
 */
const ROLE_PERMISSIONS = {
  'Admin':        { create: true,  read: true,  update: true,  delete: true  },
  'Super Admin':  { create: true,  read: true,  update: true,  delete: true  },
  'Editor':       { create: true,  read: true,  update: true,  delete: true  },
  'Kepala SPPG':  { create: false, read: true,  update: true,  delete: false },
  'Guest':        { create: false, read: true,  update: false, delete: false },
};

module.exports = { ROLE_PERMISSIONS };
