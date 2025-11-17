const db = require('../db');

const SQL = `
ALTER TABLE paiements_individuels
ADD COLUMN date_enregistrement DATE NULL AFTER date_paiement;
`;

console.log('Migration: Ajout du champ date_enregistrement dans paiements_individuels...');

db.query(SQL, (err, result) => {
  if (err) {
    console.error('❌ Erreur migration:', err.message || err);
    process.exit(1);
  }
  console.log('✅ Champ date_enregistrement ajouté avec succès!');
  process.exit(0);
});
