import React, { useState, useEffect } from 'react';

/**
 * Komponen Pagination Fleksibel dengan Fitur Lompat Halaman (Jump to Page)
 * dan Pengaturan Jumlah Baris Data per Halaman (Page Size Selector).
 *
 * @param {number} current - Indeks halaman saat ini (0-indexed)
 * @param {number} total - Total halaman yang tersedia
 * @param {function} onSet - Handler callback saat halaman berganti: (newPage) => void
 * @param {number} [pageSize] - Jumlah baris per halaman aktif
 * @param {function} [onPageSizeChange] - Handler saat user mengubah baris per halaman
 * @param {number[]} [pageSizeOptions=[10, 20, 50, 100]] - Opsi pilihan jumlah baris
 * @param {number} [totalItems] - Total seluruh data (opsional untuk label deskripsi)
 * @param {string} [color='var(--accent-blue)'] - Warna aksen tombol aktif
 * @param {string} [className=''] - Kelas tambahan
 */
export default function Pagination({
  current = 0,
  total = 1,
  onSet,
  pageSize,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50, 100],
  totalItems,
  color = 'var(--accent-blue)',
  className = '',
}) {
  const [jumpPage, setJumpPage] = useState('');

  // Sinkronkan input lompat dengan halaman saat ini jika berpindah
  useEffect(() => {
    setJumpPage('');
  }, [current, total]);

  const handleJumpSubmit = (e) => {
    e.preventDefault();
    const target = parseInt(jumpPage, 10);
    if (!isNaN(target) && target >= 1 && target <= total) {
      onSet(target - 1);
      setJumpPage('');
    }
  };

  if (total <= 1 && !onPageSizeChange) return null;

  return (
    <div className={`flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 pt-3 border-t text-xs select-none ${className}`}
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      {/* Sisi Kiri: Info Halaman & Pengaturan Baris Data */}
      <div className="flex flex-wrap items-center gap-3">
        {onPageSizeChange && (
          <div className="flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
            <span>Tampilkan:</span>
            <select
              value={pageSize || 20}
              onChange={(e) => {
                const newSize = Number(e.target.value);
                onPageSizeChange(newSize);
                onSet(0); // Reset ke halaman pertama saat ukuran diubah
              }}
              className="px-2 py-1 rounded-lg text-xs font-semibold cursor-pointer outline-none transition-colors border"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt} baris
                </option>
              ))}
            </select>
          </div>
        )}

        <p className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
          Hal <span className="font-bold" style={{ color: 'var(--text-primary)' }}>{current + 1}</span> dari{' '}
          <span className="font-bold" style={{ color: 'var(--text-primary)' }}>{Math.max(1, total)}</span>
          {totalItems != null && (
            <span className="ml-1 opacity-75">
              ({(current * (pageSize || 20) + 1).toLocaleString('id-ID')}–{Math.min((current + 1) * (pageSize || 20), totalItems).toLocaleString('id-ID')} dari {totalItems.toLocaleString('id-ID')} data)
            </span>
          )}
        </p>
      </div>

      {/* Sisi Kanan: Kontrol Navigasi & Form Lompat Halaman */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Tombol Navigasi Cepat */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={current === 0}
            onClick={() => onSet(0)}
            title="Halaman Pertama"
            className="px-2 py-1 rounded-lg text-xs font-bold disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
          >
            «
          </button>
          <button
            type="button"
            disabled={current === 0}
            onClick={() => onSet(Math.max(0, current - 1))}
            title="Halaman Sebelumnya"
            className="px-2.5 py-1 rounded-lg text-xs font-bold disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
          >
            ‹
          </button>

          {/* Nomor-nomor Halaman di Sekitar Halaman Aktif */}
          {Array.from({ length: Math.min(total, 5) }, (_, i) => {
            let pg;
            if (total <= 5) {
              pg = i;
            } else if (current < 3) {
              pg = i;
            } else if (current >= total - 3) {
              pg = total - 5 + i;
            } else {
              pg = current - 2 + i;
            }
            if (pg < 0 || pg >= total) return null;

            const isActive = pg === current;
            return (
              <button
                key={pg}
                type="button"
                onClick={() => onSet(pg)}
                className="min-w-[28px] px-2 py-1 rounded-lg text-xs font-bold transition-all"
                style={{
                  background: isActive ? color : 'var(--bg-elevated)',
                  color: isActive ? '#FFFFFF' : 'var(--text-primary)',
                  boxShadow: isActive ? '0 2px 8px rgba(0,0,0,0.2)' : 'none',
                }}
              >
                {pg + 1}
              </button>
            );
          })}

          <button
            type="button"
            disabled={current >= total - 1}
            onClick={() => onSet(Math.min(total - 1, current + 1))}
            title="Halaman Berikutnya"
            className="px-2.5 py-1 rounded-lg text-xs font-bold disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
          >
            ›
          </button>
          <button
            type="button"
            disabled={current >= total - 1}
            onClick={() => onSet(total - 1)}
            title="Halaman Terakhir"
            className="px-2 py-1 rounded-lg text-xs font-bold disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
          >
            »
          </button>
        </div>

        {/* Form Lompat ke Halaman (Jump Pagination) */}
        {total > 1 && (
          <form onSubmit={handleJumpSubmit} className="flex items-center gap-1.5 ml-2">
            <span className="text-[11px] whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
              Lompat:
            </span>
            <input
              type="number"
              min="1"
              max={total}
              placeholder={`${current + 1}`}
              value={jumpPage}
              onChange={(e) => setJumpPage(e.target.value)}
              className="w-12 px-1.5 py-1 text-center rounded-lg text-xs font-semibold outline-none border focus:border-blue-500 transition-colors"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            <button
              type="submit"
              disabled={!jumpPage || Number(jumpPage) < 1 || Number(jumpPage) > total}
              className="px-2 py-1 rounded-lg text-[11px] font-bold disabled:opacity-30 disabled:cursor-not-allowed transition-all"
              style={{
                background: jumpPage ? color : 'var(--bg-elevated)',
                color: jumpPage ? '#FFFFFF' : 'var(--text-muted)',
              }}
            >
              Go
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
