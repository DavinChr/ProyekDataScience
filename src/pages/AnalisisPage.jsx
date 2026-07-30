/**
 * AnalisisPage.jsx
 * ─────────────────────────────────────────────────────────────────────────────
 * 3 Analisis Lanjutan yang 100% dihitung dari data DB (live, otomatis update):
 *
 *  Tab 1 – Blank Spot   : Kecamatan yang punya banyak sekolah tapi minim SPPG
 *  Tab 2 – Overload      : SPPG yang beban siswanya melebihi batas aman
 *  Tab 3 – Rute Kritis   : Pasangan SPPG→Sekolah dengan jarak terjauh (outlier rute)
 */

import React, { useMemo, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, ReferenceLine,
} from 'recharts';
import { useDataWarehouse } from '../context/DataWarehouse';

// ── Recharts tooltip style ─────────────────────────────────────────────────
const TT = {
  contentStyle: {
    background: 'var(--bg-surface)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 12, fontSize: 11,
    color: 'var(--text-primary)',
  },
  labelStyle: { color: 'var(--accent-blue)' },
  itemStyle: { color: 'var(--text-primary)' },
};

// ── Util ───────────────────────────────────────────────────────────────────
function Badge({ children, color }) {
  return (
    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black"
      style={{ background: `${color}22`, color, border: `1px solid ${color}44` }}>
      {children}
    </span>
  );
}

function SectionCard({ title, subtitle, children }) {
  return (
    <div className="glass-card rounded-2xl p-6">
      <h3 className="text-sm font-bold mb-1" style={{ color: 'var(--text-primary)' }}>{title}</h3>
      {subtitle && <p className="text-xs mb-5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>{subtitle}</p>}
      {children}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// TAB 1 — BLANK SPOT
// Mengidentifikasi Kecamatan dengan banyak sekolah/porsi tapi sedikit SPPG.
// ══════════════════════════════════════════════════════════════════════════════
function BlankSpotTab({ relationsData, sppgData }) {
  // Hitung jumlah sekolah & porsi per kecamatan (dari relationsData = DB)
  const kecamatanSekolah = useMemo(() => {
    const map = {};
    relationsData.filter(r => r.isActive).forEach(r => {
      if (!r.kecamatan) return;
      if (!map[r.kecamatan]) map[r.kecamatan] = { kecamatan: r.kecamatan, sekolah: new Set(), porsi: 0 };
      map[r.kecamatan].sekolah.add(r.namaSekolah);
      map[r.kecamatan].porsi += r.jumlahSiswa;
    });
    return map;
  }, [relationsData]);

  // Hitung jumlah SPPG aktif per kecamatan (dari sppgData = DB)
  const kecamatanSPPG = useMemo(() => {
    const map = {};
    sppgData.filter(s => s.isActive !== false).forEach(s => {
      if (!s.kecamatan) return;
      map[s.kecamatan] = (map[s.kecamatan] || 0) + 1;
    });
    return map;
  }, [sppgData]);

  // Gabungkan dan hitung rasio
  const blankSpotData = useMemo(() => {
    return Object.entries(kecamatanSekolah)
      .map(([kec, d]) => ({
        kecamatan: kec,
        jumlahSekolah: d.sekolah.size,
        totalPorsi: d.porsi,
        jumlahSPPG: kecamatanSPPG[kec] || 0,
        rasio: d.sekolah.size / Math.max(kecamatanSPPG[kec] || 0, 1),
        severity: kecamatanSPPG[kec] > 0 ? 'partial' : 'blank',
      }))
      .sort((a, b) => b.rasio - a.rasio);
  }, [kecamatanSekolah, kecamatanSPPG]);

  const chartData = blankSpotData.slice(0, 15).map(d => ({
    name: d.kecamatan.length > 12 ? d.kecamatan.substring(0, 11) + '…' : d.kecamatan,
    fullName: d.kecamatan,
    sekolah: d.jumlahSekolah,
    sppg: d.jumlahSPPG,
    rasio: +d.rasio.toFixed(1),
  }));

  const blankCount = blankSpotData.filter(d => d.jumlahSPPG === 0).length;
  const avgRasio = blankSpotData.length
    ? (blankSpotData.reduce((a, b) => a + b.rasio, 0) / blankSpotData.length).toFixed(1)
    : 0;

  return (
    <div className="space-y-6">
      {/* KPI cards */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Kecamatan', val: blankSpotData.length, color: 'var(--accent-blue)' },
          { label: 'Kecamatan Tanpa SPPG', val: blankCount, color: '#EF4444' },
          { label: 'Avg Sekolah / SPPG', val: avgRasio, color: '#F59E0B' },
        ].map(({ label, val, color }) => (
          <div key={label} className="glass-card rounded-2xl p-5">
            <p className="text-[9px] font-black uppercase tracking-widest mb-1" style={{ color: 'var(--text-muted)' }}>{label}</p>
            <p className="text-2xl font-bold" style={{ color }}>{val}</p>
          </div>
        ))}
      </div>

      <SectionCard
        title="Top 15 Kecamatan — Rasio Sekolah per SPPG"
        subtitle="Kecamatan dengan rasio tinggi mengindikasikan setiap SPPG harus melayani banyak sekolah sekaligus, yang dapat menyebabkan overload distribusi. Kecamatan tanpa SPPG sama sekali ditandai merah."
      >
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={chartData} margin={{ left: 0, right: 20, bottom: 40 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="name" tick={{ fill: '#9ca3af', fontSize: 9 }} angle={-35} textAnchor="end" interval={0} />
            <YAxis yAxisId="left" tick={{ fill: '#9ca3af', fontSize: 10 }} />
            <YAxis yAxisId="right" orientation="right" tick={{ fill: '#9ca3af', fontSize: 10 }} />
            <Tooltip {...TT} formatter={(v, name) => [v, name === 'sekolah' ? 'Jumlah Sekolah' : name === 'sppg' ? 'Jumlah SPPG' : 'Rasio']} labelFormatter={(l, p) => p?.[0]?.payload?.fullName || l} />
            <Bar yAxisId="left" dataKey="sekolah" name="sekolah" radius={[4, 4, 0, 0]}>
              {chartData.map((d, i) => <Cell key={i} fill={d.sppg === 0 ? '#EF4444' : d.rasio > 5 ? '#F59E0B' : '#60A5FA'} />)}
            </Bar>
            <Bar yAxisId="right" dataKey="sppg" name="sppg" fill="#34D399" opacity={0.6} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
        <div className="flex gap-4 mt-3 text-[10px]" style={{ color: 'var(--text-muted)' }}>
          <span><span className="inline-block w-3 h-3 rounded-sm bg-red-500 mr-1" />Tanpa SPPG</span>
          <span><span className="inline-block w-3 h-3 rounded-sm bg-amber-500 mr-1" />Rasio tinggi (&gt;5)</span>
          <span><span className="inline-block w-3 h-3 rounded-sm bg-blue-400 mr-1" />Normal</span>
          <span><span className="inline-block w-3 h-3 rounded-sm bg-emerald-400 mr-1" />Jumlah SPPG</span>
        </div>
      </SectionCard>

      <SectionCard title="Tabel Detail Blank Spot per Kecamatan">
        <div className="overflow-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                {['Kecamatan', 'Jumlah Sekolah', 'Total Porsi', 'Jumlah SPPG', 'Rasio Sek/SPPG', 'Status'].map(h => (
                  <th key={h} className="py-2 px-3 text-left text-[10px] uppercase tracking-wider font-black" style={{ color: 'var(--accent-blue)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {blankSpotData.map((d, i) => (
                <tr key={i} className="border-b hover:bg-white/5 transition-colors" style={{ borderColor: 'var(--border-subtle)' }}>
                  <td className="py-2.5 px-3 font-medium" style={{ color: 'var(--text-secondary)' }}>{d.kecamatan}</td>
                  <td className="py-2.5 px-3" style={{ color: 'var(--text-muted)' }}>{d.jumlahSekolah}</td>
                  <td className="py-2.5 px-3" style={{ color: 'var(--text-muted)' }}>{d.totalPorsi.toLocaleString('id-ID')}</td>
                  <td className="py-2.5 px-3 font-bold" style={{ color: d.jumlahSPPG === 0 ? '#EF4444' : 'var(--text-primary)' }}>{d.jumlahSPPG}</td>
                  <td className="py-2.5 px-3 font-bold" style={{ color: d.rasio > 5 ? '#F59E0B' : 'var(--text-muted)' }}>{d.rasio.toFixed(1)}×</td>
                  <td className="py-2.5 px-3">
                    {d.jumlahSPPG === 0
                      ? <Badge color="#EF4444">⚠ Tidak Ada SPPG</Badge>
                      : d.rasio > 5
                        ? <Badge color="#F59E0B">Berisiko Tinggi</Badge>
                        : <Badge color="#34D399">Normal</Badge>
                    }
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// TAB 2 — OVERLOAD SPPG
// Deteksi SPPG yang beban siswanya melebihi batas aman statistik (mean + 1.5σ).
// ══════════════════════════════════════════════════════════════════════════════
function OverloadTab({ sppgData, relationsData, sppgBebanMap }) {
  // Hitung statistik beban dari data DB
  const stats = useMemo(() => {
    const loads = Object.values(sppgBebanMap).filter(v => v > 0);
    if (!loads.length) return { mean: 0, std: 0, threshold: 0 };
    const mean = loads.reduce((a, b) => a + b, 0) / loads.length;
    const std = Math.sqrt(loads.reduce((s, v) => s + (v - mean) ** 2, 0) / loads.length);
    return { mean, std, threshold: mean + 1.5 * std };
  }, [sppgBebanMap]);

  // Gabungkan beban ke data SPPG
  const enrichedSPPG = useMemo(() => {
    return sppgData
      .filter(s => s.isActive !== false)
      .map(s => {
        const beban = sppgBebanMap[s.nama] || 0;
        const schools = relationsData.filter(r => r.namaSPPG === s.nama && r.isActive);
        return {
          ...s,
          beban,
          jumlahSekolah: schools.length,
          severity: beban > stats.threshold
            ? 'critical'
            : beban > stats.mean
              ? 'warning'
              : 'normal',
        };
      })
      .sort((a, b) => b.beban - a.beban);
  }, [sppgData, sppgBebanMap, relationsData, stats]);

  const overloaded = enrichedSPPG.filter(s => s.severity === 'critical');
  const warning = enrichedSPPG.filter(s => s.severity === 'warning');

  const chartData = enrichedSPPG.slice(0, 20).map(s => ({
    name: s.nama.replace('SPPG Kota Bandung ', '').replace('Kecamatan ', 'Kec. '),
    fullName: s.nama,
    beban: s.beban,
    kecamatan: s.kecamatan,
    severity: s.severity,
  }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Total SPPG Aktif', val: enrichedSPPG.length, color: 'var(--accent-blue)' },
          { label: '⚠ Kritis (>threshold)', val: overloaded.length, color: '#EF4444' },
          { label: '▲ Waspada (>rata-rata)', val: warning.length, color: '#F59E0B' },
          { label: 'Threshold Beban', val: Math.round(stats.threshold).toLocaleString('id-ID'), color: '#A78BFA' },
        ].map(({ label, val, color }) => (
          <div key={label} className="glass-card rounded-2xl p-5">
            <p className="text-[9px] font-black uppercase tracking-widest mb-1" style={{ color: 'var(--text-muted)' }}>{label}</p>
            <p className="text-xl font-bold" style={{ color }}>{val}</p>
          </div>
        ))}
      </div>

      <SectionCard
        title="Distribusi Beban Siswa per SPPG (Top 20)"
        subtitle={`Garis merah putus-putus = threshold kritis (${Math.round(stats.threshold).toLocaleString('id-ID')} porsi = rata-rata + 1.5σ). SPPG di atas garis ini berisiko tidak mampu menyelesaikan distribusi tepat waktu.`}
      >
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData} margin={{ left: 0, right: 10, bottom: 60 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="name" tick={{ fill: '#9ca3af', fontSize: 8 }} angle={-40} textAnchor="end" interval={0} />
            <YAxis tick={{ fill: '#9ca3af', fontSize: 10 }} />
            <Tooltip {...TT}
              formatter={(v) => [v.toLocaleString('id-ID'), 'Porsi/Siswa']}
              labelFormatter={(l, p) => p?.[0]?.payload?.fullName || l}
            />
            <ReferenceLine y={stats.threshold} stroke="#EF4444" strokeDasharray="5 3"
              label={{ value: 'Threshold Kritis', fill: '#EF4444', fontSize: 9, position: 'insideTopRight' }} />
            <ReferenceLine y={stats.mean} stroke="#F59E0B" strokeDasharray="3 3"
              label={{ value: 'Rata-rata', fill: '#F59E0B', fontSize: 9, position: 'insideTopRight' }} />
            <Bar dataKey="beban" name="Beban Siswa" radius={[4, 4, 0, 0]}>
              {chartData.map((d, i) => (
                <Cell key={i} fill={d.severity === 'critical' ? '#EF4444' : d.severity === 'warning' ? '#F59E0B' : '#60A5FA'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </SectionCard>

      {overloaded.length > 0 && (
        <SectionCard title="🚨 SPPG Kritis — Tindakan Diperlukan"
          subtitle="SPPG berikut memiliki beban siswa yang melebihi batas aman. Pertimbangkan redistribusi sekolah ke SPPG lain atau pembukaan SPPG baru di kecamatan tersebut.">
          <div className="space-y-3">
            {overloaded.map((s, i) => (
              <div key={i} className="flex items-center justify-between px-4 py-3 rounded-xl"
                style={{ background: 'rgba(239,68,68,0.07)', border: '1px solid rgba(239,68,68,0.25)' }}>
                <div>
                  <p className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>{s.nama.replace('SPPG Kota Bandung ', '')}</p>
                  <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-muted)' }}>{s.kecamatan} · {s.jumlahSekolah} sekolah</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-black" style={{ color: '#EF4444' }}>{s.beban.toLocaleString('id-ID')}</p>
                  <p className="text-[9px]" style={{ color: 'var(--text-muted)' }}>+{Math.round(s.beban - stats.threshold).toLocaleString('id-ID')} dari threshold</p>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      <SectionCard title="Tabel Lengkap Status Beban SPPG">
        <div className="overflow-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                {['SPPG', 'Kecamatan', 'Sekolah', 'Beban Siswa', 'vs Threshold', 'Status'].map(h => (
                  <th key={h} className="py-2 px-3 text-left text-[10px] uppercase tracking-wider font-black" style={{ color: 'var(--accent-blue)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {enrichedSPPG.map((s, i) => {
                const diff = s.beban - stats.threshold;
                return (
                  <tr key={i} className="border-b hover:bg-white/5 transition-colors" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="py-2.5 px-3 max-w-[180px] truncate font-medium" style={{ color: 'var(--text-secondary)' }}>{s.nama.replace('SPPG Kota Bandung ', '')}</td>
                    <td className="py-2.5 px-3" style={{ color: 'var(--text-muted)' }}>{s.kecamatan}</td>
                    <td className="py-2.5 px-3" style={{ color: 'var(--text-muted)' }}>{s.jumlahSekolah}</td>
                    <td className="py-2.5 px-3 font-bold" style={{ color: s.severity === 'critical' ? '#EF4444' : s.severity === 'warning' ? '#F59E0B' : 'var(--accent-blue)' }}>
                      {s.beban.toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 px-3 font-medium" style={{ color: diff > 0 ? '#EF4444' : '#34D399' }}>
                      {diff > 0 ? '+' : ''}{Math.round(diff).toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 px-3">
                      {s.severity === 'critical' ? <Badge color="#EF4444">🚨 Kritis</Badge>
                        : s.severity === 'warning' ? <Badge color="#F59E0B">⚠ Waspada</Badge>
                          : <Badge color="#34D399">✓ Normal</Badge>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// TAB 3 — RUTE KRITIS
// Menemukan rute pengantaran (SPPG→Sekolah) dengan jarak terjauh dari data DB.
// Jarak dihitung real-time menggunakan formula Haversine (sama dengan backend).
// ══════════════════════════════════════════════════════════════════════════════
function RuteKritisTab({ relationsData, kpis }) {
  const [search, setSearch] = useState('');

  const { threshold, mean } = useMemo(() => ({
    mean: kpis.avgJarakKm || 0,
    threshold: kpis.outlierThreshold || 0,
  }), [kpis]);

  // Statistik per SPPG: max jarak, total sekolah, total porsi
  const sppgRouteStats = useMemo(() => {
    const map = {};
    relationsData.filter(r => r.isActive).forEach(r => {
      if (!map[r.namaSPPG]) {
        map[r.namaSPPG] = {
          namaSPPG: r.namaSPPG,
          kecamatan: r.kecamatan,
          routes: [],
          totalPorsi: 0,
        };
      }
      map[r.namaSPPG].routes.push({ sekolah: r.namaSekolah, jarak: r.jarakRuteKm, porsi: r.jumlahSiswa });
      map[r.namaSPPG].totalPorsi += r.jumlahSiswa;
    });

    return Object.values(map).map(s => {
      const jarakArr = s.routes.map(r => r.jarak).filter(v => v > 0);
      const maxJarak = jarakArr.length ? Math.max(...jarakArr) : 0;
      const avgJarak = jarakArr.length ? jarakArr.reduce((a, b) => a + b, 0) / jarakArr.length : 0;
      const farthestRoute = s.routes.sort((a, b) => b.jarak - a.jarak)[0];
      return {
        ...s,
        jumlahSekolah: s.routes.length,
        maxJarak,
        avgJarak,
        farthestSekolah: farthestRoute?.sekolah || '—',
        farthestPorsi: farthestRoute?.porsi || 0,
        severity: maxJarak > threshold ? 'critical' : maxJarak > mean ? 'warning' : 'normal',
      };
    }).sort((a, b) => b.maxJarak - a.maxJarak);
  }, [relationsData, threshold, mean]);

  // Rute individual terjauh (top 20)
  const topRoutes = useMemo(() => {
    return relationsData
      .filter(r => r.isActive && r.jarakRuteKm > 0)
      .sort((a, b) => b.jarakRuteKm - a.jarakRuteKm)
      .slice(0, 30)
      .filter(r => {
        const q = search.toLowerCase();
        return !q || r.namaSekolah.toLowerCase().includes(q) || r.namaSPPG.toLowerCase().includes(q) || r.kecamatan.toLowerCase().includes(q);
      });
  }, [relationsData, search]);

  const criticalCount = sppgRouteStats.filter(s => s.severity === 'critical').length;

  const chartData = sppgRouteStats.slice(0, 15).map(s => ({
    name: s.namaSPPG.replace('SPPG Kota Bandung ', '').replace('Kecamatan ', 'Kec. '),
    fullName: s.namaSPPG,
    maxJarak: +s.maxJarak.toFixed(2),
    avgJarak: +s.avgJarak.toFixed(2),
    kecamatan: s.kecamatan,
    severity: s.severity,
  }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Avg Jarak Rute (km)', val: mean.toFixed(2), color: 'var(--accent-blue)' },
          { label: 'Threshold Outlier (km)', val: threshold.toFixed(2), color: '#A78BFA' },
          { label: 'SPPG dgn Rute Kritis', val: criticalCount, color: '#EF4444' },
        ].map(({ label, val, color }) => (
          <div key={label} className="glass-card rounded-2xl p-5">
            <p className="text-[9px] font-black uppercase tracking-widest mb-1" style={{ color: 'var(--text-muted)' }}>{label}</p>
            <p className="text-2xl font-bold" style={{ color }}>{val}</p>
          </div>
        ))}
      </div>

      <SectionCard
        title="Jarak Rute Terjauh per SPPG (Top 15)"
        subtitle={`Membandingkan jarak maksimum dan rata-rata rute per SPPG. Garis merah = threshold outlier (${threshold.toFixed(2)} km). SPPG yang merah memiliki minimal 1 sekolah pada jarak tidak wajar.`}
      >
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData} margin={{ left: 0, right: 10, bottom: 60 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="name" tick={{ fill: '#9ca3af', fontSize: 8 }} angle={-40} textAnchor="end" interval={0} />
            <YAxis tick={{ fill: '#9ca3af', fontSize: 10 }} unit=" km" />
            <Tooltip {...TT}
              formatter={(v, name) => [`${v} km`, name === 'maxJarak' ? 'Jarak Maks.' : 'Jarak Rata-rata']}
              labelFormatter={(l, p) => p?.[0]?.payload?.fullName || l}
            />
            <ReferenceLine y={threshold} stroke="#EF4444" strokeDasharray="5 3"
              label={{ value: 'Threshold', fill: '#EF4444', fontSize: 9, position: 'insideTopRight' }} />
            <Bar dataKey="maxJarak" name="maxJarak" radius={[4, 4, 0, 0]}>
              {chartData.map((d, i) => <Cell key={i} fill={d.severity === 'critical' ? '#EF4444' : d.severity === 'warning' ? '#F59E0B' : '#60A5FA'} />)}
            </Bar>
            <Bar dataKey="avgJarak" name="avgJarak" fill="#34D399" opacity={0.5} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
        <div className="flex gap-4 mt-3 text-[10px]" style={{ color: 'var(--text-muted)' }}>
          <span><span className="inline-block w-3 h-3 rounded-sm bg-red-500 mr-1" />Jarak Maks. Kritis</span>
          <span><span className="inline-block w-3 h-3 rounded-sm bg-amber-500 mr-1" />Jarak Maks. Waspada</span>
          <span><span className="inline-block w-3 h-3 rounded-sm bg-blue-400 mr-1" />Jarak Maks. Normal</span>
          <span><span className="inline-block w-3 h-3 rounded-sm bg-emerald-400 mr-1" />Jarak Rata-rata</span>
        </div>
      </SectionCard>

      <SectionCard title="30 Rute Individual Terjauh (SPPG → Sekolah)">
        <div className="mb-4">
          <input
            type="text" placeholder="🔍 Cari SPPG, Sekolah, atau Kecamatan..."
            value={search} onChange={e => setSearch(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs w-full md:w-72"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
          />
        </div>
        <div className="overflow-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                {['#', 'Sekolah', 'SPPG', 'Kecamatan', 'Jarak (km)', 'Porsi', 'Status'].map(h => (
                  <th key={h} className="py-2 px-3 text-left text-[10px] uppercase tracking-wider font-black" style={{ color: 'var(--accent-blue)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {topRoutes.map((r, i) => {
                const sev = r.jarakRuteKm > threshold ? 'critical' : r.jarakRuteKm > mean ? 'warning' : 'normal';
                return (
                  <tr key={i} className="border-b hover:bg-white/5 transition-colors" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="py-2.5 px-3" style={{ color: 'var(--text-muted)' }}>{i + 1}</td>
                    <td className="py-2.5 px-3 max-w-[160px] truncate font-medium" style={{ color: 'var(--text-secondary)' }}>{r.namaSekolah}</td>
                    <td className="py-2.5 px-3 max-w-[140px] truncate" style={{ color: 'var(--text-muted)' }}>{r.namaSPPG.replace('SPPG Kota Bandung ', '')}</td>
                    <td className="py-2.5 px-3" style={{ color: 'var(--text-muted)' }}>{r.kecamatan}</td>
                    <td className="py-2.5 px-3 font-bold" style={{ color: sev === 'critical' ? '#EF4444' : sev === 'warning' ? '#F59E0B' : 'var(--text-muted)' }}>
                      {r.jarakRuteKm.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3" style={{ color: 'var(--text-muted)' }}>{r.jumlahSiswa.toLocaleString('id-ID')}</td>
                    <td className="py-2.5 px-3">
                      {sev === 'critical' ? <Badge color="#EF4444">Outlier Jauh</Badge>
                        : sev === 'warning' ? <Badge color="#F59E0B">Di Atas Rata-rata</Badge>
                          : <Badge color="#34D399">Normal</Badge>}
                    </td>
                  </tr>
                );
              })}
              {topRoutes.length === 0 && (
                <tr><td colSpan={7} className="py-8 text-center" style={{ color: 'var(--text-muted)' }}>Tidak ada data cocok</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ══════════════════════════════════════════════════════════════════════════════
const TABS = [
  { id: 'blank', label: '🗺️ Blank Spot', desc: 'Kecamatan kekurangan SPPG' },
  { id: 'overload', label: '⚡ Overload SPPG', desc: 'Beban di atas batas aman' },
  { id: 'rute', label: '📍 Rute Kritis', desc: 'Rute pengantaran terjauh' },
];

export default function AnalisisPage() {
  const { relationsData, sppgData, sppgBebanMap, kpis, loading } = useDataWarehouse();
  const [activeTab, setActiveTab] = useState('blank');

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin mx-auto mb-3"
            style={{ borderColor: 'var(--accent-blue)', borderTopColor: 'transparent' }} />
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Menghitung analisis dari database...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-card rounded-2xl p-5 flex items-start justify-between">
        <div>
          <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>🔬 Analisis Lanjutan</h2>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            Seluruh analisis dihitung secara otomatis dari data database terkini — akan ikut berubah saat ada input data baru.
          </p>
        </div>
        <span className="px-3 py-1 rounded-full text-[10px] font-black" style={{ background: 'rgba(52,211,153,0.15)', color: '#34D399', border: '1px solid rgba(52,211,153,0.3)' }}>
          Live DB
        </span>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-2 flex-wrap">
        {TABS.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className="flex flex-col items-start px-5 py-3 rounded-2xl text-left transition-all"
            style={{
              background: activeTab === tab.id ? 'var(--accent-blue)' : 'var(--bg-elevated)',
              color: activeTab === tab.id ? '#fff' : 'var(--text-secondary)',
              border: `1px solid ${activeTab === tab.id ? 'var(--accent-blue)' : 'var(--border-subtle)'}`,
              minWidth: '170px',
            }}>
            <span className="text-sm font-bold">{tab.label}</span>
            <span className="text-[10px] mt-0.5 opacity-80">{tab.desc}</span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'blank' && <BlankSpotTab relationsData={relationsData} sppgData={sppgData} />}
      {activeTab === 'overload' && <OverloadTab sppgData={sppgData} relationsData={relationsData} sppgBebanMap={sppgBebanMap} />}
      {activeTab === 'rute' && <RuteKritisTab relationsData={relationsData} kpis={kpis} />}
    </div>
  );
}
