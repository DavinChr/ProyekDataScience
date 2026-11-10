// Handler endpoint manajemen pengguna sistem (Admin & Super Admin)
// Mendukung pembuatan akun baru, reset password staf, aktivasi/deaktivasi akun, dan daftar user

const pool = require('../database/connection');
const { handle } = require('../middleware/errorHandler');
const { hash } = require('../lib/crypto/bcrypt');
const AuditLog = require('../repositories/AuditLogRepository');

// Mengambil seluruh daftar pengguna aktif beserta nama perannya (role) dan SPPG yang dikelolanya
const getAllUsers = handle(async (req, res) => {
  const result = await pool.query(`
    SELECT 
      u.id_user,
      u.username,
      u.email,
      u.isactive,
      u.is_first_login,
      r.nama AS role,
      s.id_sppg,
      s.nama AS sppg_nama
    FROM users u
    LEFT JOIN roles r ON u.id_role = r.id_role
    LEFT JOIN sppg s ON s.id_user = u.id_user AND s.datedeleted IS NULL
    WHERE u.datedeleted IS NULL
    ORDER BY u.id_user ASC
  `);
  res.json(result.rows);
});

// Mereset kata sandi akun target oleh Administrator dan menonaktifkan paksaan is_first_login
const resetPassword = handle(async (req, res) => {
  const { targetUserId, newPassword } = req.body;
  if (!targetUserId || !newPassword) {
    return res.status(400).json({ error: 'targetUserId dan newPassword wajib diisi.' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'Password minimal 6 karakter.' });
  }

  const hashedPw = await hash(newPassword, 12);
  const result = await pool.query(
    'UPDATE users SET password = $1, is_first_login = false WHERE id_user = $2 AND datedeleted IS NULL RETURNING id_user, username',
    [hashedPw, targetUserId]
  );

  if (result.rowCount === 0) {
    return res.status(404).json({ error: 'User tidak ditemukan.' });
  }

  await AuditLog.createLog({
    id_user: req.userId || null,
    action: 'UPDATE',
    entity_type: 'user',
    entity_id: result.rows[0].id_user,
    entity_name: result.rows[0].username,
    ip_address: req.ip || null,
    note: `Reset password untuk user "${result.rows[0].username}"`,
  });

  res.json({
    success: true,
    message: `Password untuk user "${result.rows[0].username}" berhasil di-reset.`,
  });
});

// Mengubah status aktif/non-aktif akun pengguna
const toggleActive = handle(async (req, res) => {
  const { targetUserId, isactive } = req.body;
  if (targetUserId === undefined || isactive === undefined) {
    return res.status(400).json({ error: 'Data tidak lengkap.' });
  }

  const result = await pool.query(
    'UPDATE users SET isactive = $1 WHERE id_user = $2 AND datedeleted IS NULL RETURNING id_user, username, isactive',
    [isactive, targetUserId]
  );

  if (result.rowCount === 0) {
    return res.status(404).json({ error: 'User tidak ditemukan.' });
  }

  await AuditLog.createLog({
    id_user: req.userId || null,
    action: 'UPDATE',
    entity_type: 'user',
    entity_id: result.rows[0].id_user,
    entity_name: result.rows[0].username,
    ip_address: req.ip || null,
    new_values: { isactive },
    note: `Ubah status user "${result.rows[0].username}" menjadi ${isactive ? 'Aktif' : 'Non-aktif'}`,
  });

  res.json({
    success: true,
    user: result.rows[0],
    message: `Status user "${result.rows[0].username}" berhasil diubah menjadi ${isactive ? 'Aktif' : 'Non-aktif'}.`,
  });
});

// Membuat akun pengguna baru beserta role dan kata sandi ter-enkripsi
const createUser = handle(async (req, res) => {
  const { username, email, password, role, sppg_id } = req.body;
  if (!username || !password || !role) {
    return res.status(400).json({ error: 'Username, password, dan role wajib diisi.' });
  }

  // 1. Validasi keberadaan role yang diminta
  const roleRes = await pool.query('SELECT id_role FROM roles WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1))', [role]);
  if (roleRes.rowCount === 0) {
    return res.status(400).json({ error: `Role "${role}" tidak valid.` });
  }
  const roleId = roleRes.rows[0].id_role;

  // 2. Pastikan username belum pernah terdaftar sebelumnya
  const existing = await pool.query('SELECT id_user FROM users WHERE username = $1', [username]);
  if (existing.rowCount > 0) {
    return res.status(400).json({ error: `Username "${username}" sudah digunakan.` });
  }

  // 3. Hash password dengan bcrypt dan simpan akun baru (default is_first_login = true)
  const hashedPw = await hash(password, 12);
  const inserted = await pool.query(
    `INSERT INTO users (id_role, username, email, password, isactive, is_first_login)
     VALUES ($1, $2, $3, $4, TRUE, TRUE)
     RETURNING id_user, username, email`,
    [roleId, username, email || `${username}@mbg.local`, hashedPw]
  );

  const createdUser = inserted.rows[0];

  // 4. Jika role Kepala SPPG dan sppg_id disertakan, tautkan akun ke SPPG tersebut
  let linkedSPPG = null;
  if (role === 'Kepala SPPG' && sppg_id) {
    const targetId = parseInt(sppg_id, 10);
    if (!isNaN(targetId)) {
      // Lepas keterikatan lama pada unit SPPG target jika ada
      await pool.query('UPDATE sppg SET id_user = NULL WHERE id_sppg = $1', [targetId]);
      const sppgRes = await pool.query(
        'UPDATE sppg SET id_user = $1 WHERE id_sppg = $2 RETURNING id_sppg, nama',
        [createdUser.id_user, targetId]
      );
      if (sppgRes.rowCount > 0) {
        linkedSPPG = sppgRes.rows[0];
      }
    }
  }

  await AuditLog.createLog({
    id_user: req.userId || null,
    action: 'CREATE',
    entity_type: 'user',
    entity_id: createdUser.id_user,
    entity_name: createdUser.username,
    ip_address: req.ip || null,
    new_values: {
      id_user: createdUser.id_user,
      username: createdUser.username,
      email: createdUser.email,
      role,
      sppg_id: linkedSPPG?.id_sppg || null,
      sppg_nama: linkedSPPG?.nama || null,
    },
    note: linkedSPPG
      ? `Membuat user "${username}" (Role: ${role}) dan menautkan ke dapur "${linkedSPPG.nama}"`
      : `Membuat user baru "${username}" (Role: ${role})`,
  });

  res.status(201).json({
    success: true,
    user: {
      ...createdUser,
      role,
      id_sppg: linkedSPPG?.id_sppg || null,
      sppg_nama: linkedSPPG?.nama || null,
    },
    message: `User "${username}" (Role: ${role}) berhasil dibuat.`,
  });
});

// Menautkan atau memindahkan penugasan akun Kepala SPPG ke Unit Dapur SPPG
const assignSPPG = handle(async (req, res) => {
  const { targetUserId, sppgId } = req.body;
  if (!targetUserId) {
    return res.status(400).json({ error: 'targetUserId wajib disertakan.' });
  }

  const userRes = await pool.query(`
    SELECT u.id_user, u.username, r.nama as role
    FROM users u
    LEFT JOIN roles r ON u.id_role = r.id_role
    WHERE u.id_user = $1 AND u.datedeleted IS NULL
  `, [targetUserId]);

  if (userRes.rowCount === 0) {
    return res.status(404).json({ error: 'User tidak ditemukan.' });
  }

  const user = userRes.rows[0];

  // Lepaskan penugasan lama user ini jika ada
  await pool.query('UPDATE sppg SET id_user = NULL WHERE id_user = $1', [targetUserId]);

  let targetSPPGNama = null;
  const targetSPPGId = sppgId ? parseInt(sppgId, 10) : null;

  if (targetSPPGId) {
    // Pastikan 1 SPPG hanya memiliki 1 kepala di waktu yang sama
    await pool.query('UPDATE sppg SET id_user = NULL WHERE id_sppg = $1', [targetSPPGId]);
    const sppgRes = await pool.query(
      'UPDATE sppg SET id_user = $1 WHERE id_sppg = $2 RETURNING id_sppg, nama',
      [targetUserId, targetSPPGId]
    );
    if (sppgRes.rowCount > 0) {
      targetSPPGNama = sppgRes.rows[0].nama;
    }
  }

  await AuditLog.createLog({
    id_user: req.userId || null,
    action: 'UPDATE',
    entity_type: 'user',
    entity_id: user.id_user,
    entity_name: user.username,
    ip_address: req.ip || null,
    new_values: { sppg_id: targetSPPGId, sppg_nama: targetSPPGNama },
    note: targetSPPGId
      ? `Menautkan user Kepala SPPG "${user.username}" ke dapur "${targetSPPGNama}" (ID: ${targetSPPGId})`
      : `Mencabut penugasan dapur untuk user "${user.username}"`,
  });

  res.json({
    success: true,
    message: targetSPPGId
      ? `User "${user.username}" berhasil ditautkan ke dapur "${targetSPPGNama}".`
      : `Penugasan dapur untuk user "${user.username}" berhasil dicabut.`,
    id_sppg: targetSPPGId,
    sppg_nama: targetSPPGNama,
  });
});


// Menghapus pengguna secara aman (soft delete) oleh Super Admin
const deleteUser = handle(async (req, res) => {
  const { id } = req.params;
  const targetUserId = parseInt(id, 10);
  if (isNaN(targetUserId)) {
    return res.status(400).json({ error: 'ID user tidak valid.' });
  }

  // Mencegah Super Admin menghapus akunnya sendiri
  if (targetUserId === req.userId) {
    return res.status(400).json({ error: 'Anda tidak dapat menghapus akun Anda sendiri.' });
  }

  // 1. Cabut seluruh API Key aktif milik user ini
  await pool.query(
    "UPDATE api_keys SET status = 'revoked', revoked_at = NOW() WHERE user_id = $1 AND status = 'active'",
    [targetUserId]
  );

  // 2. Soft-delete user: set datedeleted = NOW(), isactive = FALSE
  const result = await pool.query(
    `UPDATE users 
     SET datedeleted = NOW(), isactive = FALSE, statuschangedat = NOW() 
     WHERE id_user = $1 AND datedeleted IS NULL 
     RETURNING id_user, username, email`,
    [targetUserId]
  );

  if (result.rowCount === 0) {
    return res.status(404).json({ error: 'User tidak ditemukan atau sudah dihapus.' });
  }

  const deletedUser = result.rows[0];

  // 3. Catat di audit log
  await AuditLog.createLog({
    id_user: req.userId || null,
    action: 'DELETE',
    entity_type: 'user',
    entity_id: deletedUser.id_user,
    entity_name: deletedUser.username,
    ip_address: req.ip || null,
    note: `Menghapus user (soft delete): "${deletedUser.username}"`,
  });

  res.json({
    success: true,
    message: `User "${deletedUser.username}" berhasil dihapus.`,
    user: deletedUser,
  });
});

module.exports = { getAllUsers, resetPassword, toggleActive, createUser, deleteUser, assignSPPG };
