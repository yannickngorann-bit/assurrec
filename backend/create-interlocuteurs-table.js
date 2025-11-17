const db = require('./db');

const sql = `
CREATE TABLE IF NOT EXISTS societe_interlocuteurs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  societe_id INT NOT NULL,
  nom VARCHAR(255) NOT NULL,
  contact VARCHAR(255),
  fonction VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_societe_id (societe_id)
) ENGINE=MyISAM;
`;

db.query(sql, (err) => {
  if (err) {
    console.error('❌ Erreur création table societe_interlocuteurs:', err);
    process.exit(1);
  }
  console.log('✅ Table societe_interlocuteurs créée avec succès');
  process.exit(0);
});
