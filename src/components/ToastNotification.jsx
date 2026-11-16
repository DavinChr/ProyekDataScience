// ToastNotification.jsx — Sistem notifikasi toast animasi ringan (sukses, galat, peringatan, info)

import React, { useEffect, useState } from 'react';

// Gaya visual per jenis notifikasi
const TYPE_STYLES = {
  success: {
    iconColor: '#15803D',
    icon: (
      <svg className="w-4 h-4 flex-shrink-0 text-emerald-700 dark:text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7"/>
      </svg>
    ),
  },
  error: {
    iconColor: '#B91C1C',
    icon: (
      <svg className="w-4 h-4 flex-shrink-0 text-red-700 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
      </svg>
    ),
  },
  warning: {
    iconColor: '#B45309',
    icon: (
      <svg className="w-4 h-4 flex-shrink-0 text-amber-700 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z"/>
      </svg>
    ),
  },
  info: {
    iconColor: '#2563EB',
    icon: (
      <svg className="w-4 h-4 flex-shrink-0 text-blue-700 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
      </svg>
    ),
  },
};

// Item tunggal pesan notifikasi dengan timer penghilangan otomatis
function ToastItem({ toast, onRemove }) {
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);

  const style = TYPE_STYLES[toast.type] || TYPE_STYLES.info;

  useEffect(() => {
    const enterTimer = setTimeout(() => setVisible(true), 10);

    const dismissTimer = setTimeout(() => {
      setExiting(true);
      setTimeout(() => onRemove(toast.id), 300);
    }, toast.duration || 5000);

    return () => {
      clearTimeout(enterTimer);
      clearTimeout(dismissTimer);
    };
  }, [toast.id, toast.duration, onRemove]);

  const handleClose = () => {
    setExiting(true);
    // #4 FIX: exit lebih cepat (150ms) vs enter (300ms) — asymmetric timing
    setTimeout(() => onRemove(toast.id), 150);
  };

  return (
    <div
      className="flex items-start gap-3 px-4 py-3 rounded-xl max-w-sm border shadow-lg"
      style={{
        background: 'var(--bg-elevated)',
        borderColor: 'var(--border-subtle)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        color: 'var(--text-primary)',
        boxShadow: '0 8px 24px rgba(0,0,0,0.12), 0 1px 3px rgba(0,0,0,0.06)',
        transition: `transform ${exiting ? '150ms' : '300ms'} ${exiting ? 'ease-in' : 'ease-out'}, opacity ${exiting ? '150ms' : '300ms'} ${exiting ? 'ease-in' : 'ease-out'}`,
        transform: visible && !exiting ? 'translateX(0)' : 'translateX(120%)',
        opacity: visible && !exiting ? 1 : 0,
        pointerEvents: 'auto',
      }}
    >
      <div className="mt-0.5">{style.icon}</div>
      <p className="text-xs font-medium leading-relaxed flex-1" style={{ color: 'var(--text-primary)' }}>
        {toast.message}
      </p>
      <button
        onClick={handleClose}
        className="flex-shrink-0 opacity-50 hover:opacity-100 transition-opacity mt-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        aria-label="Tutup notifikasi"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/>
        </svg>
      </button>
    </div>
  );
}

// Kontainer pembungkus daftar notifikasi di sudut kanan atas layar
export default function ToastContainer({ toasts, onRemove }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div
      className="fixed top-4 right-4 z-[10000] flex flex-col gap-2 pointer-events-none"
      style={{ maxWidth: '380px' }}
    >
      {toasts.map(toast => (
        <ToastItem key={toast.id} toast={toast} onRemove={onRemove} />
      ))}
    </div>
  );
}
