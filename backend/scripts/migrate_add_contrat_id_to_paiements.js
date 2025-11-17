const db = require('../db');

async function migrate(){
  console.log('🔄 Migration: ajouter colonne contrat_id (nullable) à paiements si absente');
  try {
    const columns = await new Promise((resolve, reject) => {
      db.query('DESCRIBE paiements', (e, r) => e ? reject(e) : resolve(r));
    });
    const hasCol = columns.some(c => c.Field === 'contrat_id');
    if (hasCol) {
      console.log('✔️ Colonne contrat_id déjà présente, rien à faire');
      process.exit(0);
    }
    await new Promise((resolve, reject) => {
      db.query('ALTER TABLE paiements ADD COLUMN contrat_id INT NULL AFTER societe_id', (e, r) => e ? reject(e) : resolve(r));
    });
    await new Promise((resolve, reject) => {
      db.query('ALTER TABLE paiements ADD INDEX idx_paiements_contrat_id (contrat_id)', (e, r) => e ? reject(e) : resolve(r));
    });
    console.log('✅ Colonne contrat_id ajoutée avec succès');
    process.exit(0);
  } catch (err) {
    console.error('❌ Erreur migration:', err.message);
    process.exit(1);
  }
}

migrate();
