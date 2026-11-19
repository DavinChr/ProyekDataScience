// Controller untuk manajemen API Key (generate, list, revoke, regenerate)
// Endpoint ini hanya dapat diakses oleh Admin / Super Admin (protected via requireAdminOnly)

const ApiKeyService = require('../services/ApiKeyService');
const AuditLog = require('../repositories/AuditLogRepository');

// POST /api/api-keys/generate
// Body: { name?: string }
// Returns: { success, data: { key (plaintext — tampilkan SEKALI SAJA), id, key_prefix, name, status, created_at } }
const generate = async (req, res, next) => {
  try {
    const userId = req.userId;
    const name = req.body?.name?.trim() || null;

    const result = await ApiKeyService.createKey(userId, name);

    await AuditLog.createLog({
      id_user: userId || null,
      action: 'CREATE',
      entity_type: 'api_key',
      entity_id: result.id,
      entity_name: result.name || result.key_prefix,
      ip_address: req.ip || null,
      note: `Pembuatan API Key: ${result.name || result.key_prefix}`,
    });

    return res.status(201).json({
      success: true,
      data: {
        id: result.id,
        key: result.key,        // Plaintext — hanya dikembalikan sekali
        key_prefix: result.key_prefix,
        name: result.name,
        status: result.status,
        created_at: result.created_at,
      },
      message: 'Simpan API Key ini sekarang. Key tidak dapat ditampilkan ulang setelah halaman ini ditutup.',
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/api-keys
// Returns: { success, data: [ { id, key_prefix, name, status, created_at, revoked_at, last_used_at } ] }
const list = async (req, res, next) => {
  try {
    const keys = await ApiKeyService.listKeys(req.userId);
    return res.json({ success: true, data: keys });
  } catch (err) {
    next(err);
  }
};

// POST /api/api-keys/:id/revoke
// Returns: { success, data: { id, status, revoked_at } }
const revoke = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    if (!id || isNaN(id)) {
      return res.status(400).json({ success: false, error: 'ID tidak valid.' });
    }

    const result = await ApiKeyService.revokeKey(id, req.userId);
    if (!result) {
      return res.status(404).json({
        success: false,
        error: 'API Key tidak ditemukan atau sudah di-revoke.',
      });
    }

    await AuditLog.createLog({
      id_user: req.userId || null,
      action: 'DELETE',
      entity_type: 'api_key',
      entity_id: id,
      ip_address: req.ip || null,
      note: `Pencabutan (revoke) API Key ID ${id}`,
    });

    return res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

// POST /api/api-keys/:id/regenerate
// Returns: { success, data: { key (plaintext baru — sekali saja), id, key_prefix, ... } }
const regenerate = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    if (!id || isNaN(id)) {
      return res.status(400).json({ success: false, error: 'ID tidak valid.' });
    }

    const result = await ApiKeyService.regenerateKey(id, req.userId);
    if (!result) {
      return res.status(404).json({
        success: false,
        error: 'API Key tidak ditemukan.',
      });
    }

    await AuditLog.createLog({
      id_user: req.userId || null,
      action: 'UPDATE',
      entity_type: 'api_key',
      entity_id: id,
      entity_name: result.name || result.key_prefix,
      ip_address: req.ip || null,
      note: `Regenerasi API Key ID ${id} (${result.name || result.key_prefix})`,
    });

    return res.status(201).json({
      success: true,
      data: {
        id: result.id,
        key: result.key,
        key_prefix: result.key_prefix,
        name: result.name,
        status: result.status,
        created_at: result.created_at,
      },
      message: 'Key lama sudah dinonaktifkan. Simpan API Key baru ini sekarang.',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { generate, list, revoke, regenerate };
