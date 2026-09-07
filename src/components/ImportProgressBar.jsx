// ImportProgressBar.jsx — Komponen indikator progres impor data yang sederhana, jelas, dan profesional

import React from 'react';

const STEPS = [
  { id: 'prep', label: 'Memvalidasi dan menyiapkan data' },
  { id: 'distribusi', label: 'Menyimpan data SPPG & Sasaran Sekolah' },
  { id: 'buruan', label: 'Menyimpan data Buruan SAE & Komoditas' },
  { id: 'pasar_kop', label: 'Menyimpan data Pasar & Koperasi' },
  { id: 'finalize', label: 'Finalisasi transaksi & sinkronisasi sistem' },
];

export default function ImportProgressBar({
  progress = 0,
  currentStep = 'prep',
  isSuccess = false,
  error = null,
  result = null,
  onClose,
  onRetry,
}) {
  // Hitung indeks langkah saat ini
  const stepIndex = STEPS.findIndex(s => s.id === currentStep);
  const activeIdx = stepIndex >= 0 ? stepIndex : 0;

  // Ringkasan hasil jika selesai
  const totalInserted = result
    ? (result.distribusi?.sppg?.inserted || 0) +
      (result.distribusi?.sasaran?.inserted || 0) +
      (result.buruanSae?.inserted || 0) +
      (result.pasar?.inserted || 0) +
      (result.koperasi?.inserted || 0)
    : 0;

  const totalUpdated = result
    ? (result.distribusi?.sppg?.updated || 0) +
      (result.distribusi?.sasaran?.updated || 0) +
      (result.buruanSae?.updated || 0) +
      (result.pasar?.updated || 0) +
      (result.koperasi?.updated || 0)
    : 0;

  return (
    <div style={{
      padding: '24px',
      background: 'var(--bg-surface, #ffffff)',
      borderRadius: '16px',
      maxWidth: '560px',
      width: '100%',
      margin: '0 auto',
      boxShadow: '0 10px 30px rgba(0, 0, 0, 0.12)',
      border: '1px solid var(--border-subtle, #e2e8f0)',
      fontFamily: 'inherit',
    }}>
      {/* Header */}
      <div style={{ marginBottom: '20px' }}>
        <h3 style={{
          margin: 0,
          fontSize: '16px',
          fontWeight: 700,
          color: isSuccess ? '#16a34a' : error ? '#dc2626' : 'var(--text-primary, #1e293b)',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}>
          {isSuccess ? (
            <>
              <span style={{ fontSize: '18px' }}>✓</span> Import Berhasil Disimpan
            </>
          ) : error ? (
            <>
              <span style={{ fontSize: '18px' }}>✕</span> Gagal Mengimpor Data
            </>
          ) : (
            'Sedang Menyimpan Data ke Database...'
          )}
        </h3>
        <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'var(--text-muted, #64748b)' }}>
          {isSuccess
            ? 'Seluruh data telah berhasil diverifikasi dan disimpan ke PostgreSQL.'
            : error
            ? error
            : 'Mohon tunggu beberapa saat, proses penyimpanan sedang berlangsung.'}
        </p>
      </div>

      {/* Progress Bar & Percentage */}
      <div style={{ marginBottom: '24px' }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '6px',
        }}>
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary, #475569)' }}>
            Progres
          </span>
          <span style={{
            fontSize: '13px',
            fontWeight: 700,
            color: isSuccess ? '#16a34a' : error ? '#dc2626' : '#2563eb',
          }}>
            {Math.round(progress)}%
          </span>
        </div>

        {/* Track & Fill */}
        <div style={{
          height: '8px',
          background: 'var(--bg-elevated, #f1f5f9)',
          borderRadius: '999px',
          overflow: 'hidden',
        }}>
          <div style={{
            height: '100%',
            width: `${Math.min(100, Math.max(0, progress))}%`,
            background: isSuccess ? '#16a34a' : error ? '#dc2626' : '#3b82f6',
            borderRadius: '999px',
            transition: 'width 0.25s ease',
          }} />
        </div>
      </div>

      {/* Steps List */}
      <div style={{
        background: 'var(--bg-elevated, #f8fafc)',
        borderRadius: '12px',
        padding: '12px 16px',
        border: '1px solid var(--border-subtle, #e2e8f0)',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        marginBottom: '20px',
      }}>
        {STEPS.map((step, idx) => {
          const isDone = isSuccess || (!error && idx < activeIdx);
          const isCurrent = !isSuccess && !error && idx === activeIdx;

          return (
            <div key={step.id} style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              fontSize: '12px',
              color: isDone
                ? '#16a34a'
                : isCurrent
                ? 'var(--text-primary, #0f172a)'
                : 'var(--text-muted, #94a3b8)',
              fontWeight: isCurrent ? 600 : 500,
            }}>
              {/* Status icon/bullet */}
              <div style={{
                width: '18px',
                height: '18px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '11px',
                flexShrink: 0,
                background: isDone
                  ? '#dcfce7'
                  : isCurrent
                  ? '#dbeafe'
                  : 'var(--border-subtle, #e2e8f0)',
                color: isDone ? '#15803d' : isCurrent ? '#1d4ed8' : '#94a3b8',
              }}>
                {isDone ? '✓' : isCurrent ? '•' : ''}
              </div>
              <span>{step.label}</span>
            </div>
          );
        })}
      </div>

      {/* Ringkasan jika sukses */}
      {isSuccess && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '12px',
          padding: '12px',
          background: '#f0fdf4',
          borderRadius: '10px',
          border: '1px solid #bbf7d0',
          marginBottom: '20px',
        }}>
          <div>
            <div style={{ fontSize: '11px', color: '#166534' }}>Data Baru Masuk</div>
            <div style={{ fontSize: '18px', fontWeight: 800, color: '#15803d' }}>
              +{totalInserted}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '11px', color: '#166534' }}>Data Diperbarui</div>
            <div style={{ fontSize: '18px', fontWeight: 800, color: '#15803d' }}>
              {totalUpdated}
            </div>
          </div>
        </div>
      )}

      {/* Footer Action Buttons */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
        {error && (
          <button
            type="button"
            onClick={onRetry}
            style={{
              padding: '8px 16px',
              fontSize: '12px',
              fontWeight: 600,
              borderRadius: '8px',
              border: 'none',
              background: '#3b82f6',
              color: '#ffffff',
              cursor: 'pointer',
            }}
          >
            Coba Lagi
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          disabled={!isSuccess && !error}
          style={{
            padding: '8px 20px',
            fontSize: '12px',
            fontWeight: 600,
            borderRadius: '8px',
            border: '1px solid var(--border-subtle, #cbd5e1)',
            background: isSuccess ? '#16a34a' : 'var(--bg-elevated, #ffffff)',
            color: isSuccess ? '#ffffff' : 'var(--text-secondary, #475569)',
            cursor: (!isSuccess && !error) ? 'not-allowed' : 'pointer',
            opacity: (!isSuccess && !error) ? 0.5 : 1,
          }}
        >
          {isSuccess ? 'Tutup & Lihat Data' : 'Tutup'}
        </button>
      </div>
    </div>
  );
}
