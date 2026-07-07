/**
 * ErrorBoundary.jsx — Global React Error Boundary
 * ─────────────────────────────────────────────────────────────────────────────
 * Menangkap crash di child components (termasuk Map dan Dashboard)
 * dan menampilkan fallback UI yang rapi alih-alih blank screen.
 *
 * Penggunaan:
 *   <ErrorBoundary fallback={<p>Map gagal dimuat</p>}>
 *     <MapSection />
 *   </ErrorBoundary>
 *
 * Atau dengan label otomatis:
 *   <ErrorBoundary label="Peta Interaktif">
 *     <MapSection />
 *   </ErrorBoundary>
 */

import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, info: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    this.setState({ info });
    console.error('[ErrorBoundary] Component crashed:', error, info?.componentStack);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null, info: null });
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    // Jika ada custom fallback, tampilkan itu
    if (this.props.fallback) return this.props.fallback;

    const label = this.props.label || 'Komponen';

    return (
      <div
        className="flex flex-col items-center justify-center text-center p-10 rounded-2xl"
        style={{
          background: 'rgba(239,68,68,0.05)',
          border: '1px solid rgba(239,68,68,0.2)',
          minHeight: '200px',
        }}
      >
        {/* Error icon */}
        <div
          className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4"
          style={{ background: 'rgba(239,68,68,0.1)' }}
        >
          <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"
            style={{ color: '#ef4444' }}>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
          </svg>
        </div>

        <p className="font-black text-sm mb-1" style={{ color: '#ef4444' }}>
          {label} Gagal Dimuat
        </p>
        <p className="text-xs mb-5 max-w-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          Terjadi kesalahan saat merender komponen ini. Coba muat ulang atau hubungi
          administrator jika masalah berlanjut.
        </p>

        {/* Error detail (hanya di development) */}
        {import.meta.env.DEV && this.state.error && (
          <details className="mb-4 text-left max-w-sm w-full">
            <summary className="text-[10px] cursor-pointer font-bold uppercase tracking-widest"
              style={{ color: 'var(--text-muted)' }}>
              Detail Error (dev only)
            </summary>
            <pre className="mt-2 p-3 rounded-xl overflow-auto text-[9px] leading-relaxed"
              style={{ background: 'rgba(0,0,0,0.2)', color: '#fca5a5', maxHeight: '120px' }}>
              {this.state.error?.toString()}
            </pre>
          </details>
        )}

        <button
          onClick={this.handleRetry}
          className="px-5 py-2 rounded-xl text-xs font-bold transition-all"
          style={{
            background: 'rgba(239,68,68,0.12)',
            border: '1px solid rgba(239,68,68,0.3)',
            color: '#ef4444',
          }}
          onMouseEnter={e => {
            e.currentTarget.style.background = '#ef4444';
            e.currentTarget.style.color = '#fff';
          }}
          onMouseLeave={e => {
            e.currentTarget.style.background = 'rgba(239,68,68,0.12)';
            e.currentTarget.style.color = '#ef4444';
          }}
        >
          🔄 Coba Lagi
        </button>
      </div>
    );
  }
}
