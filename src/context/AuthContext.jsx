/**
 * AuthContext.jsx — v2 (Enterprise RBAC Edition)
 * ─────────────────────────────────────────────────────────────────────────────
 * Autentikasi via PostgreSQL users table + Role-Based Access Control (RBAC).
 * Login dengan username + password → POST /api/auth/login
 * User info (termasuk role) disimpan di localStorage untuk persist session.
 *
 * ROLE PERMISSIONS:
 *   Admin / Super Admin / Editor → Full CRUD
 *   Kepala SPPG → READ only (no create/update/delete on data)
 *   Guest → READ only (public-facing)
 * ─────────────────────────────────────────────────────────────────────────────
 */

import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';

import { API_BASE, apiFetch } from '../api/apiClient';
const AuthContext = createContext(null);

// ── RBAC Permission Matrix ───────────────────────────────────────────────────
const ROLE_PERMISSIONS = {
  'Admin':        { create: true,  read: true,  update: true,  delete: true,  export: true, import: true  },
  'Super Admin':  { create: true,  read: true,  update: true,  delete: true,  export: true, import: true  },
  'Editor':       { create: true,  read: true,  update: true,  delete: true,  export: true, import: true  },
  // Kepala SPPG: update=true di frontend (filter per SPPG dibatasi server+UI)
  'Kepala SPPG':  { create: false, read: true,  update: true,  delete: false, export: true, import: false },
  'Guest':        { create: false, read: true,  update: false, delete: false, export: false, import: false },
};

// Default (unknown role) → read-only
const DEFAULT_PERMISSIONS = { create: false, read: true, update: false, delete: false, export: false, import: false };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('mbg_user');
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  });

  const isLoggedIn = !!user;

  // ── PROACTIVE SESSION MONITORING ──────────────────────────────────────────
  React.useEffect(() => {
    if (!isLoggedIn) return;

    const checkSession = () => {
      const token = localStorage.getItem('mbg_token');
      if (!token) return;
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        const expTime = payload.exp * 1000;
        
        // PING jika token akan kadaluarsa dalam 10 detik atau sudah lewat.
        // apiClient akan otomatis melakukan silent refresh, 
        // atau me-logout user & lempar ke /login jika refresh token juga habis.
        if (Date.now() >= expTime - 10000) {
          apiFetch('/auth/me').catch(() => {});
        }
      } catch (e) {}
    };

    // Cek setiap 30 detik
    const interval = setInterval(checkSession, 30000);
    
    // Cek segera setiap tab mendapat fokus kembali
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') checkSession();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    // Initial check saat pertama kali load
    checkSession();

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [isLoggedIn]);

  // ── RBAC Helpers ─────────────────────────────────────────────────────────
  const permissions = useMemo(() => {
    if (!user?.role) return DEFAULT_PERMISSIONS;
    return ROLE_PERMISSIONS[user.role] || DEFAULT_PERMISSIONS;
  }, [user?.role]);

  /** Check if current user has a specific permission */
  const can = useCallback((action) => {
    return permissions[action] ?? false;
  }, [permissions]);

  /** Role shortcut booleans */
  const isAdmin  = useMemo(() => ['Admin', 'Super Admin', 'Editor'].includes(user?.role), [user?.role]);
  const isKepala = useMemo(() => user?.role === 'Kepala SPPG', [user?.role]);
  const isGuest  = useMemo(() => !user || user?.role === 'Guest', [user]);

  /**
   * Login dengan username + password ke PostgreSQL via API.
   * @returns {{ success: boolean, error?: string }}
   */
  const login = useCallback(async (username, password) => {
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      // Safely parse JSON — response bisa kosong jika CORS/network error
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
        // Tampilkan pesan dari backend langsung (misal: "Username atau password salah")
        return { success: false, error: data.error || 'Login gagal. Periksa kembali username dan password.' };
      }
      localStorage.setItem('mbg_user', JSON.stringify(data.user));
      if (data.accessToken) {
        localStorage.setItem('mbg_token', data.accessToken);
      }
      setUser(data.user);
      return { success: true };
    } catch (err) {
      // Fallback: jika API tidak tersedia sama sekali (network down)
      console.warn('[Auth] API tidak tersedia, mencoba fallback...', err.message);
      // Fallback untuk demo jika server belum jalan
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

  const logout = useCallback(async () => {
    try {
      const { logoutApi } = await import('../api/auth.api');
      await logoutApi().catch(() => {}); // Ignore error on logout
    } catch (e) {}
    
    localStorage.removeItem('mbg_user');
    localStorage.removeItem('mbg_token');
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{
      isLoggedIn, user, login, logout,
      // RBAC
      can, permissions, isAdmin, isKepala, isGuest,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside <AuthProvider>');
  return ctx;
}
