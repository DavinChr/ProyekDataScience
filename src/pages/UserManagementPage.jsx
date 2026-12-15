// Halaman manajemen akun pengguna, jejak audit (audit trail), dan manajemen backup data snapshot untuk Super Admin

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../context/AuthContext';
import { useDataWarehouse } from '../context/DataWarehouse';
import { apiFetch } from '../api/apiClient';
import { IconChef, IconDatabase, IconAlert } from '../components/common/Icons';

const ROLE_COLORS = {
  'Super Admin': '#A855F7',
  'Admin': '#60A5FA',
  'Kepala SPPG': '#F59E0B',
};

const ROLE_BADGE_CLASSES = {
  'Super Admin': 'bg-purple-500/10 text-purple-800 dark:text-purple-300 border-purple-500/25',
  'Admin': 'bg-blue-500/10 text-blue-800 dark:text-blue-300 border-blue-500/25',
  'Kepala SPPG': 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/25',
};

// SVG Icons standar & profesional (menggantikan emotikon agar konsisten dan maintainable)
const EyeIcon = ({ show, className = 'w-4 h-4' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    {show ? (
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
    ) : (
      <>
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
      </>
    )}
  </svg>
);

const RefreshIcon = ({ className = 'w-3.5 h-3.5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
  </svg>
);

const CopyIcon = ({ className = 'w-3.5 h-3.5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2" />
  </svg>
);

const CheckIcon = ({ className = 'w-3.5 h-3.5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
  </svg>
);

const KeyIcon = ({ className = 'w-4 h-4' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
  </svg>
);

const UserPlusIcon = ({ className = 'w-4 h-4' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
  </svg>
);

const InfoIcon = ({ className = 'w-4 h-4' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

const CloseIcon = ({ className = 'w-4 h-4' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
  </svg>
);

const CheckCircleIcon = ({ className = 'w-5 h-5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

const ShieldIcon = ({ className = 'w-4 h-4' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
  </svg>
);

const DatabaseIcon = ({ className = 'w-4 h-4' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
  </svg>
);

const TrashIcon = ({ className = 'w-4 h-4' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
  </svg>
);

const AlertCircleIcon = ({ className = 'w-3.5 h-3.5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
  </svg>
);

// Generator password acak yang kuat, mudah dibaca, dan bebas karakter ambigu
function generateStrongPassword(length = 10) {
  const lowercase = 'abcdefghjkmnpqrstuvwxyz';
  const uppercase = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const numbers = '23456789';
  const symbols = '!@#$%&*';
  const allChars = lowercase + uppercase + numbers + symbols;

  // Pastikan mengandung minimal 2 uppercase, 2 lowercase, 2 angka, 1 simbol
  const result = [
    uppercase[Math.floor(Math.random() * uppercase.length)],
    uppercase[Math.floor(Math.random() * uppercase.length)],
    lowercase[Math.floor(Math.random() * lowercase.length)],
    lowercase[Math.floor(Math.random() * lowercase.length)],
    numbers[Math.floor(Math.random() * numbers.length)],
    numbers[Math.floor(Math.random() * numbers.length)],
    symbols[Math.floor(Math.random() * symbols.length)],
  ];

  while (result.length < length) {
    result.push(allChars[Math.floor(Math.random() * allChars.length)]);
  }

  // Fisher-Yates shuffle
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result.join('');
}

export default function UserManagementPage() {
  const { user: currentUser } = useAuth();
  const { sppgData = [] } = useDataWarehouse();
  const [activeTab, setActiveTab] = useState('users'); // 'users' | 'audit' | 'backup'

  // USER MANAGEMENT STATE
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusMsg, setStatusMsg] = useState(null); // { type: 'success'|'error', text: string }

  const [resetModalUser, setResetModalUser] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetting, setResetting] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(true);

  const [createModal, setCreateModal] = useState(false);
  const [newUser, setNewUser] = useState({ username: '', email: '', password: '', role: 'Admin', sppg_id: '' });
  const [creating, setCreating] = useState(false);
  const [showNewUserPassword, setShowNewUserPassword] = useState(true);
  const [deleteModalUser, setDeleteModalUser] = useState(null);
  const [deletingUser, setDeletingUser] = useState(false);

  // PENUGASAN DAPUR SPPG
  const [assignModalUser, setAssignModalUser] = useState(null);
  const [selectedAssignSPPG, setSelectedAssignSPPG] = useState('');
  const [assigningSPPG, setAssigningSPPG] = useState(false);

  // KREDENSIAL SUKSES (UNTUK DISALIN KE USER)
  const [createdAccountModal, setCreatedAccountModal] = useState(null); // { username, password, role, email, isReset }
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [copiedField, setCopiedField] = useState(null);
  const [showModalPassword, setShowModalPassword] = useState(true);

  // AUDIT LOG STATE
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [auditActionFilter, setAuditActionFilter] = useState('');
  const [auditEntityFilter, setAuditEntityFilter] = useState('');
  const [selectedLogDetail, setSelectedLogDetail] = useState(null);

  // BACKUP & RESTORE STATE
  const [snapshots, setSnapshots] = useState([]);
  const [loadingSnapshots, setLoadingSnapshots] = useState(false);
  const [creatingBackup, setCreatingBackup] = useState(false);

  // Restore Modal State
  const [restoreModalSnapshot, setRestoreModalSnapshot] = useState(null);
  const [confirmInput, setConfirmInput] = useState('');
  const [restoring, setRestoring] = useState(false);

  // FETCH DATA
  const fetchUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const data = await apiFetch('/users');
      setUsers(Array.isArray(data) ? data : (Array.isArray(data?.users) ? data.users : []));
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Gagal mengambil daftar pengguna.' });
      setUsers([]);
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
      setAuditLogs(Array.isArray(res?.logs) ? res.logs : (Array.isArray(res) ? res : []));
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Gagal mengambil audit log.' });
      setAuditLogs([]);
    } finally {
      setLoadingAudit(false);
    }
  }, [auditActionFilter, auditEntityFilter]);

  const fetchSnapshots = useCallback(async () => {
    setLoadingSnapshots(true);
    try {
      const res = await apiFetch('/backup/list');
      setSnapshots(Array.isArray(res?.snapshots) ? res.snapshots : (Array.isArray(res) ? res : []));
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Gagal mengambil daftar snapshot backup.' });
      setSnapshots([]);
    } finally {
      setLoadingSnapshots(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'users') fetchUsers();
    else if (activeTab === 'audit') fetchAuditLogs();
    else if (activeTab === 'backup') fetchSnapshots();
  }, [activeTab, fetchUsers, fetchAuditLogs, fetchSnapshots]);

  // MODAL OPENERS WITH AUTO-GENERATED PASSWORDS
  const openCreateModal = () => {
    const generated = generateStrongPassword(10);
    setNewUser({ username: '', email: '', password: generated, role: 'Admin', sppg_id: '' });
    setShowNewUserPassword(true);
    setCreateModal(true);
  };

  const openResetModal = (user) => {
    const generated = generateStrongPassword(10);
    setResetModalUser(user);
    setNewPassword(generated);
    setShowResetPassword(true);
  };

  const copyCredentialsToClipboard = (username, password, role, email) => {
    const loginUrl = `${window.location.origin}/dapur-admin`;
    const text = `Halo, berikut akses akun Anda untuk Sistem SPPG MBG:\n\n` +
      `• Username : ${username}\n` +
      `• Password : ${password}\n` +
      `• Role     : ${role}\n` +
      (email ? `• Email    : ${email}\n` : '') +
      `• Login Di : ${loginUrl}\n\n` +
      `Catatan: Password di atas adalah kata sandi sementara. Silakan simpan kredensial ini dan segera perbarui kata sandi Anda setelah berhasil login.`;

    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedCreds(true);
    setTimeout(() => setCopiedCreds(false), 3000);
  };

  const copySingleField = (text, fieldName) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // HANDLERS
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
      const targetUser = resetModalUser;
      const targetPw = newPassword;
      setResetModalUser(null);
      setNewPassword('');
      // Tampilkan popup kredensial agar superadmin bisa langsung copy password baru
      setCreatedAccountModal({
        username: targetUser.username,
        password: targetPw,
        role: targetUser.role,
        email: targetUser.email,
        isReset: true,
      });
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
      const payload = {
        ...newUser,
        sppg_id: newUser.role === 'Kepala SPPG' && newUser.sppg_id ? newUser.sppg_id : null,
      };
      const data = await apiFetch('/users/create', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setStatusMsg({ type: 'success', text: data.message });
      setCreateModal(false);
      // Buka modal salin kredensial
      setCreatedAccountModal({
        username: newUser.username,
        password: newUser.password,
        role: newUser.role,
        email: newUser.email,
        isReset: false,
      });
      setNewUser({ username: '', email: '', password: '', role: 'Admin', sppg_id: '' });
      fetchUsers();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Gagal membuat user baru.' });
    } finally {
      setCreating(false);
    }
  };

  const handleAssignSPPG = async (e) => {
    e.preventDefault();
    if (!assignModalUser) return;
    setAssigningSPPG(true);
    setStatusMsg(null);
    try {
      const res = await apiFetch('/users/assign-sppg', {
        method: 'POST',
        body: JSON.stringify({
          targetUserId: assignModalUser.id_user,
          sppgId: selectedAssignSPPG || null,
        }),
      });
      setStatusMsg({ type: 'success', text: res.message || 'Penugasan SPPG berhasil diperbarui.' });
      setAssignModalUser(null);
      fetchUsers();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Gagal mengubah penugasan dapur SPPG.' });
    } finally {
      setAssigningSPPG(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteModalUser) return;
    setDeletingUser(true);
    setStatusMsg(null);
    try {
      const res = await apiFetch(`/users/${deleteModalUser.id_user}`, {
        method: 'DELETE',
      });
      setStatusMsg({ type: 'success', text: res.message || `User "${deleteModalUser.username}" berhasil dihapus.` });
      setDeleteModalUser(null);
      fetchUsers();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Gagal menghapus user.' });
    } finally {
      setDeletingUser(false);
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
    const list = Array.isArray(users) ? users : [];
    return list.filter(u => {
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
            <ShieldIcon className="w-5 h-5 text-purple-400 flex-shrink-0" />
            Dashboard Kontrol Sistem &amp; Admin
          </h2>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            Manajemen pengguna, audit log transparansi aktivitas, dan pemulihan snapshot database (PITR).
          </p>
        </div>

        {activeTab === 'users' && (
          <button
            onClick={openCreateModal}
            className="px-4 py-2 rounded-lg text-xs font-medium text-white flex items-center gap-2 flex-shrink-0 transition-opacity hover:opacity-90 whitespace-nowrap"
            style={{ background: 'var(--accent-blue)' }}>
            <UserPlusIcon className="w-4 h-4" />
            <span>Tambah user baru</span>
          </button>
        )}

        {activeTab === 'backup' && (
          <button
            onClick={handleCreateBackup}
            disabled={creatingBackup}
            className="px-4 py-2 rounded-lg text-xs font-medium text-white flex items-center gap-2 flex-shrink-0 transition-opacity hover:opacity-90 whitespace-nowrap"
            style={{ background: '#7C3AED', opacity: creatingBackup ? 0.6 : 1 }}>
            <DatabaseIcon className="w-4 h-4" />
            <span>{creatingBackup ? 'Membuat backup...' : 'Buat snapshot baru'}</span>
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
          <span className="flex items-center gap-1.5">
            {statusMsg.type === 'success' ? <CheckIcon className="w-3.5 h-3.5" /> : <CloseIcon className="w-3.5 h-3.5" />}
            {statusMsg.text}
          </span>
          <button onClick={() => setStatusMsg(null)} className="font-bold opacity-60 hover:opacity-100 ml-4">
            <CloseIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Sub-Nav Tabs */}
      <div className="flex items-center gap-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
        {[
          { id: 'users', label: 'Manajemen User', count: users.length },
          { id: 'audit', label: 'Riwayat Aktivitas (Audit Log)', count: auditLogs.length },
          { id: 'backup', label: 'Backup & Restore (PITR)', count: snapshots.length, superOnly: true },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className="px-4 py-3 text-xs font-medium transition-colors relative whitespace-nowrap"
            style={{
              color: activeTab === tab.id ? 'var(--accent-blue)' : 'var(--text-muted)',
              borderBottom: activeTab === tab.id ? '2px solid var(--accent-blue)' : '2px solid transparent',
            }}>
            {tab.label}
            {tab.superOnly && <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded font-medium text-purple-700 dark:text-purple-300 bg-purple-500/10">Super</span>}
          </button>
        ))}
      </div>

      {/* TAB 1: USERS */}
      {activeTab === 'users' && (
        <div className="glass-card rounded-2xl p-6 overflow-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3 flex-1">
                {/* C4 FIX: hapus emoji di placeholder */}
                <input
                  type="text"
                  placeholder="Cari username atau email..."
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
                <option value="Kepala SPPG">Kepala SPPG</option>
              </select>
            </div>
            <p className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              Menampilkan {filteredUsers.length} akun
            </p>
          </div>

          {loadingUsers ? (
            <div className="py-12 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              Memuat daftar pengguna...
            </div>
          ) : (
            <div className="overflow-x-auto -mx-2 px-2">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    {['ID', 'Username', 'Email', 'Role', 'Dapur SPPG', 'Status', 'First Login', 'Aksi'].map(h => (
                      <th key={h} className="py-2.5 px-3 text-left text-[11px] font-medium whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map(u => {
                    const roleClass = ROLE_BADGE_CLASSES[u.role] || 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/25';
                    return (
                      <tr key={u.id_user} className="border-b hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04] transition-colors" style={{ borderColor: 'var(--border-subtle)' }}>
                        <td className="py-3 px-3 font-mono tabular-nums font-medium whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>#{u.id_user}</td>
                        <td className="py-3 px-3 font-medium whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
                          <span className="inline-block max-w-[180px] truncate align-middle" title={u.username}>
                            {u.username}
                          </span>
                          {u.id_user === currentUser?.id && (
                            <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-500/10">Anda</span>
                          )}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                          <span className="inline-block max-w-[220px] truncate align-middle" title={u.email || ''}>
                            {u.email || '—'}
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border whitespace-nowrap ${roleClass}`}>
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {u.role === 'Kepala SPPG' ? (
                            <div className="flex items-center gap-2 whitespace-nowrap">
                              {u.sppg_nama ? (
                                <span
                                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium text-amber-800 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 max-w-[240px]"
                                  title={u.sppg_nama}
                                >
                                  <IconChef className="w-3.5 h-3.5 flex-shrink-0" />
                                  <span className="truncate">{u.sppg_nama}</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium text-red-700 dark:text-red-300 bg-red-500/10 border border-red-500/25 whitespace-nowrap">
                                  Belum ditautkan
                                </span>
                              )}
                              <button
                                onClick={() => {
                                  setAssignModalUser(u);
                                  setSelectedAssignSPPG(u.id_sppg ? String(u.id_sppg) : '');
                                }}
                                className="px-2 py-0.5 rounded-md text-[11px] font-medium text-blue-700 dark:text-blue-300 bg-blue-500/10 hover:bg-blue-600 hover:text-white transition-colors whitespace-nowrap flex-shrink-0"
                                title="Tautkan atau ubah penugasan unit dapur"
                              >
                                {u.id_sppg ? 'Ubah' : 'Tautkan'}
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                              — Global
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <button
                            onClick={() => handleToggleStatus(u)}
                            disabled={u.id_user === currentUser?.id}
                            className="h-7 px-2.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap inline-flex items-center gap-1.5"
                            style={{
                              background: u.isactive ? 'rgba(21,128,61,0.1)' : 'rgba(220,38,38,0.1)',
                              color: u.isactive ? 'var(--color-status-success)' : 'var(--color-status-error)',
                              border: `1px solid ${u.isactive ? 'rgba(21,128,61,0.25)' : 'rgba(220,38,38,0.25)'}`,
                              opacity: u.id_user === currentUser?.id ? 0.5 : 1,
                            }}>
                            <span className="inline-block w-1.5 h-1.5 rounded-full flex-shrink-0"
                              style={{ background: u.isactive ? 'var(--color-status-success)' : 'var(--color-status-error)' }} />
                            {u.isactive ? 'Aktif' : 'Suspend'}
                          </button>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {u.is_first_login ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-400 font-medium whitespace-nowrap">
                              <AlertCircleIcon className="w-3.5 h-3.5 flex-shrink-0" />
                              <span>Perlu ganti PW</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400 font-medium whitespace-nowrap">
                              <CheckIcon className="w-3.5 h-3.5 flex-shrink-0" />
                              <span>Normal</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 whitespace-nowrap">
                            <button
                              onClick={() => openResetModal(u)}
                              className="h-7 px-2.5 rounded-md text-[11px] font-medium text-amber-800 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 hover:bg-amber-600 hover:text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap">
                              <KeyIcon className="w-3.5 h-3.5 flex-shrink-0" />
                              <span>Reset PW</span>
                            </button>
                            <button
                              onClick={() => setDeleteModalUser(u)}
                              disabled={u.id_user === currentUser?.id}
                              title={u.id_user === currentUser?.id ? 'Tidak dapat menghapus akun sendiri' : `Hapus user ${u.username}`}
                              className="h-7 px-2.5 rounded-md text-[11px] font-medium text-red-700 dark:text-red-300 bg-red-500/10 border border-red-500/25 hover:bg-red-600 hover:text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-red-500/10 disabled:hover:text-red-700 dark:disabled:hover:text-red-300">
                              <TrashIcon className="w-3.5 h-3.5 flex-shrink-0" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AUDIT LOGS */}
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
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  {['Waktu', 'Pengguna', 'Aksi', 'Entitas', 'Nama Data', 'IP Address', 'Detail'].map(h => (
                    <th key={h} className="py-2.5 px-3 text-left text-[11px] font-medium whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(Array.isArray(auditLogs) ? auditLogs : []).map(log => {
                  const actionColor =
                    log.action === 'CREATE' ? '#15803D' :
                      log.action === 'UPDATE' ? '#2563EB' :
                        log.action === 'DELETE' ? '#DC2626' :
                          log.action === 'BULK_DELETE' ? '#B45309' : '#7C3AED';
                  return (
                    <tr key={log.id_audit} className="border-b hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04] transition-colors" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td className="py-3 px-3 text-[11px] tabular-nums whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                        {new Date(log.created_at).toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-3 font-medium whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
                        {log.current_username || log.username || 'System'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium whitespace-nowrap"
                          style={{ background: `${actionColor}15`, color: actionColor, border: `1px solid ${actionColor}35` }}>
                          {log.action}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                        {log.entity_type}
                      </td>
                      <td className="py-3 px-3 font-medium max-w-[200px] truncate" style={{ color: 'var(--text-primary)' }} title={log.entity_name || log.note || ''}>
                        {log.entity_name || log.note || '—'}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] tabular-nums whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                        {log.ip_address || '—'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {(log.old_values || log.new_values) && (
                          <button
                            onClick={() => setSelectedLogDetail(log)}
                            className="h-7 px-2.5 rounded-md text-[11px] font-medium text-blue-700 dark:text-blue-300 bg-blue-500/10 border border-blue-500/25 hover:bg-blue-600 hover:text-white transition-colors whitespace-nowrap">
                            Lihat perubahan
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

      {/* TAB 3: BACKUP & RESTORE */}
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
          ) : (!Array.isArray(snapshots) || snapshots.length === 0) ? (
            <div className="py-12 text-center text-xs opacity-60">
              Belum ada snapshot backup tersimpan. Klik &quot;Buat Snapshot Baru&quot; di atas untuk mencadangkan data.
            </div>
          ) : (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  {['Nama File Snapshot', 'Tanggal Pembuatan', 'Ukuran File', 'Aksi Pemulihan'].map(h => (
                    <th key={h} className="py-2.5 px-3 text-left text-[11px] font-medium whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(Array.isArray(snapshots) ? snapshots : []).map(s => (
                  <tr key={s.snapshotId} className="border-b hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04] transition-colors" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="py-3 px-3 font-mono font-medium whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
                      <span className="inline-flex items-center gap-1.5"><IconDatabase className="w-3.5 h-3.5 flex-shrink-0" /> {s.filename}</span>
                    </td>
                    <td className="py-3 px-3 text-[11px] tabular-nums whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                      {new Date(s.createdAt).toLocaleString('id-ID')}
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] tabular-nums whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                      {s.sizeKb} KB
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <button
                        onClick={() => {
                          setRestoreModalSnapshot(s);
                          setConfirmInput('');
                        }}
                        className="h-7 px-2.5 rounded-md text-[11px] font-medium text-red-700 dark:text-red-300 bg-red-500/10 border border-red-500/25 hover:bg-red-600 hover:text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap">
                        <IconAlert className="w-3.5 h-3.5 flex-shrink-0" /> Restore database ke titik ini
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* AUDIT LOG DETAIL */}
      {selectedLogDetail && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}>
          {/* #2: modal-enter — fade-in + scale(0.96→1) entrance */}
          <div className="modal-enter glass-card rounded-2xl p-6 max-w-2xl w-full relative space-y-4 border shadow-2xl overflow-hidden" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
            <button
              onClick={() => setSelectedLogDetail(null)}
              className="absolute top-4 right-4 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 text-lg font-bold w-8 h-8 rounded-full flex items-center justify-center transition-colors"
              style={{ background: 'var(--bg-elevated)' }}>
              ✕
            </button>
            <h3 className="text-sm font-bold flex items-center gap-2 text-blue-400">
              Detail Perubahan Audit Log (#{selectedLogDetail.id_audit})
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
        </div>,
        document.body
      )}

      {/* RESTORE VERIFIKASI (WARNING) */}
      {restoreModalSnapshot && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(6px)' }}>
          <div className="glass-card rounded-2xl p-6 max-w-md w-full relative space-y-4 border border-red-500/50 shadow-2xl" style={{ background: 'var(--bg-surface)' }}>
            <button
              onClick={() => setRestoreModalSnapshot(null)}
              className="absolute top-4 right-4 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 text-lg font-bold w-8 h-8 rounded-full flex items-center justify-center transition-colors"
              style={{ background: 'var(--bg-elevated)' }}>
              ✕
            </button>

            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-red-500/10 text-red-500 flex items-center justify-center mx-auto">
                <IconAlert className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-red-500">
                Peringatan Restore Database Kritis
              </h3>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Anda akan mengembalikan seluruh data ke snapshot <strong className="text-purple-600 dark:text-purple-400 font-mono text-xs">{restoreModalSnapshot.filename}</strong>. Seluruh data aktif saat ini akan ditimpa.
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
                  {restoring ? 'Proses Restore...' : 'Eksekusi Restore'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

            {/* MODAL KONFIRMASI SOFT DELETE USER */}
      {deleteModalUser && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          <div className="modal-enter glass-card rounded-2xl p-6 max-w-md w-full relative space-y-4 border shadow-2xl" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
            <button
              onClick={() => setDeleteModalUser(null)}
              className="absolute top-4 right-4 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 w-8 h-8 rounded-full flex items-center justify-center transition-colors"
              style={{ background: 'var(--bg-elevated)' }}>
              <CloseIcon className="w-4 h-4" />
            </button>

            <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <TrashIcon className="w-4 h-4 text-red-400 flex-shrink-0" />
              <span>Hapus User — <span className="text-red-400">{deleteModalUser.username}</span></span>
            </h3>

            <div className="p-3.5 rounded-xl border text-xs space-y-2" style={{ background: 'rgba(239,68,68,0.06)', borderColor: 'rgba(239,68,68,0.2)' }}>
              <p className="font-semibold text-red-400 flex items-center gap-1.5">
                <AlertCircleIcon className="w-4 h-4 flex-shrink-0" />
                <span>Peringatan Penghapusan Akun</span>
              </p>
              <p className="leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Akun <strong>"{deleteModalUser.username}"</strong> ({deleteModalUser.role || 'User'}) akan <strong>dihapus secara aman (soft delete)</strong>.
              </p>
              <ul className="list-disc pl-4 space-y-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                <li>User tidak akan dapat login lagi ke sistem.</li>
                <li>Seluruh API Key aktif milik user ini akan otomatis dicabut (revoked).</li>
                <li>Data riwayat aktivitas masa lalu di audit log tetap aman tersimpan.</li>
              </ul>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteModalUser(null)}
                disabled={deletingUser}
                className="px-4 py-2 rounded-xl text-xs font-bold transition-all"
                style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)', border: '1px solid var(--border-subtle)' }}>
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteUser}
                disabled={deletingUser}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white transition-opacity hover:opacity-90 flex items-center gap-1.5 shadow-md shadow-red-500/20"
                style={{ background: '#ef4444', opacity: deletingUser ? 0.6 : 1 }}>
                <TrashIcon className="w-3.5 h-3.5" />
                <span>{deletingUser ? 'Menghapus...' : 'Ya, Hapus Akun'}</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}


      {/* RESET PASSWORD USER */}
      {resetModalUser && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          {/* #2: modal-enter — fade-in + scale entrance */}
          <div className="modal-enter glass-card rounded-2xl p-6 max-w-md w-full relative space-y-4 border shadow-2xl" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
            <button
              onClick={() => setResetModalUser(null)}
              className="absolute top-4 right-4 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 w-8 h-8 rounded-full flex items-center justify-center transition-colors"
              style={{ background: 'var(--bg-elevated)' }}>
              <CloseIcon className="w-4 h-4" />
            </button>

            <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <KeyIcon className="w-4 h-4 text-amber-400 flex-shrink-0" />
              <span>Reset Password — <span className="text-amber-400">{resetModalUser.username}</span></span>
            </h3>

            <form onSubmit={handleResetPassword} className="space-y-4 pt-2">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[10px] uppercase tracking-widest font-black" style={{ color: 'var(--text-muted)' }}>
                    Password Baru
                  </label>
                  <button
                    type="button"
                    onClick={() => setNewPassword(generateStrongPassword(10))}
                    className="text-[10px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1.5 transition-colors">
                    <RefreshIcon className="w-3 h-3" />
                    <span>Acak Password</span>
                  </button>
                </div>
                <div className="relative flex items-center">
                  <input
                    type={showResetPassword ? 'text' : 'password'}
                    required
                    placeholder="Minimal 6 karakter"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl text-xs font-mono focus:outline-none"
                    style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword(!showResetPassword)}
                    title={showResetPassword ? 'Sembunyikan' : 'Tampilkan'}
                    className="absolute right-3 p-1 text-gray-400 hover:text-gray-200 transition-colors">
                    <EyeIcon show={showResetPassword} className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-[10px] mt-1" style={{ color: 'var(--text-muted)' }}>
                  Password acak telah dibuatkan otomatis. Anda dapat mengacak ulang atau mengubahnya manual.
                </p>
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
                  {resetting ? 'Menyimpan...' : 'Reset & Salin'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* TAMBAH USER BARU */}
      {createModal && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          <div className="glass-card rounded-2xl p-6 max-w-md w-full relative space-y-4 border shadow-2xl" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
            <button
              onClick={() => setCreateModal(false)}
              className="absolute top-4 right-4 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 w-8 h-8 rounded-full flex items-center justify-center transition-colors"
              style={{ background: 'var(--bg-elevated)' }}>
              <CloseIcon className="w-4 h-4" />
            </button>

            <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <UserPlusIcon className="w-4 h-4 text-blue-400 flex-shrink-0" />
              <span>Buat Akun Pengguna Baru</span>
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
                  type="email" placeholder="admin@example.com"
                  value={newUser.email} onChange={e => setNewUser({ ...newUser, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs focus:outline-none"
                  style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-widest mb-1 font-black" style={{ color: 'var(--text-muted)' }}>Role Akses</label>
                <select
                  value={newUser.role} onChange={e => setNewUser({ ...newUser, role: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs focus:outline-none cursor-pointer"
                  style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
                  <option value="Admin">Admin</option>
                  <option value="Kepala SPPG">Kepala SPPG</option>
                  <option value="Super Admin">Super Admin</option>
                </select>
              </div>

              {newUser.role === 'Kepala SPPG' && (
                <div className="p-3 rounded-xl border bg-amber-500/5 border-amber-500/25 space-y-1.5 animate-in fade-in duration-200">
                  <label className="text-[11px] font-bold text-amber-400 flex items-center gap-1.5">
                    <IconChef className="w-3.5 h-3.5" /> Unit Dapur SPPG yang Dikelola
                  </label>
                  <select
                    required
                    value={newUser.sppg_id}
                    onChange={(e) => setNewUser({ ...newUser, sppg_id: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs focus:outline-none cursor-pointer"
                    style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
                  >
                    <option value="">-- Pilih Unit SPPG Kota Bandung --</option>
                    {(sppgData || []).map((s) => {
                      const id = s.id || s.id_sppg;
                      return (
                        <option key={id} value={id}>
                          {s.nama} ({s.kecamatan || s.namaKa || 'Bandung'})
                        </option>
                      );
                    })}
                  </select>
                  <p className="text-[10px] text-amber-300/80">
                    Akun ini akan otomatis terkunci dan hanya berwenang menginput laporan pada unit dapur yang dipilih di atas.
                  </p>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[10px] uppercase tracking-widest font-black" style={{ color: 'var(--text-muted)' }}>
                    Password Awal
                  </label>
                  <button
                    type="button"
                    onClick={() => setNewUser(prev => ({ ...prev, password: generateStrongPassword(10) }))}
                    className="text-[10px] font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1.5 transition-colors">
                    <RefreshIcon className="w-3 h-3" />
                    <span>Acak Ulang</span>
                  </button>
                </div>
                <div className="relative flex items-center">
                  <input
                    type={showNewUserPassword ? 'text' : 'password'}
                    required
                    placeholder="Minimal 6 karakter"
                    value={newUser.password}
                    onChange={e => setNewUser({ ...newUser, password: e.target.value })}
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl text-xs font-mono focus:outline-none"
                    style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewUserPassword(!showNewUserPassword)}
                    title={showNewUserPassword ? 'Sembunyikan' : 'Tampilkan'}
                    className="absolute right-3 p-1 text-gray-400 hover:text-gray-200 transition-colors">
                    <EyeIcon show={showNewUserPassword} className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-[10px] mt-1" style={{ color: 'var(--text-muted)' }}>
                  Password kuat telah dibuat otomatis. Anda dapat mengacak ulang atau mengubahnya manual.
                </p>
              </div>

              <div className="flex gap-2 pt-3">
                <button
                  type="button" onClick={() => setCreateModal(false)}
                  className="w-1/2 py-2.5 rounded-xl text-xs font-bold border"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                  Batal
                </button>
                <button
                  type="submit" disabled={creating || !newUser.username || !newUser.password}
                  className="w-1/2 py-2.5 rounded-xl text-xs font-bold text-white transition-opacity hover:opacity-90"
                  style={{ background: 'var(--accent-blue)', opacity: creating || !newUser.username || !newUser.password ? 0.5 : 1 }}>
                  {creating ? 'Membuat...' : 'Buat & Salin Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL SUKSES & SALIN KREDENSIAL */}
      {createdAccountModal && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(6px)' }}>
          <div className="glass-card rounded-2xl p-6 max-w-md w-full relative space-y-4 border shadow-2xl" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
            <button
              onClick={() => setCreatedAccountModal(null)}
              className="absolute top-4 right-4 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 w-8 h-8 rounded-full flex items-center justify-center transition-colors"
              style={{ background: 'var(--bg-elevated)' }}>
              <CloseIcon className="w-4 h-4" />
            </button>

            {/* Header */}
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{
                  background: createdAccountModal.isReset ? 'rgba(245, 158, 11, 0.15)' : 'rgba(34, 197, 94, 0.15)',
                  color: createdAccountModal.isReset ? '#f59e0b' : '#22c55e',
                }}>
                {createdAccountModal.isReset ? <KeyIcon className="w-5 h-5" /> : <CheckCircleIcon className="w-5 h-5" />}
              </div>
              <div>
                <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  {createdAccountModal.isReset ? 'Password Berhasil Di-reset!' : 'Akun Berhasil Dibuat!'}
                </h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  Salin kredensial di bawah untuk langsung diberikan ke pengguna.
                </p>
              </div>
            </div>

            {/* Credential Details Card */}
            <div className="p-3.5 rounded-xl border space-y-2.5" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Username</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-mono font-bold" style={{ color: 'var(--text-primary)' }}>{createdAccountModal.username}</span>
                  <button
                    type="button"
                    onClick={() => copySingleField(createdAccountModal.username, 'username')}
                    className="px-2 py-0.5 text-[10px] rounded border hover:bg-white/10 transition-colors"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                    {copiedField === 'username' ? (
                      <span className="flex items-center gap-1 text-emerald-400">
                        <CheckIcon className="w-3 h-3" />
                        <span>Tersalin</span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1">
                        <CopyIcon className="w-3 h-3" />
                        <span>Salin</span>
                      </span>
                    )}
                  </button>
                </div>
              </div>

              <div className="h-[1px] w-full" style={{ background: 'var(--border-subtle)' }} />

              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  {createdAccountModal.isReset ? 'Password Baru' : 'Password Awal'}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-mono font-bold text-amber-400">
                    {showModalPassword ? createdAccountModal.password : '••••••••••••'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowModalPassword(!showModalPassword)}
                    className="p-1 text-gray-400 hover:text-gray-200 transition-colors"
                    title={showModalPassword ? 'Sembunyikan' : 'Lihat'}>
                    <EyeIcon show={showModalPassword} className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => copySingleField(createdAccountModal.password, 'password')}
                    className="px-2 py-0.5 text-[10px] rounded border hover:bg-white/10 transition-colors"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                    {copiedField === 'password' ? (
                      <span className="flex items-center gap-1 text-emerald-400">
                        <CheckIcon className="w-3 h-3" />
                        <span>Tersalin</span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1">
                        <CopyIcon className="w-3 h-3" />
                        <span>Salin</span>
                      </span>
                    )}
                  </button>
                </div>
              </div>

              <div className="h-[1px] w-full" style={{ background: 'var(--border-subtle)' }} />

              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Role Hak Akses</span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md"
                  style={{
                    background: `${ROLE_COLORS[createdAccountModal.role] || '#60A5FA'}20`,
                    color: ROLE_COLORS[createdAccountModal.role] || '#60A5FA',
                    border: `1px solid ${ROLE_COLORS[createdAccountModal.role] || '#60A5FA'}40`
                  }}>
                  {createdAccountModal.role}
                </span>
              </div>

              {createdAccountModal.email && (
                <>
                  <div className="h-[1px] w-full" style={{ background: 'var(--border-subtle)' }} />
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Email</span>
                    <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>{createdAccountModal.email}</span>
                  </div>
                </>
              )}
            </div>

            {/* Note */}
            <div className="p-2.5 rounded-xl text-[11px] flex items-start gap-2 bg-blue-500/10 border border-blue-500/20 text-blue-300">
              <InfoIcon className="w-4 h-4 flex-shrink-0 mt-0.5 text-blue-400" />
              <span>
                {createdAccountModal.isReset
                  ? 'Password baru ini langsung aktif. Pengguna dapat login langsung dengan password ini.'
                  : 'Pengguna baru ditandai status perlu ganti password saat login pertama kali.'}
              </span>
            </div>

            {/* Actions */}
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => copyCredentialsToClipboard(createdAccountModal.username, createdAccountModal.password, createdAccountModal.role, createdAccountModal.email)}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 transition-all shadow-md hover:opacity-90"
                style={{ background: copiedCreds ? '#16a34a' : 'var(--accent-blue)' }}>
                {copiedCreds ? (
                  <span className="flex items-center gap-1.5">
                    <CheckIcon className="w-4 h-4" />
                    <span>Kredensial Berhasil Disalin!</span>
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5">
                    <CopyIcon className="w-4 h-4" />
                    <span>Salin Format Pesan Lengkap (WA / Email)</span>
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setCreatedAccountModal(null)}
                className="w-full py-2 rounded-xl text-xs font-bold border hover:bg-white/5 transition-colors"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                Selesai / Tutup
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL PENUGASAN DAPUR SPPG */}
      {assignModalUser && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          <div className="modal-enter glass-card rounded-2xl p-6 max-w-md w-full relative space-y-4 border shadow-2xl" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
            <button
              onClick={() => setAssignModalUser(null)}
              className="absolute top-4 right-4 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 w-8 h-8 rounded-full flex items-center justify-center transition-colors"
              style={{ background: 'var(--bg-elevated)' }}>
              <CloseIcon className="w-4 h-4" />
            </button>

            <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <ShieldIcon className="w-4 h-4 text-amber-400 flex-shrink-0" />
              <span>Penugasan Dapur SPPG — <span className="text-amber-400">{assignModalUser.username}</span></span>
            </h3>

            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Tentukan unit dapur SPPG yang dikepalai oleh user <strong>"{assignModalUser.username}"</strong>. Akun ini hanya dapat menginput menu harian &amp; checklist pada dapur tersebut.
            </p>

            <form onSubmit={handleAssignSPPG} className="space-y-4 pt-1">
              <div>
                <label className="block text-[10px] uppercase tracking-widest mb-1.5 font-black" style={{ color: 'var(--text-muted)' }}>
                  Unit Dapur SPPG Kota Bandung
                </label>
                <select
                  value={selectedAssignSPPG}
                  onChange={(e) => setSelectedAssignSPPG(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs focus:outline-none cursor-pointer"
                  style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  <option value="">-- Cabut Penugasan (Tidak Ditautkan) --</option>
                  {(sppgData || []).map((s) => {
                    const id = s.id || s.id_sppg;
                    return (
                      <option key={id} value={id}>
                        {s.nama} ({s.kecamatan || s.namaKa || 'Bandung'})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAssignModalUser(null)}
                  disabled={assigningSPPG}
                  className="w-1/2 py-2.5 rounded-xl text-xs font-bold border"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={assigningSPPG}
                  className="w-1/2 py-2.5 rounded-xl text-xs font-bold text-white transition-opacity hover:opacity-90 shadow-md shadow-amber-500/20"
                  style={{ background: '#f59e0b', opacity: assigningSPPG ? 0.6 : 1 }}
                >
                  {assigningSPPG ? 'Menyimpan...' : 'Simpan Penugasan'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
