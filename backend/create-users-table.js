const db = require('./db');

const createUsersTable = `
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'user') DEFAULT 'user',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)`;

console.log('📋 Création de la table users...');

db.query(createUsersTable, (err, result) => {
  if (err) {
    console.error('❌ Erreur:', err.message);
    process.exit(1);
  }
  console.log('✅ Table users créée avec succès !');
  process.exit(0);
});
