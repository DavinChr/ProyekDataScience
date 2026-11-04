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
    window.addEventListener('mbg:session-expired', syncLogout);
    return () => window.removeEventListener('mbg:session-expired', syncLogout);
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

      resetSessionGuard();
      localStorage.setItem('mbg_user', JSON.stringify(data.user));
      if (data.accessToken) localStorage.setItem('mbg_token', data.accessToken);
      if (data.refreshToken) localStorage.setItem('mbg_refresh_token', data.refreshToken);
      setUser(data.user);
      return { success: true };
    } catch (_) {
      return { success: false, error: 'Tidak dapat terhubung ke server. Pastikan koneksi internet Anda aktif.' };
    }
  }, []);

  // Menangani proses login menggunakan Google Single Sign-On
  const loginWithGoogle = useCallback(async (credential) => {
    try {
      const res = await fetch(`${API_BASE}/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ credential }),
      });

      let data = {};
      try {
        data = await res.json();
      } catch (_) {
        return { success: false, error: 'Tidak dapat terhubung ke server. Coba lagi.' };
      }

      if (!res.ok) {
        return { success: false, error: data.error || 'Login dengan Google gagal. Hubungi administrator.' };
      }

      resetSessionGuard();
      localStorage.setItem('mbg_user', JSON.stringify(data.user));
      if (data.accessToken) localStorage.setItem('mbg_token', data.accessToken);
      if (data.refreshToken) localStorage.setItem('mbg_refresh_token', data.refreshToken);
      setUser(data.user);
      return { success: true, user: data.user };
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

  return (
    <AuthContext.Provider value={{
      isLoggedIn, user, login, loginWithGoogle, logout,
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
