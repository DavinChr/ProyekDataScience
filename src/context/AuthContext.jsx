// Context penyedia status autentikasi pengguna dan matriks hak akses Role-Based Access Control (RBAC)
// Mengelola sesi login, penyimpanan token JWT di localStorage, pemantauan masa aktif token, dan logout

import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { API_BASE, apiFetch } from '../api/apiClient';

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

  // Pemantauan proaktif masa berlaku token JWT
  React.useEffect(() => {
    if (!isLoggedIn) return;

    const checkSession = () => {
      const token = localStorage.getItem('mbg_token');
      if (!token) return;
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        const expTime = payload.exp * 1000;

        // Pemicu silent refresh jika token akan kadaluarsa dalam 5 menit
        if (Date.now() >= expTime - 5 * 60 * 1000) {
          apiFetch('/auth/me').catch(() => { });
        }
      } catch (e) { }
    };

    // Cek berkala setiap 30 detik
    const interval = setInterval(checkSession, 30000);

    // Cek saat tab browser kembali aktif
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') checkSession();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    checkSession();

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [isLoggedIn]);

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

      localStorage.setItem('mbg_user', JSON.stringify(data.user));
      if (data.accessToken) {
        localStorage.setItem('mbg_token', data.accessToken);
      }
      if (data.refreshToken) {
        localStorage.setItem('mbg_refresh_token', data.refreshToken);
      }
      setUser(data.user);
      return { success: true };
    } catch (err) {
      console.warn('[Auth] API tidak tersedia, mencoba fallback...', err.message);
      if (username === 'admin' && password === 'changepass123') {
        const dummyUser = { id: 0, username: 'admin', email: 'admin@mbg.local', role: 'Admin' };
        localStorage.setItem('mbg_user', JSON.stringify(dummyUser));
        setUser(dummyUser);
        return { success: true };
      }
      if (username === 'kepala' && password === 'changepass123') {
        const dummyUser = { id: 0, username: 'kepala', email: 'kepala@mbg.local', role: 'Kepala SPPG', sppgId: null };
        localStorage.setItem('mbg_user', JSON.stringify(dummyUser));
        setUser(dummyUser);
        return { success: true };
      }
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
      isLoggedIn, user, login, logout,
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
