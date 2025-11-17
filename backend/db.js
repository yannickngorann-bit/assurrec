const mysql = require("mysql2");
const dotenv = require('dotenv');
const path = require('path');

// Charger le .env situé dans le même dossier que ce fichier (utile si on lance node depuis le parent)
dotenv.config({ path: path.join(__dirname, '.env') });

const DB_HOST = process.env.DB_HOST || '127.0.0.1';
const DB_PORT = process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 3306;
const DB_USER = process.env.DB_USER || 'root';
const DB_PASS = process.env.DB_PASS || '';
const DB_NAME = process.env.DB_NAME || 'assurrec';

const pool = mysql.createPool({
  host: DB_HOST,
  port: DB_PORT,
  user: DB_USER,
  password: DB_PASS,
  database: DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Tester la connexion au démarrage
pool.getConnection((err, connection) => {
  if (err) {
    console.error('❌ Erreur de connexion à MySQL:', err.message || err);
    return;
  }
  console.log(`✅ Connecté à MySQL ${DB_USER}@${DB_HOST}:${DB_PORT}/${DB_NAME}`);
  connection.release();
});

module.exports = pool;