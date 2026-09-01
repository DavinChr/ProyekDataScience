// Halaman manajemen akun pengguna, jejak audit (audit trail), dan manajemen backup data snapshot untuk Super Admin

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../api/apiClient';

const ROLE_COLORS = {
  'Super Admin': '#A855F7',
  'Admin': '#60A5FA',
  'Editor': '#34D399',
  'Kepala SPPG': '#F59E0B',
  'Guest': '#9CA3AF',
};

export default function UserManagementPage() {
  const { user: currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState('users'); // 'users' | 'audit' | 'backup'

  // ── USER MANAGEMENT STATE ──────────────────────────────────────────────────
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusMsg, setStatusMsg] = useState(null); // { type: 'success'|'error', text: string }

  const [resetModalUser, setResetModalUser] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetting, setResetting] = useState(false);

  const [createModal, setCreateModal] = useState(false);
  const [newUser, setNewUser] = useState({ username: '', email: '', password: '', role: 'Admin' });
  const [creating, setCreating] = useState(false);

  // ── AUDIT LOG STATE ────────────────────────────────────────────────────────
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [auditActionFilter, setAuditActionFilter] = useState('');
  const [auditEntityFilter, setAuditEntityFilter] = useState('');
  const [selectedLogDetail, setSelectedLogDetail] = useState(null);

  // ── BACKUP & RESTORE STATE ─────────────────────────────────────────────────
  const [snapshots, setSnapshots] = useState([]);
  const [loadingSnapshots, setLoadingSnapshots] = useState(false);
  const [creatingBackup, setCreatingBackup] = useState(false);
  
  // Restore Modal State
  const [restoreModalSnapshot, setRestoreModalSnapshot] = useState(null);
  const [confirmInput, setConfirmInput] = useState('');
  const [restoring, setRestoring] = useState(false);

  // ── FETCH DATA ─────────────────────────────────────────────────────────────
  const fetchUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const data = await apiFetch('/users');
      setUsers(data);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Gagal mengambil daftar pengguna.' });
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  const fetchAuditLogs = useCallback(async () => {
    setLoadingAudit(true);
    try {
      let query = '/audit/logs?limit=150';
      if (auditActionFilter) query += `&action=${auditActionFilter}`;
      if (auditEntityFilter) query += `&entity_type=${auditEntityFilter}`;
      const res = await apiFetch(query);
      setAuditLogs(res.logs || []);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Gagal mengambil audit log.' });
    } finally {
      setLoadingAudit(false);
    }
  }, [auditActionFilter, auditEntityFilter]);

  const fetchSnapshots = useCallback(async () => {
    setLoadingSnapshots(true);
    try {
      const res = await apiFetch('/backup/list');
      setSnapshots(res.snapshots || []);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Gagal mengambil daftar snapshot backup.' });
    } finally {
      setLoadingSnapshots(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'users') fetchUsers();
    else if (activeTab === 'audit') fetchAuditLogs();
    else if (activeTab === 'backup') fetchSnapshots();
  }, [activeTab, fetchUsers, fetchAuditLogs, fetchSnapshots]);

  // ── HANDLERS ───────────────────────────────────────────────────────────────
  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetModalUser || newPassword.length < 6) return;
    setResetting(true);
    setStatusMsg(null);
    try {
      const data = await apiFetch('/users/reset-password', {
        method: 'POST',
        body: JSON.stringify({ targetUserId: resetModalUser.id_user, newPassword }),
      });
      setStatusMsg({ type: 'success', text: data.message });
      setResetModalUser(null);
      setNewPassword('');
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Gagal reset password.' });
    } finally {
      setResetting(false);
    }
  };

  const handleToggleStatus = async (targetUser) => {
    setStatusMsg(null);
    try {
      const newStatus = !targetUser.isactive;
      const data = await apiFetch('/users/toggle-active', {
        method: 'POST',
        body: JSON.stringify({ targetUserId: targetUser.id_user, isactive: newStatus }),
      });
      setStatusMsg({ type: 'success', text: data.message });
      setUsers(prev => prev.map(u => u.id_user === targetUser.id_user ? { ...u, isactive: newStatus } : u));
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Gagal mengubah status.' });
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (!newUser.username || !newUser.password) return;
    setCreating(true);
    setStatusMsg(null);
    try {
      const data = await apiFetch('/users/create', {
        method: 'POST',
        body: JSON.stringify(newUser),
      });
      setStatusMsg({ type: 'success', text: data.message });
      setCreateModal(false);
      setNewUser({ username: '', email: '', password: '', role: 'Admin' });
      fetchUsers();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Gagal membuat user baru.' });
    } finally {
      setCreating(false);
    }
  };

  const handleCreateBackup = async () => {
    setCreatingBackup(true);
    setStatusMsg(null);
    try {
      const res = await apiFetch('/backup/create', { method: 'POST' });
      setStatusMsg({ type: 'success', text: res.message || 'Snapshot backup berhasil dibuat!' });
      fetchSnapshots();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Gagal membuat snapshot backup.' });
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleExecuteRestore = async (e) => {
    e.preventDefault();
    if (!restoreModalSnapshot || confirmInput !== 'KONFIRMASI RESTORE') return;
    setRestoring(true);
    setStatusMsg(null);
    try {
      const res = await apiFetch('/backup/restore', {
        method: 'POST',
        body: JSON.stringify({
          snapshotId: restoreModalSnapshot.snapshotId,
          confirmation: confirmInput,
        }),
      });
      setStatusMsg({ type: 'success', text: res.message || 'Database berhasil di-restore!' });
      setRestoreModalSnapshot(null);
      setConfirmInput('');
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Gagal melakukan restore database.' });
    } finally {
      setRestoring(false);
    }
  };

  // Filtered users
  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      const q = search.toLowerCase();
      const matchSearch = !q || u.username.toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q);
      const matchRole = !roleFilter || u.role === roleFilter;
      return matchSearch && matchRole;
    });
  }, [users, search, roleFilter]);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="glass-card rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            👑 Dashboard Kontrol Sistem &amp; Admin
          </h2>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            Manajemen pengguna, audit log transparansi aktivitas, dan pemulihan snapshot database (PITR).
          </p>
        </div>
        
        {activeTab === 'users' && (
          <button
            onClick={() => setCreateModal(true)}
            className="px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2 flex-shrink-0 transition-opacity hover:opacity-90"
            style={{ background: 'var(--accent-blue)' }}>
            ➕ Tambah User Baru
          </button>
        )}

        {activeTab === 'backup' && (
          <button
            onClick={handleCreateBackup}
            disabled={creatingBackup}
            className="px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2 flex-shrink-0 transition-opacity hover:opacity-90"
            style={{ background: '#A855F7', opacity: creatingBackup ? 0.6 : 1 }}>
            {creatingBackup ? 'Membuat Backup...' : '💾 Buat Snapshot Baru'}
          </button>
        )}
      </div>

      {/* Status message */}
      {statusMsg && (
        <div className="flex items-center justify-between px-4 py-3 rounded-xl text-xs"
          style={{
            background: statusMsg.type === 'success' ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
            border: `1px solid ${statusMsg.type === 'success' ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}`,
            color: statusMsg.type === 'success' ? '#16a34a' : '#ef4444',
          }}>
          <span>{statusMsg.type === 'success' ? '✓' : '✕'} {statusMsg.text}</span>
          <button onClick={() => setStatusMsg(null)} className="font-bold opacity-60 hover:opacity-100 ml-4">✕</button>
        </div>
      )}

      {/* Sub-Nav Tabs */}
      <div className="flex items-center gap-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
        {[
          { id: 'users', label: '👤 Manajemen User', count: users.length },
          { id: 'audit', label: '📜 Riwayat Aktivitas (Audit Log)', count: auditLogs.length },
          { id: 'backup', label: '💾 Backup & Restore (PITR)', count: snapshots.length, superOnly: true },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className="px-5 py-3 text-xs font-bold transition-all relative"
            style={{
              color: activeTab === tab.id ? 'var(--accent-blue)' : 'var(--text-muted)',
              borderBottom: activeTab === tab.id ? '2px solid var(--accent-blue)' : '2px solid transparent',
            }}>
            {tab.label}
            {tab.superOnly && <span className="ml-1 text-[9px] px-1.5 py-0.5 rounded font-black text-purple-400 bg-purple-500/10">SUPER</span>}
          </button>
        ))}
      </div>

      {/* ── TAB 1: USERS ────────────────────────────────────────────────────── */}
      {activeTab === 'users' && (
        <div className="glass-card rounded-2xl p-6 overflow-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3 flex-1">
              <input
                type="text"
                placeholder="🔍 Cari Username atau Email..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs w-full md:w-72"
                style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
              />
              <select
                value={roleFilter}
                onChange={e => setRoleFilter(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs"
                style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
                <option value="">Semua Role ({users.length})</option>
                <option value="Super Admin">Super Admin</option>
                <option value="Admin">Admin</option>
                <option value="Editor">Editor</option>
                <option value="Kepala SPPG">Kepala SPPG</option>
                <option value="Guest">Guest</option>
              </select>
            </div>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Menampilkan {filteredUsers.length} akun
            </p>
          </div>

          {loadingUsers ? (
            <div className="py-12 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              Memuat daftar pengguna...
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  {['ID', 'Username', 'Email', 'Role', 'Status', 'First Login', 'Aksi'].map(h => (
                    <th key={h} className="py-2.5 px-3 text-left text-[10px] uppercase tracking-wider font-black" style={{ color: 'var(--accent-blue)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map(u => {
                  const color = ROLE_COLORS[u.role] || '#60A5FA';
                  return (
                    <tr key={u.id_user} className="border-b hover:bg-white/5 transition-colors" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td className="py-3 px-3 font-mono font-bold" style={{ color: 'var(--text-muted)' }}>#{u.id_user}</td>
                      <td className="py-3 px-3 font-medium" style={{ color: 'var(--text-primary)' }}>
                        {u.username}
                        {u.id_user === currentUser?.id && (
                          <span className="ml-2 text-[9px] px-1.5 py-0.5 rounded font-black text-emerald-400 bg-emerald-500/10">ANDA</span>
                        )}
                      </td>
                      <td className="py-3 px-3" style={{ color: 'var(--text-muted)' }}>{u.email || '—'}</td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider"
                          style={{ background: `${color}15`, color, border: `1px solid ${color}40` }}>
                          {u.role}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <button
                          onClick={() => handleToggleStatus(u)}
                          disabled={u.id_user === currentUser?.id}
                          className="px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all"
                          style={{
                            background: u.isactive ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
                            color: u.isactive ? '#22c55e' : '#ef4444',
                            border: `1px solid ${u.isactive ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}`,
                            opacity: u.id_user === currentUser?.id ? 0.5 : 1,
                          }}>
                          {u.isactive ? '● Aktif' : '○ Suspend'}
                        </button>
                      </td>
                      <td className="py-3 px-3">
                        {u.is_first_login ? (
                          <span className="text-[10px] text-amber-400 font-bold">⚠️ Perlu Ganti PW</span>
                        ) : (
                          <span className="text-[10px] text-emerald-400 font-medium">✓ Normal</span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <button
                          onClick={() => setResetModalUser(u)}
                          className="px-2.5 py-1 rounded-lg text-[10px] font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500 hover:text-white transition-all flex items-center gap-1">
                          🔑 Reset PW
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── TAB 2: AUDIT LOGS ────────────────────────────────────────────────── */}
      {activeTab === 'audit' && (
        <div className="glass-card rounded-2xl p-6 overflow-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
              <select
                value={auditActionFilter}
                onChange={e => setAuditActionFilter(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs"
                style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
                <option value="">Semua Aksi (CREATE/UPDATE/DELETE/BULK/RESTORE)</option>
                <option value="CREATE">CREATE (Tambah Data)</option>
                <option value="UPDATE">UPDATE (Ubah Data)</option>
                <option value="DELETE">DELETE (Hapus Data)</option>
                <option value="BULK_DELETE">BULK_DELETE (Hapus Massal)</option>
                <option value="RESTORE">RESTORE (Pemulihan Snapshot)</option>
              </select>

              <select
                value={auditEntityFilter}
                onChange={e => setAuditEntityFilter(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs"
                style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
                <option value="">Semua Entitas Data</option>
                <option value="sppg">SPPG</option>
                <option value="sasaran">Sasaran (Sekolah)</option>
                <option value="koperasi">Koperasi</option>
                <option value="pasar">Pasar</option>
                <option value="buruan_sae">Buruan SAE</option>
                <option value="backup">Backup &amp; Restore</option>
              </select>
            </div>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Menampilkan {auditLogs.length} riwayat mutasi
            </p>
          </div>

          {loadingAudit ? (
            <div className="py-12 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              Memuat riwayat aktivitas...
            </div>
          ) : auditLogs.length === 0 ? (
            <div className="py-12 text-center text-xs opacity-60">
              Belum ada riwayat aktivitas yang tercatat.
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  {['Waktu', 'Pengguna', 'Aksi', 'Entitas', 'Nama Data', 'IP Address', 'Detail'].map(h => (
                    <th key={h} className="py-2.5 px-3 text-left text-[10px] uppercase tracking-wider font-black" style={{ color: 'var(--accent-blue)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {auditLogs.map(log => {
                  const actionColor =
                    log.action === 'CREATE' ? '#34D399' :
                    log.action === 'UPDATE' ? '#60A5FA' :
                    log.action === 'DELETE' ? '#EF4444' :
                    log.action === 'BULK_DELETE' ? '#F59E0B' : '#A855F7';
                  return (
                    <tr key={log.id_audit} className="border-b hover:bg-white/5 transition-colors" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td className="py-3 px-3 text-[11px] whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                        {new Date(log.created_at).toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-3 font-bold" style={{ color: 'var(--text-primary)' }}>
                        {log.current_username || log.username || 'System'}
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider"
                          style={{ background: `${actionColor}15`, color: actionColor, border: `1px solid ${actionColor}40` }}>
                          {log.action}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {log.entity_type}
                      </td>
                      <td className="py-3 px-3 font-medium max-w-[200px] truncate" style={{ color: 'var(--text-primary)' }}>
                        {log.entity_name || log.note || '—'}
                      </td>
                      <td className="py-3 px-3 font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        {log.ip_address || '—'}
                      </td>
                      <td className="py-3 px-3">
                        {(log.old_values || log.new_values) && (
                          <button
                            onClick={() => setSelectedLogDetail(log)}
                            className="px-2 py-0.5 rounded text-[10px] font-bold text-blue-400 bg-blue-500/10 border border-blue-500/30 hover:bg-blue-500 hover:text-white transition-all">
                            Lihat Perubahan
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── TAB 3: BACKUP & RESTORE (PITR) ─────────────────────────────────── */}
      {activeTab === 'backup' && (
        <div className="glass-card rounded-2xl p-6 overflow-auto">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-purple-400">Snapshot Backup Database (Point-in-Time Restore)</h3>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Daftar snapshot backup JSON yang tersimpan di server. Super Admin dapat melakukan pemulihan (*restore*) kapan saja.
              </p>
            </div>
          </div>

          {loadingSnapshots ? (
            <div className="py-12 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              Memuat daftar snapshot...
            </div>
          ) : snapshots.length === 0 ? (
            <div className="py-12 text-center text-xs opacity-60">
              Belum ada snapshot backup tersimpan. Klik &quot;Buat Snapshot Baru&quot; di atas untuk mencadangkan data.
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  {['Nama File Snapshot', 'Tanggal Pembuatan', 'Ukuran File', 'Aksi Pemulihan'].map(h => (
                    <th key={h} className="py-2.5 px-3 text-left text-[10px] uppercase tracking-wider font-black text-purple-400">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {snapshots.map(s => (
                  <tr key={s.snapshotId} className="border-b hover:bg-white/5 transition-colors" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="py-3 px-3 font-mono font-bold text-purple-300">
                      💾 {s.filename}
                    </td>
                    <td className="py-3 px-3 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {new Date(s.createdAt).toLocaleString('id-ID')}
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {s.sizeKb} KB
                    </td>
                    <td className="py-3 px-3">
                      <button
                        onClick={() => {
                          setRestoreModalSnapshot(s);
                          setConfirmInput('');
                        }}
                        className="px-3 py-1.5 rounded-lg text-[10px] font-bold text-red-400 bg-red-500/10 border border-red-500/30 hover:bg-red-500 hover:text-white transition-all flex items-center gap-1">
                        🚨 Restore Database Ke Titik Ini
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── MODAL AUDIT LOG DETAIL ─────────────────────────────────────────── */}
      {selectedLogDetail && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}>
          <div className="glass-card rounded-2xl p-6 max-w-2xl w-full relative space-y-4 border shadow-2xl overflow-hidden" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
            <button
              onClick={() => setSelectedLogDetail(null)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-200 text-lg font-bold w-8 h-8 rounded-full flex items-center justify-center"
              style={{ background: 'var(--bg-elevated)' }}>
              ✕
            </button>
            <h3 className="text-sm font-bold flex items-center gap-2 text-blue-400">
              📜 Detail Perubahan Audit Log (#{selectedLogDetail.id_audit})
            </h3>
            <div className="grid grid-cols-2 gap-4 text-xs max-h-[400px] overflow-y-auto pt-2">
              <div>
                <p className="font-bold text-red-400 mb-1">Nilai Sebelum (Old Values):</p>
                <pre className="p-3 rounded-xl text-[10px] font-mono overflow-auto max-h-60" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
                  {selectedLogDetail.old_values ? JSON.stringify(selectedLogDetail.old_values, null, 2) : '(Kosong / CREATE)'}
                </pre>
              </div>
              <div>
                <p className="font-bold text-emerald-400 mb-1">Nilai Sesudah (New Values):</p>
                <pre className="p-3 rounded-xl text-[10px] font-mono overflow-auto max-h-60" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
                  {selectedLogDetail.new_values ? JSON.stringify(selectedLogDetail.new_values, null, 2) : '(Kosong / DELETE)'}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL RESTORE VERIFIKASI (CAPTCHA WARNING) ────────────────────── */}
      {restoreModalSnapshot && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(6px)' }}>
          <div className="glass-card rounded-2xl p-6 max-w-md w-full relative space-y-4 border border-red-500/50 shadow-2xl" style={{ background: 'var(--bg-surface)' }}>
            <button
              onClick={() => setRestoreModalSnapshot(null)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-200 text-lg font-bold w-8 h-8 rounded-full flex items-center justify-center"
              style={{ background: 'var(--bg-elevated)' }}>
              ✕
            </button>

            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-red-500/20 text-red-500 flex items-center justify-center mx-auto text-2xl">
                🚨
              </div>
              <h3 className="text-sm font-bold text-red-500">
                Peringatan Restore Database Kritis!
              </h3>
              <p className="text-xs text-gray-300 leading-relaxed">
                Anda akan mengembalikan seluruh data ke snapshot <strong className="text-purple-400">{restoreModalSnapshot.filename}</strong>. Seluruh data aktif saat ini akan ditimpa!
              </p>
            </div>

            <form onSubmit={handleExecuteRestore} className="space-y-4 pt-2">
              <div>
                <label className="block text-[10px] uppercase tracking-widest mb-1.5 font-black text-red-400">
                  Ketik tepat kalimat berikut untuk konfirmasi:
                </label>
                <div className="p-2 rounded-lg bg-black/40 text-center font-mono font-bold text-amber-400 text-xs select-all mb-2 border border-amber-500/30">
                  KONFIRMASI RESTORE
                </div>
                <input
                  type="text"
                  required
                  placeholder="Ketik KONFIRMASI RESTORE..."
                  value={confirmInput}
                  onChange={e => setConfirmInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs font-mono focus:outline-none text-center"
                  style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button" onClick={() => setRestoreModalSnapshot(null)}
                  className="w-1/2 py-2.5 rounded-xl text-xs font-bold border"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={confirmInput !== 'KONFIRMASI RESTORE' || restoring}
                  className="w-1/2 py-2.5 rounded-xl text-xs font-bold text-white transition-all shadow-lg"
                  style={{
                    background: confirmInput === 'KONFIRMASI RESTORE' ? '#EF4444' : 'var(--bg-elevated)',
                    opacity: confirmInput === 'KONFIRMASI RESTORE' && !restoring ? 1 : 0.4,
                    cursor: confirmInput === 'KONFIRMASI RESTORE' ? 'pointer' : 'not-allowed',
                  }}>
                  {restoring ? 'Proses Restore...' : '🚨 Eksekusi Restore'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL RESET PASSWORD USER ───────────────────────────────────────── */}
      {resetModalUser && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          <div className="glass-card rounded-2xl p-6 max-w-md w-full relative space-y-4 border shadow-2xl" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
            <button
              onClick={() => setResetModalUser(null)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-200 text-lg font-bold w-8 h-8 rounded-full flex items-center justify-center"
              style={{ background: 'var(--bg-elevated)' }}>
              ✕
            </button>

            <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              🔑 Reset Password — <span className="text-amber-400">{resetModalUser.username}</span>
            </h3>

            <form onSubmit={handleResetPassword} className="space-y-4 pt-2">
              <div>
                <label className="block text-[10px] uppercase tracking-widest mb-1 font-black" style={{ color: 'var(--text-muted)' }}>Password Baru</label>
                <input
                  type="password" required placeholder="Minimal 6 karakter"
                  value={newPassword} onChange={e => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs focus:outline-none"
                  style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button" onClick={() => setResetModalUser(null)}
                  className="w-1/2 py-2.5 rounded-xl text-xs font-bold border"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                  Batal
                </button>
                <button
                  type="submit" disabled={resetting || newPassword.length < 6}
                  className="w-1/2 py-2.5 rounded-xl text-xs font-bold text-white transition-opacity hover:opacity-90"
                  style={{ background: 'var(--accent-blue)', opacity: resetting || newPassword.length < 6 ? 0.5 : 1 }}>
                  {resetting ? 'Menyimpan...' : 'Reset Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL TAMBAH USER BARU ──────────────────────────────────────────── */}
      {createModal && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          <div className="glass-card rounded-2xl p-6 max-w-md w-full relative space-y-4 border shadow-2xl" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
            <button
              onClick={() => setCreateModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-200 text-lg font-bold w-8 h-8 rounded-full flex items-center justify-center"
              style={{ background: 'var(--bg-elevated)' }}>
              ✕
            </button>

            <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              ➕ Buat Akun Pengguna Baru
            </h3>

            <form onSubmit={handleCreateUser} className="space-y-3 pt-2">
              <div>
                <label className="block text-[10px] uppercase tracking-widest mb-1 font-black" style={{ color: 'var(--text-muted)' }}>Username</label>
                <input
                  type="text" required placeholder="Contoh: admin_pasanggrahan"
                  value={newUser.username} onChange={e => setNewUser({ ...newUser, username: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs focus:outline-none"
                  style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-widest mb-1 font-black" style={{ color: 'var(--text-muted)' }}>Email (Opsional)</label>
                <input
                  type="email" placeholder="Contoh: user@mbg.local"
                  value={newUser.email} onChange={e => setNewUser({ ...newUser, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs focus:outline-none"
                  style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-widest mb-1 font-black" style={{ color: 'var(--text-muted)' }}>Role Hak Akses</label>
                <select
                  value={newUser.role} onChange={e => setNewUser({ ...newUser, role: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs focus:outline-none"
                  style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
                  <option value="Admin">Admin</option>
                  <option value="Super Admin">Super Admin</option>
                  <option value="Editor">Editor</option>
                  <option value="Kepala SPPG">Kepala SPPG</option>
                  <option value="Guest">Guest</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-widest mb-1 font-black" style={{ color: 'var(--text-muted)' }}>Password Awal</label>
                <input
                  type="password" required placeholder="Minimal 6 karakter"
                  value={newUser.password} onChange={e => setNewUser({ ...newUser, password: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs focus:outline-none"
                  style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
                />
              </div>

              <div className="flex gap-2 pt-3">
                <button
                  type="button" onClick={() => setCreateModal(false)}
                  className="w-1/2 py-2.5 rounded-xl text-xs font-bold border"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                  Batal
                </button>
                <button
                  type="submit" disabled={creating}
                  className="w-1/2 py-2.5 rounded-xl text-xs font-bold text-white transition-opacity hover:opacity-90"
                  style={{ background: 'var(--accent-blue)', opacity: creating ? 0.5 : 1 }}>
                  {creating ? 'Membuat...' : 'Buat Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
