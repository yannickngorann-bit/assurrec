const db = require('../db');

const queries = [
  "ALTER TABLE paiements ADD COLUMN reference VARCHAR(20) NULL",
  "ALTER TABLE paiements ADD COLUMN banque VARCHAR(20) NULL",
];

function runQuery(sql){
  return new Promise((resolve) => {
    db.query(sql, (err, res) => {
      if (err) {
        // Si la colonne existe déjà, on ignore l'erreur de duplication
        const msg = err.sqlMessage || err.message || String(err);
        if (/Duplicate column name|ER_DUP_FIELDNAME/i.test(msg)) {
          console.log(`ℹ️  Ignoré (colonne existe déjà): ${sql}`);
          return resolve();
        }
        console.error('❌ Erreur SQL:', msg);
        return resolve();
      }
      console.log(`✅ OK: ${sql}`);
      resolve();
    });
  });
}

(async () => {
  console.log('🚀 Migration: ajout des colonnes reference, banque sur table paiements');
  for (const q of queries){
    // Exécuter séquentiellement
    // eslint-disable-next-line no-await-in-loop
    await runQuery(q);
  }
  console.log('🏁 Migration terminée');
  process.exit(0);
})();
