// Skrip utilitas untuk mereset seluruh kata sandi pengguna di database
// menjadi password pengujian terstandar ('changepass123') dengan hashing bcrypt.
// Mengatur flag `is_first_login` menjadi true untuk akun operasional dan false untuk akun administrator.

require('dotenv').config();
const { Pool } = require('pg');
const bcrypt = require('bcrypt');

const poolConfig = process.env.DATABASE_URL ? {
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DB_CA_CERT
    ? { rejectUnauthorized: true, ca: process.env.DB_CA_CERT }
    : { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' }
} : {
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME     || 'mbg_bandung',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
};

const pool = new Pool(poolConfig);

// Menjalankan proses reset password massal.
// Akun admin dipersiapkan untuk pengujian langsung tanpa terhambat paksaan ganti password (is_first_login = false),
// sedangkan staf operasional/dummy diwajibkan mengganti password saat login pertama kali (is_first_login = true) untuk memvalidasi alur onboarding pengguna baru.

async function run() {
  if (process.env.NODE_ENV === 'production') {
    console.error('FATAL: Skrip reset password massal dilarang dijalankan pada environment production!');
    process.exit(1);
  }

  if (!process.argv.includes('--confirm-dev-reset')) {
    console.error('PERINGATAN: Skrip ini akan mereset seluruh password akun di database development.');
    console.error('Jalankan dengan flag eksplisit: node scripts/reset-passwords.js --confirm-dev-reset');
    process.exit(1);
  }

  const client = await pool.connect();
  console.log('MBG Bandung — Reset Password Pengguna Dimulai');

  try {
    const rawPassword = 'changepass123';
    console.log(`Membuat hash bcrypt untuk kata sandi default...`);
    const hashedPassword = await bcrypt.hash(rawPassword, 12);
    
    await client.query('BEGIN');

    // Mengambil seluruh data user aktif di sistem
    const res = await client.query('SELECT id_user, username, id_role FROM users WHERE datedeleted IS NULL');
    const users = res.rows;
    console.log(`Ditemukan ${users.length} pengguna aktif pada basis data.`);

    let resetCount = 0;
    
    for (const user of users) {
      const usernameLower = (user.username || '').toLowerCase();
      // Mengidentifikasi apakah pengguna berstatus administrator berdasarkan username atau id_role (1 = Super Admin, 2 = Admin)
      const isAdmin = usernameLower.includes('admin') || user.id_role === 1 || user.id_role === 2;
      
      // Jika bukan admin, wajibkan ganti password saat login pertama
      const isFirstLogin = !isAdmin;

      await client.query(
        'UPDATE users SET password = $1, is_first_login = $2 WHERE id_user = $3',
        [hashedPassword, isFirstLogin, user.id_user]
      );
      
      resetCount++;
      console.log(`User ${user.username} diperbarui (Admin: ${isAdmin}, is_first_login: ${isFirstLogin})`);
    }

    await client.query('COMMIT');
    console.log(`Berhasil mereset kata sandi untuk ${resetCount} pengguna.`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Proses reset kata sandi gagal:', err.message);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
