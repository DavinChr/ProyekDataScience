// hooks/useAuth.js — Thin wrapper over AuthContext for convenient access
import { useAuth as useAuthContext } from '../context/AuthContext';

/**
 * Re-export useAuth from context.
 * Provides: isLoggedIn, user, login, logout, can, permissions,
 *           isAdmin, isKepala, isGuest
 *
 * Usage: import { useAuth } from '../hooks/useAuth';
 */
export function useAuth() {
  return useAuthContext();
}
