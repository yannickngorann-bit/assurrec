const db = require('../db').promise();

async function migrate() {
  console.log('Migration : Ajout de la colonne numero_cheque...');
  
  try {
    // Ajouter la colonne numero_cheque
    await db.query(`
      ALTER TABLE paiements 
      ADD COLUMN numero_cheque VARCHAR(50) NULL
    `);
    console.log('✓ Colonne numero_cheque ajoutée avec succès');
  } catch (err) {
    if (err.code === 'ER_DUP_FIELDNAME') {
      console.log('✓ Colonne numero_cheque existe déjà');
    } else {
      console.error('Erreur lors de l\'ajout de la colonne:', err);
      throw err;
    }
  }
  
  console.log('Migration terminée !');
  process.exit(0);
}

migrate().catch(err => {
  console.error('Erreur fatale:', err);
  process.exit(1);
});
