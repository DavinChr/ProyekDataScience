require('dotenv').config();
const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const poolConfig = process.env.DATABASE_URL ? {
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
} : {
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME     || 'mbg_bandung',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
};

const pool = new Pool(poolConfig);
async function run() {
    const hashed = await bcrypt.hash('changepass123', 12);
    await pool.query(`INSERT INTO users (id_role, username, email, password, is_first_login) VALUES (2, 'dummy1', 'dummy1@test.com', $1, true) ON CONFLICT DO NOTHING`, [hashed]);
    await pool.end();
}
run();
