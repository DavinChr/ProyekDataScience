/**
 * sync_from_supabase.js
 * Menarik seluruh data tabel dari Supabase dan memasukkannya ke database lokal PostgreSQL di Docker
 */

const { Pool } = require('pg');

const SUPABASE_URL = 'postgresql://postgres.ncygdbufrsfbjhrgboiv:mbgkotabandung@aws-0-ap-southeast-2.pooler.supabase.com:5432/postgres';

const LOCAL_URL = process.env.DATABASE_URL || {
  host: process.env.DB_HOST || 'db',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'mbg_bandung',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '8myq8qLxK5BbNQlKknU7lFliiw3th3Mi',
};

// Urutan tabel penting untuk menjaga Foreign Key constraints (tabel induk dulu, baru tabel anak)
const TABLES_ORDERED = [
  'roles',
  'users',
  'kecamatan',
  'kelurahan',
  'lokasi',
  'bahan_baku',
  'sertifikat',
  'tipe_kendaraan',
  'kendaraan',
  'koperasi',
  'pasar',
  'buruan_sae',
  'buruan_sae_bahan_baku',
  'sppg',
  'sppg_bahan_baku',
  'sppg_sertifikat',
  'sasaran',
  'log_sasaran',
  'log_sppg',
  'audit_logs',
  'import_logs',
  'api_keys',
  'token_blacklist',
  'system_backups'
];

async function sync() {
  console.log('--- MEMULAI SINKRONISASI DATA DARI SUPABASE ---');

  const supabasePool = new Pool({
    connectionString: SUPABASE_URL,
    ssl: { rejectUnauthorized: false }
  });

  const localPool = new Pool(
    typeof LOCAL_URL === 'string'
      ? { connectionString: LOCAL_URL, ssl: false }
      : LOCAL_URL
  );

  const localClient = await localPool.connect();

  try {
    // Nonaktifkan trigger dan constraint sementara agar proses insert aman
    await localClient.query("SET session_replication_role = 'replica';");

    for (const table of TABLES_ORDERED) {
      process.stdout.write(`Menyalin tabel [${table}]... `);

      // Cek apakah tabel ada di Supabase
      const checkRes = await supabasePool.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'public' AND table_name = $1
        );
      `, [table]);

      if (!checkRes.rows[0].exists) {
        console.log('LEWAT (tabel tidak ada di Supabase)');
        continue;
      }

      // Ambil data dari Supabase
      const dataRes = await supabasePool.query(`SELECT * FROM ${table}`);
      const rows = dataRes.rows;

      if (rows.length === 0) {
        console.log('0 data.');
        continue;
      }

      // Bersihkan data lama di tabel lokal
      await localClient.query(`TRUNCATE TABLE ${table} CASCADE;`);

      // Dapatkan daftar kolom
      const columns = Object.keys(rows[0]);
      const colNames = columns.map(c => `"${c}"`).join(', ');

      // Insert bertahap dalam batch (500 baris per batch)
      const batchSize = 500;
      for (let i = 0; i < rows.length; i += batchSize) {
        const batch = rows.slice(i, i + batchSize);
        const valuePlaceholders = [];
        const flatValues = [];

        batch.forEach((row, rIdx) => {
          const rowPlaceholders = columns.map((col, cIdx) => {
            flatValues.push(row[col]);
            return `$${flatValues.length}`;
          });
          valuePlaceholders.push(`(${rowPlaceholders.join(', ')})`);
        });

        const insertQuery = `INSERT INTO ${table} (${colNames}) VALUES ${valuePlaceholders.join(', ')};`;
        await localClient.query(insertQuery, flatValues);
      }

      console.log(`SUKSES (${rows.length} baris)`);

      // Sinkronisasi sequence ID jika ada
      try {
        await localClient.query(`
          DO $$
          DECLARE
            seq_record RECORD;
          BEGIN
            FOR seq_record IN 
              SELECT s.relname AS seq_name, a.attname AS col_name
              FROM pg_class s
              JOIN pg_depend d ON d.objid = s.oid
              JOIN pg_class t ON t.oid = d.refobjid
              JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = d.refobjsubid
              WHERE s.relkind = 'S' AND t.relname = '${table}'
            LOOP
              EXECUTE format('SELECT setval(%L, COALESCE((SELECT MAX(%I) FROM %I), 1))', seq_record.seq_name, seq_record.col_name, '${table}');
            END LOOP;
          END $$;
        `);
      } catch (seqErr) {
        // Abaikan jika tidak ada sequence
      }
    }

    // Kembalikan constraint ke normal
    await localClient.query("SET session_replication_role = 'origin';");
    console.log('--- SINKRONISASI DATA DARI SUPABASE SELESAI 100%! ---');
  } catch (err) {
    console.error('GALAT SINKRONISASI:', err.message);
  } finally {
    localClient.release();
    await localPool.end();
    await supabasePool.end();
  }
}

sync();
