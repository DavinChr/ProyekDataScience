import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

const ROLE_COLORS = {
  'Super Admin': '#A855F7',
  'Admin': '#60A5FA',
  'Editor': '#34D399',
  'Kepala SPPG': '#F59E0B',
  'Guest': '#9CA3AF',
};

export default function UserManagementPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusMsg, setStatusMsg] = useState(null); // { type: 'success'|'error', text: string }

  // Modal states
  const [resetModalUser, setResetModalUser] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetting, setResetting] = useState(false);

  const [createModal, setCreateModal] = useState(false);
  const [newUser, setNewUser] = useState({ username: '', email: '', password: '', role: 'Admin' });
  const [creating, setCreating] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/users`, { credentials: 'include' });
      if (!res.ok) throw new Error('Gagal mengambil daftar pengguna.');
      const data = await res.json();
      setUsers(data);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Filtered users
  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      const q = search.toLowerCase();
      const matchSearch = !q || u.username.toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q);
      const matchRole = !roleFilter || u.role === roleFilter;
      return matchSearch && matchRole;
    });
  }, [users, search, roleFilter]);

  // Handle Reset Password
  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetModalUser || newPassword.length < 6) return;
    setResetting(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`${API_BASE}/users/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ targetUserId: resetModalUser.id_user, newPassword }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Gagal reset password.');
      
      setStatusMsg({ type: 'success', text: data.message });
      setResetModalUser(null);
      setNewPassword('');
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setResetting(false);
    }
  };

  // Handle Toggle Status (Active / Inactive)
  const handleToggleStatus = async (targetUser) => {
    setStatusMsg(null);
    try {
      const newStatus = !targetUser.isactive;
      const res = await fetch(`${API_BASE}/users/toggle-active`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ targetUserId: targetUser.id_user, isactive: newStatus }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Gagal mengubah status.');

      setStatusMsg({ type: 'success', text: data.message });
      setUsers(prev => prev.map(u => u.id_user === targetUser.id_user ? { ...u, isactive: newStatus } : u));
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    }
  };

  // Handle Create User
  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (!newUser.username || !newUser.password) return;
    setCreating(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`${API_BASE}/users/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(newUser),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Gagal membuat user baru.');

      setStatusMsg({ type: 'success', text: data.message });
      setCreateModal(false);
      setNewUser({ username: '', email: '', password: '', role: 'Admin' });
      fetchUsers();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="glass-card rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            👑 Dashboard Manajemen User &amp; Password (Super Admin)
          </h2>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            Kelola seluruh akun pengguna, lakukan reset password, serta atur hak akses aplikasi secara langsung.
          </p>
        </div>
        <button
          onClick={() => setCreateModal(true)}
          className="px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2 flex-shrink-0 transition-opacity hover:opacity-90"
          style={{ background: 'var(--accent-blue)' }}>
          ➕ Tambah User Baru
        </button>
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

      {/* Filter and Search Bar */}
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

        {/* User Table */}
        {loading ? (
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
                        <span className="ml-1.5 text-[9px] px-1.5 py-0.5 rounded-full bg-blue-500/20 text-blue-400 font-bold">Anda</span>
                      )}
                    </td>
                    <td className="py-3 px-3" style={{ color: 'var(--text-muted)' }}>{u.email || '—'}</td>
                    <td className="py-3 px-3">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black"
                        style={{ background: `${color}22`, color, border: `1px solid ${color}44` }}>
                        {u.role || 'Admin'}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${u.isactive ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' : 'bg-red-500/15 text-red-400 border border-red-500/30'}`}>
                        {u.isactive ? '✓ Aktif' : '✕ Non-aktif'}
                      </span>
                    </td>
                    <td className="py-3 px-3" style={{ color: 'var(--text-muted)' }}>
                      {u.is_first_login ? <span className="text-amber-400 font-bold">Wajib Ganti PW</span> : '—'}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => { setResetModalUser(u); setNewPassword(''); }}
                          className="px-2.5 py-1 rounded-lg text-[10px] font-bold text-white transition-opacity hover:opacity-80 flex items-center gap-1"
                          style={{ background: 'var(--accent-blue)' }}
                          title="Reset password akun ini">
                          🔑 Reset PW
                        </button>
                        <button
                          onClick={() => handleToggleStatus(u)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all ${u.isactive ? 'border-red-500/30 text-red-400 hover:bg-red-500/10' : 'border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10'}`}
                          title={u.isactive ? 'Non-aktifkan akun ini' : 'Aktifkan akun ini'}>
                          {u.isactive ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                    Tidak ada pengguna yang cocok dengan pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Modal Reset Password ─────────────────────────────────────────────── */}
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
              🔑 Reset Password untuk <span style={{ color: 'var(--accent-blue)' }}>{resetModalUser.username}</span>
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Masukkan password baru yang akan diberikan kepada pengguna ini. Password lama akan langsung tertimpa.
            </p>

            <form onSubmit={handleResetPassword} className="space-y-4 pt-2">
              <div>
                <label className="block text-[10px] uppercase tracking-widest mb-1.5 font-black" style={{ color: 'var(--text-muted)' }}>
                  Password Baru
                </label>
                <input
                  type="password"
                  placeholder="Minimal 6 karakter"
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl text-sm focus:outline-none"
                  style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResetModalUser(null)}
                  className="w-1/2 py-2.5 rounded-xl text-xs font-bold border"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={resetting || newPassword.length < 6}
                  className="w-1/2 py-2.5 rounded-xl text-xs font-bold text-white transition-opacity hover:opacity-90"
                  style={{ background: 'var(--accent-blue)', opacity: resetting || newPassword.length < 6 ? 0.5 : 1 }}>
                  {resetting ? 'Menyimpan...' : 'Simpan Password Baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal Tambah User Baru ──────────────────────────────────────────── */}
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
