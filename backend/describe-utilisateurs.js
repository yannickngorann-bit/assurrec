const db = require('./db');

console.log('📋 Structure de la table utilisateurs:\n');

db.query('DESCRIBE utilisateurs', (err, rows) => {
  if (err) {
    console.error('❌ Erreur:', err.message);
    process.exit(1);
  }
  
  console.table(rows);
  process.exit(0);
});
