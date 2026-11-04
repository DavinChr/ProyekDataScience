
/**
 * Matriks hak akses untuk setiap role.
 * Digunakan oleh middleware requirePermission untuk membatasi aksi pada resource.
 *
 * @type {Record<string, { create: boolean, read: boolean, update: boolean, delete: boolean }>}
 */
const ROLE_PERMISSIONS = {
  'Admin':        { create: true,  read: true,  update: true,  delete: true,  export: true  },
  'Super Admin':  { create: true,  read: true,  update: true,  delete: true,  export: true  },
  'Editor':       { create: true,  read: true,  update: true,  delete: false, export: true  },
  'Kepala SPPG':  { create: false, read: true,  update: true,  delete: false, export: false },
  'Guest':        { create: false, read: true,  update: false, delete: false, export: false },
};

module.exports = { ROLE_PERMISSIONS };
