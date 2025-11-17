const db = require('./db');
console.log('📋 Structure de la table factures:\n');

db.query('DESCRIBE factures', (err, rows) => {
  if (err) {
    console.error('❌ Erreur DESCRIBE factures:', err.message);
  } else {
    console.table(rows);
  }
  db.query('SELECT * FROM factures ORDER BY id DESC LIMIT 5', (e2, r2) => {
    if (e2) {
      console.error('❌ Erreur SELECT factures:', e2.message);
    } else {
      console.log('\n🧾 Extrait dernières lignes factures:');
      console.table(r2);
    }
    process.exit(0);
  });
});
