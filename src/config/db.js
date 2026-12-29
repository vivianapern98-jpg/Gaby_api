const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

pool.on('error', function (err) {
  console.error('Error inesperado en el pool de PostgreSQL:', err);
});

module.exports = pool;
