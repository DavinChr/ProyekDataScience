/**
 * @file seed-initial-data.js
 * @description Seeder data awal untuk SPPG, Sekolah, Laporan Menu Harian, dan Checklist Kelayakan BGN.
 * Menyediakan data komprehensif saat database baru/kosong di Docker.
 */

require('dotenv').config();
const { Pool } = require('pg');

const poolConfig = process.env.DATABASE_URL
  ? { connectionString: process.env.DATABASE_URL }
  : {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      database: process.env.DB_NAME || 'mbg_bandung',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
    };

const pool = new Pool(poolConfig);

const SAMPLE_SPPGS = [
  {
    nama: 'SPPG 01 Rancasari',
    nama_kepala: 'H. Asep Supriatna, S.T.',
    nama_yayasan: 'Yayasan Gizi Berkah Utama',
    alamat: 'Jl. Ciwastra No. 128, Mekarjaya, Kec. Rancasari',
    latitude: -6.9538,
    longitude: 107.6682,
    waktu_masak: '03:00:00',
    waktu_mulai_distribusi: '07:30:00',
    waktu_selesai_distribusi: '09:00:00',
  },
  {
    nama: 'SPPG 02 Coblong Mandiri',
    nama_kepala: 'Dra. Hj. Nunung Nurjanah',
    nama_yayasan: 'Yayasan Insan Sehat Harapan',
    alamat: 'Jl. Cisitu Lama No. 45, Dago, Kec. Coblong',
    latitude: -6.8835,
    longitude: 107.6162,
    waktu_masak: '03:30:00',
    waktu_mulai_distribusi: '07:45:00',
    waktu_selesai_distribusi: '09:15:00',
  },
  {
    nama: 'SPPG 03 Sukasari Peduli Gizi',
    nama_kepala: 'Ir. Bambang Trihatmodjo',
    nama_yayasan: 'Yayasan Generasi Emas Pasundan',
    alamat: 'Jl. Gegerkalong Hilir No. 89, Sarijadi, Kec. Sukasari',
    latitude: -6.8712,
    longitude: 107.5873,
    waktu_masak: '03:00:00',
    waktu_mulai_distribusi: '07:30:00',
    waktu_selesai_distribusi: '09:00:00',
  },
  {
    nama: 'SPPG 04 Buahbatu Pratama',
    nama_kepala: 'Siti Rohayati, S.Gz.',
    nama_yayasan: 'Yayasan Makanan Sehat Nusantara',
    alamat: 'Jl. Margacinta No. 112, Cijaura, Kec. Buahbatu',
    latitude: -6.9621,
    longitude: 107.6514,
    waktu_masak: '03:15:00',
    waktu_mulai_distribusi: '07:45:00',
    waktu_selesai_distribusi: '09:00:00',
  },
  {
    nama: 'SPPG 05 Cibiru Sejahtera',
    nama_kepala: 'Dedi Kurniawan, S.Pd.',
    nama_yayasan: 'Yayasan Berkah Pelita Bangsa',
    alamat: 'Jl. Manisi No. 67, Cipadung, Kec. Cibiru',
    latitude: -6.9248,
    longitude: 107.7169,
    waktu_masak: '03:00:00',
    waktu_mulai_distribusi: '07:30:00',
    waktu_selesai_distribusi: '09:00:00',
  },
];

async function seed() {
  const client = await pool.connect();
  console.log('🌱 Memulai seeding data SPPG, Sekolah, Menu Harian, dan Checklist BGN...');

  try {
    await client.query('BEGIN');

    // 1. Cek apakah SPPG sudah ada
    const sppgCountRes = await client.query('SELECT COUNT(*) FROM sppg');
    let sppgIds = [];

    if (parseInt(sppgCountRes.rows[0].count, 10) === 0) {
      console.log('Membuat data master SPPG...');
      for (const s of SAMPLE_SPPGS) {
        const ins = await client.query(
          `INSERT INTO sppg (
            nama, nama_kepala, nama_yayasan, alamat, latitude, longitude,
            waktu_masak, waktu_mulai_distribusi, waktu_selesai_distribusi, isactive
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE)
          RETURNING id_sppg`,
          [
            s.nama,
            s.nama_kepala,
            s.nama_yayasan,
            s.alamat,
            s.latitude,
            s.longitude,
            s.waktu_masak,
            s.waktu_mulai_distribusi,
            s.waktu_selesai_distribusi,
          ]
        );
        sppgIds.push(ins.rows[0].id_sppg);
      }
      console.log(`Berhasil membuat ${sppgIds.length} data SPPG.`);
    } else {
      const existing = await client.query('SELECT id_sppg FROM sppg ORDER BY id_sppg LIMIT 5');
      sppgIds = existing.rows.map((r) => r.id_sppg);
      console.log(`Ditemukan ${sppgIds.length} SPPG yang sudah ada di database.`);
    }

    // 2. Cek apakah Sasaran (Sekolah) sudah ada
    const sasaranCountRes = await client.query('SELECT COUNT(*) FROM sasaran');
    if (parseInt(sasaranCountRes.rows[0].count, 10) === 0 && sppgIds.length > 0) {
      console.log('Membuat data master Sasaran (Sekolah)...');
      const sampleSchools = [
        { nama: 'SDN 120 Rancasari', alamat: 'Jl. Ciwastra No. 140', porsi: 450, sppgIdx: 0, lat: -6.9542, lng: 107.6689 },
        { nama: 'SMPN 48 Bandung', alamat: 'Jl. Bunga Melati No. 10', porsi: 680, sppgIdx: 0, lat: -6.9529, lng: 107.6675 },
        { nama: 'SDN 035 Soka Coblong', alamat: 'Jl. Cisitu Lama No. 20', porsi: 520, sppgIdx: 1, lat: -6.8841, lng: 107.6155 },
        { nama: 'SMPN 1 Bandung', alamat: 'Jl. Kesatriaan No. 12', porsi: 750, sppgIdx: 1, lat: -6.8828, lng: 107.6171 },
        { nama: 'SDN 184 Sarijadi', alamat: 'Jl. Sarijadi Blok 8', porsi: 490, sppgIdx: 2, lat: -6.8719, lng: 107.5865 },
        { nama: 'SMPN 26 Bandung', alamat: 'Jl. Sukasari III No. 5', porsi: 610, sppgIdx: 2, lat: -6.8705, lng: 107.5881 },
      ];

      for (const sc of sampleSchools) {
        const assignedSppgId = sppgIds[sc.sppgIdx % sppgIds.length];
        await client.query(
          `INSERT INTO sasaran (
            id_sppg, nama, alamat, latitude, longitude, jumlahporsi, isactive
          ) VALUES ($1, $2, $3, $4, $5, $6, TRUE)`,
          [assignedSppgId, sc.nama, sc.alamat, sc.lat, sc.lng, sc.porsi]
        );
      }
      console.log(`Berhasil membuat ${sampleSchools.length} data Sekolah.`);
    }

    // 3. Buat Laporan Menu MBG Hari Ini untuk setiap SPPG
    const today = new Date().toISOString().slice(0, 10);
    console.log(`Menyiapkan sampel laporan menu harian tanggal: ${today}...`);

    const menus = [
      {
        nama: 'Ayam Kecap Wijen & Sup Sayuran Segar',
        desc: 'Nasi pulen, paha ayam semur wijen manis gurih, sup wortel brokoli jamur kuping, tahu tempe bacem, semangka merah, dan susu UHT.',
        porsi: 1250,
        jam: '08:00:00',
      },
      {
        nama: 'Ikan Fillet Goreng Tepung & Sayur Lodeh Labu',
        desc: 'Nasi hangat, fillet nila krispi saus asam manis, sayur lodeh labu siam kacang panjang, bakwan jagung, jeruk manis, susu sapi murni.',
        porsi: 1400,
        jam: '08:15:00',
      },
      {
        nama: 'Rolade Daging Sapi & Capcay Kuah Gurih',
        desc: 'Nasi putih, rolade daging sapi saus tiram, capcay baso sayur warna-warni, perkedel tahu, pisang barangan, susu UHT.',
        porsi: 1100,
        jam: '07:45:00',
      },
      {
        nama: 'Ayam Goreng Lengkuas & Tumis Buncis Jagung',
        desc: 'Nasi pulen, ayam ungkep serundeng lengkuas, tumis buncis wortel jagung manis, tempe mendoan, melon hijau, susu UHT.',
        porsi: 1320,
        jam: '08:00:00',
      },
      {
        nama: 'Empal Daging Serundeng & Sayur Bening Bayam Jagung',
        desc: 'Nasi putih, empal gepuk empuk manis gurih, sayur bening bayam jagung manis, tahu goreng renyah, pepaya potong, susu UHT.',
        porsi: 1050,
        jam: '07:30:00',
      },
    ];

    for (let i = 0; i < sppgIds.length; i++) {
      const sppgId = sppgIds[i];
      const menu = menus[i % menus.length];

      await client.query(
        `INSERT INTO sppg_daily_reports (
          sppg_id, date, menu_name, menu_description, portions_sent, distribution_time, notes
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (sppg_id, date) DO UPDATE SET
          menu_name = EXCLUDED.menu_name,
          menu_description = EXCLUDED.menu_description,
          portions_sent = EXCLUDED.portions_sent,
          distribution_time = EXCLUDED.distribution_time`,
        [sppgId, today, menu.nama, menu.desc, menu.porsi, menu.jam, 'Didistribusikan tepat waktu ke seluruh sekolah sasaran.']
      );
    }
    console.log('Laporan menu harian berhasil diisi.');

    // 4. Buat Form Checklist Kelayakan Operasional BGN (14 Indikator)
    console.log('Menyiapkan sampel checklist kelayakan BGN 14 indikator...');
    for (let i = 0; i < sppgIds.length; i++) {
      const sppgId = sppgIds[i];
      const checklistPayload = {
        slhs_ada: true,
        slhs_tgl: '2028-12-31',
        halal_ada: true,
        halal_tgl: '2028-10-15',
        staff_kepala_ada: true,
        staff_gizi: 'gizi',
        staff_keuangan_ada: true,
        chef_hadir: true,
        chef_paklaring: true,
        air_minum: 'ro',
        air_masak: 'ro',
        chiller_ada: true,
        chiller_suhu_ok: true,
        freezer_ada: true,
        freezer_suhu_ok: true,
        kompor_ada_high_pressure: true,
        kompor_high_pressure_rasio_ok: true,
        wastafel_lokasi_count: 5,
        ipal_berfungsi: true,
        grease_trap_berfungsi: true,
        apar_tersedia_aktif: true,
        label_batas_waktu: true,
        label_larangan_bawa_pulang: true,
        luas_sesuai_pm: true,
        rak_stainless: true,
        palet_stainless: true,
        gudang_kering_basah_pisah: true,
        video_alur_tanpa_sekat_bocor: true,
        cctv_semua_titik_kritis: true,
        speedtest_ada: true,
      };

      await client.query(
        `INSERT INTO sppg_operational_checklist (
          sppg_id, total_score, fulfilled_count, total_indicators,
          recommendation, is_verified, verified_by, verified_at, checklist_data
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        ON CONFLICT (sppg_id) DO UPDATE SET
          total_score = EXCLUDED.total_score,
          fulfilled_count = EXCLUDED.fulfilled_count,
          recommendation = EXCLUDED.recommendation,
          is_verified = EXCLUDED.is_verified,
          verified_by = EXCLUDED.verified_by,
          verified_at = EXCLUDED.verified_at,
          checklist_data = EXCLUDED.checklist_data`,
        [
          sppgId,
          96.0,
          14,
          14,
          'Layak Dilanjutkan',
          true,
          'dr. Prima Yosephine Hutapea, M.K.M. (Satgas MBG)',
          today,
          JSON.stringify(checklistPayload),
        ]
      );
    }
    console.log('Checklist kelayakan BGN berhasil diisi.');

    await client.query('COMMIT');
    console.log('✅ Seeding berhasil selesai 100%!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Gagal menjalankan seeding:', err.message);
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
