/**
 * ProtectedRoute.jsx — v2 (RBAC Edition)
 * ─────────────────────────────────────────────────────────────────────────────
 * Protects routes based on authentication AND optional role/permission checks.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { Navigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

/**
 * @param {Object} props
 * @param {React.ReactNode} props.children - Protected content
 * @param {string[]} [props.allowedRoles] - Optional: restrict to specific roles
 * @param {string} [props.requiredPermission] - Optional: require specific permission
 */
export default function ProtectedRoute({ children, allowedRoles, requiredPermission }) {
  const { isLoggedIn, user, can } = useAuth();

  // Not logged in → redirect to login
  if (!isLoggedIn) {
    return <Navigate to="/dapur-admin" replace />;
  }

  // Role restriction check
  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg-base)' }}>
        <div className="glass-card rounded-3xl p-10 text-center max-w-md" style={{ border: '1px solid var(--border-subtle)' }}>
          <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center"
            style={{ background: 'rgba(239,68,68,0.1)', color: '#EF4444' }}>
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>
            </svg>
          </div>
          <h2 className="text-lg font-bold mb-2" style={{ color: 'var(--text-primary)' }}>Akses Ditolak</h2>
          <p className="text-sm mb-1" style={{ color: 'var(--text-muted)' }}>
            Role Anda (<strong style={{ color: 'var(--text-primary)' }}>{user?.role || 'Unknown'}</strong>) tidak memiliki akses ke halaman ini.
          </p>
          <p className="text-xs mb-6" style={{ color: 'var(--text-muted)' }}>
            Hubungi administrator untuk mendapatkan akses.
          </p>
          <Link to="/" className="px-6 py-2.5 rounded-xl text-sm font-bold text-white inline-block"
            style={{ background: 'var(--accent-blue)' }}>
            ← Kembali ke Beranda
          </Link>
        </div>
      </div>
    );
  }

  // Permission restriction check
  if (requiredPermission && !can(requiredPermission)) {
    return <Navigate to="/" replace />;
  }

  return children;
}