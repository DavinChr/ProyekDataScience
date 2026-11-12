// Context penyedia status autentikasi pengguna dan matriks hak akses Role-Based Access Control (RBAC)
// Mengelola sesi login, penyimpanan token JWT di localStorage, pemantauan masa aktif token, dan logout

import React, { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react';
import { API_BASE, resetSessionGuard } from '../api/apiClient';

const AuthContext = createContext(null);

// Matriks perizinan hak akses berdasarkan peran pengguna
const ROLE_PERMISSIONS = {
  'Admin': { create: true, read: true, update: true, delete: true, export: true, import: true },
  'Super Admin': { create: true, read: true, update: true, delete: true, export: true, import: true },
  'Editor': { create: true, read: true, update: true, delete: true, export: true, import: true },
  'Kepala SPPG': { create: false, read: true, update: true, delete: false, export: true, import: false },
  'Guest': { create: false, read: true, update: false, delete: false, export: false, import: false },
};

// Izin default untuk role yang tidak dikenali (hanya baca)
const DEFAULT_PERMISSIONS = { create: false, read: true, update: false, delete: false, export: false, import: false };

export function AuthProvider({ children }) {
  // Inisialisasi state user dari localStorage jika sesi tersimpan
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('mbg_user');
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  });

  const isLoggedIn = !!user;

  useEffect(() => {
    const syncLogout = () => setUser(null);
    const syncUserUpdated = (e) => setUser(e.detail);
    const handleStorageChange = (e) => {
      if (e.key === 'mbg_user') {
        try {
          setUser(e.newValue ? JSON.parse(e.newValue) : null);
        } catch {
          setUser(null);
        }
      } else if (e.key === 'mbg_token' && !e.newValue) {
        setUser(null);
      }
    };

    window.addEventListener('mbg:session-expired', syncLogout);
    window.addEventListener('mbg:user-updated', syncUserUpdated);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('mbg:session-expired', syncLogout);
      window.removeEventListener('mbg:user-updated', syncUserUpdated);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  // Hak akses pengguna aktif saat ini
  const permissions = useMemo(() => {
    if (!user?.role) return DEFAULT_PERMISSIONS;
    return ROLE_PERMISSIONS[user.role] || DEFAULT_PERMISSIONS;
  }, [user?.role]);

  // Fungsi pembantu untuk memeriksa izin aksi spesifik
  const can = useCallback((action) => {
    return permissions[action] ?? false;
  }, [permissions]);

  // Boolean penanda role pengguna
  const isAdmin = useMemo(() => ['Admin', 'Super Admin', 'Editor'].includes(user?.role), [user?.role]);
  const isKepala = useMemo(() => user?.role === 'Kepala SPPG', [user?.role]);
  const isGuest = useMemo(() => !user || user?.role === 'Guest', [user]);

  // Menangani proses login dengan username dan password
  const login = useCallback(async (username, password) => {
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username, password }),
      });

      let data = {};
      try {
        data = await res.json();
      } catch (_) {
        return { success: false, error: 'Tidak dapat terhubung ke server. Coba lagi.' };
      }

      if (!res.ok) {
        if (res.status === 403 && data.first_login) {
          return { success: false, first_login: true, user_id: data.user_id, error: data.error };
        }
        return { success: false, error: data.error || 'Login gagal. Periksa kembali username dan password.' };
      }

      if (data.mfaRequired) {
        return { success: false, mfaRequired: true, mfaSessionToken: data.mfaSessionToken };
      }

      resetSessionGuard();
      localStorage.setItem('mbg_user', JSON.stringify(data.user));
      if (data.accessToken) localStorage.setItem('mbg_token', data.accessToken);
      setUser(data.user);
      return { success: true };
    } catch (_) {
      return { success: false, error: 'Tidak dapat terhubung ke server. Pastikan koneksi internet Anda aktif.' };
    }
  }, []);

  // Menangani proses logout pengguna dan pembersihan token lokal
  const logout = useCallback(async () => {
    try {
      const { logoutApi } = await import('../api/auth.api');
      await logoutApi().catch(() => { });
    } catch (e) { }

    localStorage.removeItem('mbg_user');
    localStorage.removeItem('mbg_token');
    localStorage.removeItem('mbg_refresh_token');
    setUser(null);
  }, []);

  // Menyelesaikan login setelah challenge MFA berhasil
  const completeMfaLogin = useCallback((data) => {
    resetSessionGuard();
    localStorage.setItem('mbg_user', JSON.stringify(data.user));
    if (data.accessToken) localStorage.setItem('mbg_token', data.accessToken);
    setUser(data.user);
  }, []);


  return (
    <AuthContext.Provider value={{
      isLoggedIn, user, login, logout, completeMfaLogin,
      can, permissions, isAdmin, isKepala, isGuest,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

// Hook untuk menggunakan context autentikasi di seluruh komponen
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside <AuthProvider>');
  return ctx;
}
