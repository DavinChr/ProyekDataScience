// RBACGuard.jsx — Komponen kondisional berbasis hak akses izin pengguna (RBAC)
// Merender elemen anak jika pengguna memiliki izin aksi tertentu, atau menampilkan badge/komponen alternatif jika tidak diizinkan

import React from 'react';
import { useAuth } from '../context/AuthContext';

export default function RBACGuard({ requires, fallback = null, children }) {
  const { can } = useAuth();

  if (!can(requires)) {
    return fallback;
  }

  return <>{children}</>;
}

// Badge indikator untuk area atau tombol yang berstatus hanya baca (read-only)
export function ReadOnlyBadge({ label = 'Hanya Baca' }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider"
      style={{
        background: 'rgba(245,158,11,0.12)',
        border: '1px solid rgba(245,158,11,0.3)',
        color: '#F59E0B',
      }}
    >
      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>
      </svg>
      {label}
    </span>
  );
}
