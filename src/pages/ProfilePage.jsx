// Halaman profil pengguna yang menyajikan rincian akun serta formulir pergantian kata sandi

import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

const INPUT_STYLE = {
  background: 'var(--bg-elevated)',
  border: '1px solid var(--border-subtle)',
  color: 'var(--text-primary)',
};
const FOCUS_STYLE = {
  ...INPUT_STYLE,
  border: '1px solid var(--accent-blue)',
};

function FieldRow({ label, value }) {
  return (
    <div className="flex items-start gap-3 py-3" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
      <p className="text-[10px] uppercase tracking-widest font-black w-32 flex-shrink-0 mt-0.5" style={{ color: 'var(--text-muted)' }}>{label}</p>
      <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{value || '—'}</p>
    </div>
  );
}

export default function ProfilePage() {
  const { user } = useAuth();

  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState(null);

  // Menangani pengiriman formulir ganti kata sandi
  const handleChangePassword = async (e) => {
    e.preventDefault();
    setStatus(null);
    if (newPass.length < 8) { setStatus({ type: 'error', msg: 'Password baru minimal 8 karakter.' }); return; }
    if (newPass !== confirmPass) { setStatus({ type: 'error', msg: 'Konfirmasi password tidak cocok.' }); return; }
    setSaving(true);
    try {
      const API_BASE = import.meta.env.VITE_API_URL || '/api';
      const res = await fetch(`${API_BASE}/auth/change-password`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'bypass-tunnel-reminder': 'true',
          'ngrok-skip-browser-warning': 'true'
        },
        credentials: 'include',
        body: JSON.stringify({ userId: user?.id, oldPassword: oldPass, newPassword: newPass }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        setStatus({ type: 'error', msg: data.error || 'Gagal mengubah password.' });
      } else {
        setStatus({ type: 'success', msg: 'Password berhasil diubah! Harap login ulang jika diperlukan.' });
        setOldPass(''); setNewPass(''); setConfirmPass('');
      }
    } catch (err) {
      setStatus({ type: 'error', msg: 'Gagal terhubung ke server.' });
    } finally {
      setSaving(false);
    }
  };

  const ROLE_COLOR = {
    'Admin': '#60A5FA', 'Super Admin': '#A855F7', 'Editor': '#34D399', 'Kepala SPPG': '#F59E0B',
  };

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Kartu Informasi Profil Akun */}
      <div className="glass-card rounded-2xl p-6">
        <div className="flex items-center gap-4 mb-6">
          {/* S4 FIX: text-xl → text-2xl untuk proporsi yang lebih pas di container */}
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl font-black"
            style={{ background: 'linear-gradient(135deg, var(--accent-blue), var(--accent-pastel))', color: '#fff' }}>
            {(user?.nama || user?.username || '?')[0].toUpperCase()}
          </div>
          <div>
            <h2 className="font-bold text-lg" style={{ color: 'var(--text-primary)' }}>{user?.nama || user?.username}</h2>
            <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider"
              style={{ background: `${ROLE_COLOR[user?.role] || '#60A5FA'}22`, color: ROLE_COLOR[user?.role] || '#60A5FA', border: `1px solid ${ROLE_COLOR[user?.role] || '#60A5FA'}44` }}>
              {user?.role || 'Admin'}
            </span>
          </div>
        </div>
        <FieldRow label="Username" value={user?.username} />
        <FieldRow label="Nama Lengkap" value={user?.nama} />
        <FieldRow label="Role" value={user?.role} />
        {user?.sppgId && <FieldRow label="ID SPPG" value={user.sppgId} />}
      </div>

      {/* Kartu Ubah Kata Sandi */}
      <div className="glass-card rounded-2xl p-6">
        {/* T4 FIX: ganti emoji 🔐 dengan SVG LockIcon — inkonsisten dengan design system */}
        <h3 className="text-sm font-bold mb-1 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          Ubah Password
        </h3>
        <p className="text-xs mb-5" style={{ color: 'var(--text-muted)' }}>
          Pastikan password baru Anda minimal 8 karakter dan tidak mudah ditebak.
        </p>

        {status && (
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs mb-4"
            style={{
              background: status.type === 'success' ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
              border: `1px solid ${status.type === 'success' ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}`,
              color: status.type === 'success' ? '#16a34a' : '#ef4444',
            }}>
            {/* F3 FIX: SVG icons menggantikan unicode ✓/✕ */}
            {status.type === 'success' ? (
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            )}
            {status.msg}
          </div>
        )}

        <form onSubmit={handleChangePassword} className="space-y-4">
          {[
            { label: 'Password Lama', val: oldPass, set: setOldPass, placeholder: 'Masukkan password saat ini' },
            { label: 'Password Baru', val: newPass, set: setNewPass, placeholder: 'Minimal 8 karakter' },
            { label: 'Konfirmasi Password Baru', val: confirmPass, set: setConfirmPass, placeholder: 'Ketik ulang password baru' },
          ].map(({ label, val, set, placeholder }) => (
            <div key={label}>
              <label className="block text-[10px] uppercase tracking-widest mb-1.5 font-black" style={{ color: 'var(--text-muted)' }}>{label}</label>
              <input type="password" value={val} onChange={e => { set(e.target.value); setStatus(null); }}
                placeholder={placeholder}
                className="w-full px-4 py-3 rounded-xl text-sm focus:outline-none transition-all"
                style={INPUT_STYLE}
                onFocus={e => Object.assign(e.target.style, FOCUS_STYLE)}
                onBlur={e => Object.assign(e.target.style, INPUT_STYLE)}
              />
            </div>
          ))}
          <button type="submit" disabled={saving}
            className="w-full py-3 rounded-xl text-sm font-bold uppercase tracking-wider mt-2 transition-all"
            style={{ background: 'var(--accent-blue)', color: '#fff', opacity: saving ? 0.7 : 1 }}>
            {saving ? 'Menyimpan...' : 'Simpan Password Baru'}
          </button>
        </form>
      </div>
    </div>
  );
}
