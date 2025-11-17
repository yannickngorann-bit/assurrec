const db = require('../db');

async function migrate(){
  console.log('🔄 Migration: ajouter colonne est_regularisation (BOOLEAN) à paiements');
  try {
    const columns = await new Promise((resolve, reject) => {
      db.query('DESCRIBE paiements', (e, r) => e ? reject(e) : resolve(r));
    });
    const hasCol = columns.some(c => c.Field === 'est_regularisation');
    if (hasCol) {
      console.log('✔️ Colonne est_regularisation déjà présente, rien à faire');
      process.exit(0);
    }
    await new Promise((resolve, reject) => {
      db.query('ALTER TABLE paiements ADD COLUMN est_regularisation BOOLEAN DEFAULT FALSE AFTER numero_cheque', (e, r) => e ? reject(e) : resolve(r));
    });
    console.log('✅ Colonne est_regularisation ajoutée avec succès');
    process.exit(0);
  } catch (err) {
    console.error('❌ Erreur migration:', err.message);
    process.exit(1);
  }
}

migrate();
