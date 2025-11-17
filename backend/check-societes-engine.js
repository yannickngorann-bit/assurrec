const db = require('./db');

db.query(`SHOW CREATE TABLE societes`, (err, rows) => {
  if (err) {
    console.error('❌ Erreur:', err);
    process.exit(1);
  }
  
  console.log('Structure de la table societes:');
  console.log(rows[0]['Create Table']);
  process.exit(0);
});
