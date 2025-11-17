const db = require('./db');
console.log('📋 Structure de la table paiements:\n');

// Décrire
db.query('DESCRIBE paiements', (err, rows) => {
  if (err) {
    console.error('❌ Erreur DESCRIBE paiements:', err.message);
  } else {
    console.table(rows);
  }
  // Quelques lignes
  db.query('SELECT * FROM paiements ORDER BY id DESC LIMIT 5', (e2, r2) => {
    if (e2) {
      console.error('❌ Erreur SELECT paiements:', e2.message);
    } else {
      console.log('\n🧾 Extrait dernières lignes paiements:');
      console.table(r2);
    }
    process.exit(0);
  });
});
