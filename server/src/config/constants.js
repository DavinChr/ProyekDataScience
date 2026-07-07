// config/constants.js — Application-wide constants
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Permission matrix — matches AuthContext.jsx on the frontend.
 * Single source of truth untuk RBAC di sisi server.
 */
const ROLE_PERMISSIONS = {
  'Admin':        { create: true,  read: true,  update: true,  delete: true  },
  'Super Admin':  { create: true,  read: true,  update: true,  delete: true  },
  'Editor':       { create: true,  read: true,  update: true,  delete: true  },
  // Kepala SPPG: update=true but only for their own SPPG (enforced in route handler)
  'Kepala SPPG':  { create: false, read: true,  update: true,  delete: false },
  'Guest':        { create: false, read: true,  update: false, delete: false },
};

/** In-memory role cache TTL (ms) */
const ROLE_CACHE_TTL = 60000;

module.exports = { ROLE_PERMISSIONS, ROLE_CACHE_TTL };
