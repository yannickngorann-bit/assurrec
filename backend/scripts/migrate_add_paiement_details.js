const mysql = require('mysql2');

(async () => {
  console.log('Migration : Ajout des colonnes mode_paiement et date_reglement à la table paiements...');
  const db = mysql.createConnection({ host: 'localhost', user: 'root', password: '', database: 'assurrec' });

  try {
    // Ajouter la colonne mode_paiement
    try {
      await db.promise().query(`
        ALTER TABLE paiements
        ADD COLUMN mode_paiement ENUM('virement', 'espece', 'cheque') NULL DEFAULT 'virement'
      `);
      console.log('✓ Colonne mode_paiement ajoutée avec succès');
    } catch (err) {
      if (err.code === 'ER_DUP_FIELDNAME') {
        console.log('✓ Colonne mode_paiement existe déjà');
      } else {
        throw err;
      }
    }

    // Ajouter la colonne date_reglement
    try {
      await db.promise().query(`
        ALTER TABLE paiements
        ADD COLUMN date_reglement DATE NULL
      `);
      console.log('✓ Colonne date_reglement ajoutée avec succès');
    } catch (err) {
      if (err.code === 'ER_DUP_FIELDNAME') {
        console.log('✓ Colonne date_reglement existe déjà');
      } else {
        throw err;
      }
    }

    console.log('✅ Migration terminée avec succès');
  } catch (error) {
    console.error('❌ Erreur lors de la migration:', error);
    process.exit(1);
  } finally {
    db.end();
  }
})();
