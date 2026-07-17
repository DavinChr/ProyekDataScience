require('dotenv').config();
const pool = require('./src/database/connection');

pool.connect().then(async (client) => {
  const res = await client.query("SELECT table_name, column_name, data_type FROM information_schema.columns WHERE table_name LIKE '%buruan%' OR table_name LIKE '%komoditi%'");
  console.table(res.rows);
  client.release();
  pool.end();
});
