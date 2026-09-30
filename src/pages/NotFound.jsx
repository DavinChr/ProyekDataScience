// Halaman 404 (Not Found) jika rute URL yang diakses pengguna tidak terdaftar di sistem

import React from 'react';
import { Link } from 'react-router-dom';
import { usePageSEO } from '../hooks/usePageSEO';

export default function NotFound() {
  // SEO: noindex untuk halaman 404 agar tidak diindeks Google
  usePageSEO({
    title: '404 - Halaman Tidak Ditemukan',
    description: 'Halaman yang Anda cari tidak ditemukan di Dashboard MBG Bandung.',
  });

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center" style={{ background: 'var(--bg-app)' }}>
      {/* Background ornamen blur */}
      <div className="absolute inset-0 z-0 overflow-hidden opacity-30 pointer-events-none">
        <div className="absolute -top-1/4 -right-1/4 w-[800px] h-[800px] rounded-full bg-blue-500/20 blur-[100px] mix-blend-screen" />
        <div className="absolute -bottom-1/4 -left-1/4 w-[600px] h-[600px] rounded-full bg-amber-500/20 blur-[100px] mix-blend-screen" />
      </div>

      {/* Kartu pesan 404 */}
      <div className="relative z-10 glass-card max-w-md w-full p-10 rounded-[2rem] border" style={{ borderColor: 'var(--border-subtle)' }}>
        <h1 className="text-8xl font-black mb-4" style={{ 
          background: 'linear-gradient(to right, #60A5FA, #D4AF37)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          filter: 'drop-shadow(0 4px 12px rgba(96, 165, 250, 0.3))'
        }}>
          404
        </h1>
        <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
          Halaman Tidak Ditemukan
        </h2>
        <p className="text-sm mb-8 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Maaf, halaman yang Anda cari mungkin telah dihapus, namanya diubah, atau sementara tidak tersedia.
        </p>

        {/* Tombol kembali ke beranda */}
        <Link 
          to="/"
          className="inline-flex items-center justify-center gap-2 w-full py-4 px-6 rounded-2xl font-bold text-sm transition-all hover:opacity-90"
          style={{ 
            background: 'var(--accent-blue)', 
            color: '#ffffff',
            boxShadow: '0 8px 24px -6px rgba(96, 165, 250, 0.4)'
          }}
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
          Kembali ke Beranda
        </Link>
      </div>
    </div>
  );
}
