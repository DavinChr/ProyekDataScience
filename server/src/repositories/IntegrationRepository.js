// Repository khusus untuk External Integration API (Strictly READ-ONLY)
// Menjamin tidak ada data mutasi dan kolom sensitif SPPG (kontak/nama kepala) tidak diambil dalam SELECT

const pool = require('../database/connection');

// SPPG: Query eksplisit tanpa kolom sensitif (nama_kepala, email_kepala, nohp_kepala)
async function findAllSppg(aktif) {
  const conditions = ['s.datedeleted IS NULL'];
  const params = [];

  if (aktif === 'true' || aktif === true) {
    params.push(true);
    conditions.push(`s.isactive = $${params.length}`);
  } else if (aktif === 'false' || aktif === false) {
    params.push(false);
    conditions.push(`s.isactive = $${params.length}`);
  }

  const query = `
    SELECT
      s.id_sppg,
      s.nama,
      s.alamat,
      s.latitude,
      s.longitude,
      s.waktu_masak,
      s.waktu_mulai_distribusi,
      s.waktu_selesai_distribusi,
      s.isactive,
      s.nama_yayasan,
      s.datecreated,
      kel.nama AS kelurahan_nama,
      kec.nama AS kecamatan_nama
    FROM sppg s
    LEFT JOIN kelurahan kel ON s.id_kelurahan = kel.id_kelurahan
    LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
    WHERE ${conditions.join(' AND ')}
    ORDER BY s.nama
  `;

  const result = await pool.query(query, params);
  return result.rows;
}

// Sekolah: Query dari tabel sasaran (relasi ke SPPG hanya mengambil nama SPPG)
async function findAllSekolah(aktif, id_sppg) {
  const conditions = ['sa.datedeleted IS NULL'];
  const params = [];

  if (aktif === 'true' || aktif === true) {
    params.push(true);
    conditions.push(`sa.isactive = $${params.length}`);
  } else if (aktif === 'false' || aktif === false) {
    params.push(false);
    conditions.push(`sa.isactive = $${params.length}`);
  }

  if (id_sppg) {
    const sppgId = parseInt(id_sppg, 10);
    if (!isNaN(sppgId)) {
      params.push(sppgId);
      conditions.push(`sa.id_sppg = $${params.length}`);
    }
  }

  const query = `
    SELECT
      sa.id_sasaran,
      sa.nama,
      sa.alamat,
      sa.latitude,
      sa.longitude,
      sa.jumlahporsi,
      sa.tanggal_pemberian,
      sa.isactive,
      sa.datecreated,
      sa.id_sppg,
      sp.nama AS sppg_nama,
      kel.nama AS kelurahan_nama,
      kec.nama AS kecamatan_nama
    FROM sasaran sa
    LEFT JOIN sppg sp ON sa.id_sppg = sp.id_sppg
    LEFT JOIN kelurahan kel ON sa.id_kelurahan = kel.id_kelurahan
    LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
    WHERE ${conditions.join(' AND ')}
    ORDER BY sa.nama
  `;

  const result = await pool.query(query, params);
  return result.rows;
}

// Koperasi: Data koperasi aktif
async function findAllKoperasi(aktif) {
  const conditions = ['k.datedeleted IS NULL'];
  const params = [];

  if (aktif === 'true' || aktif === true) {
    params.push(true);
    conditions.push(`k.isactive = $${params.length}`);
  } else if (aktif === 'false' || aktif === false) {
    params.push(false);
    conditions.push(`k.isactive = $${params.length}`);
  }

  const query = `
    SELECT
      k.id_koperasi,
      k.nama,
      k.alamat,
      k.latitude,
      k.longitude,
      k.isactive,
      kel.nama AS kelurahan_nama,
      kec.nama AS kecamatan_nama
    FROM koperasi k
    LEFT JOIN kelurahan kel ON k.id_kelurahan = kel.id_kelurahan
    LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
    WHERE ${conditions.join(' AND ')}
    ORDER BY k.nama
  `;

  const result = await pool.query(query, params);
  return result.rows;
}

// Pasar: Data pasar aktif
async function findAllPasar(aktif) {
  const conditions = ['p.datedeleted IS NULL'];
  const params = [];

  if (aktif === 'true' || aktif === true) {
    params.push(true);
    conditions.push(`p.isactive = $${params.length}`);
  } else if (aktif === 'false' || aktif === false) {
    params.push(false);
    conditions.push(`p.isactive = $${params.length}`);
  }

  const query = `
    SELECT
      p.id_pasar,
      p.nama,
      p.alamat,
      p.latitude,
      p.longitude,
      p.isactive,
      kel.nama AS kelurahan_nama,
      kec.nama AS kecamatan_nama
    FROM pasar p
    LEFT JOIN kelurahan kel ON p.id_kelurahan = kel.id_kelurahan
    LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
    WHERE ${conditions.join(' AND ')}
    ORDER BY p.nama
  `;

  const result = await pool.query(query, params);
  return result.rows;
}

// Buruan SAE: Titik kebun beserta bahan baku / komoditas
async function findAllBuruanSae(aktif) {
  const conditions = ['b.datedeleted IS NULL'];
  const params = [];

  if (aktif === 'true' || aktif === true) {
    params.push(true);
    conditions.push(`b.isactive = $${params.length}`);
  } else if (aktif === 'false' || aktif === false) {
    params.push(false);
    conditions.push(`b.isactive = $${params.length}`);
  }

  const query = `
    SELECT
      b.id_buruan,
      b.nama,
      b.alamat,
      b.latitude,
      b.longitude,
      b.isactive,
      kel.nama AS kelurahan_nama,
      kec.nama AS kecamatan_nama,
      COALESCE(
        json_agg(
          json_build_object(
            'id_bahan', bb.id_bahan,
            'nama', bb.nama,
            'jenis', bb.jenis,
            'rata2produksi', bbb.rata2produksi,
            'is_kg', bbb.is_kg
          )
        ) FILTER (WHERE bb.id_bahan IS NOT NULL),
        '[]'
      ) AS bahan_baku
    FROM buruan_sae b
    LEFT JOIN kelurahan kel ON b.id_kelurahan = kel.id_kelurahan
    LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
    LEFT JOIN buruan_sae_bahan_baku bbb ON b.id_buruan = bbb.id_buruan
    LEFT JOIN bahan_baku bb ON bbb.id_bahan = bb.id_bahan
    WHERE ${conditions.join(' AND ')}
    GROUP BY b.id_buruan, kel.nama, kec.nama
    ORDER BY b.nama
  `;

  const result = await pool.query(query, params);
  return result.rows;
}

module.exports = {
  findAllSppg,
  findAllSekolah,
  findAllKoperasi,
  findAllPasar,
  findAllBuruanSae,
};
