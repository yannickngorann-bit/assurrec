const mysql = require('mysql2');

(async () => {
  console.log('Migration : Ajout des colonnes banque, numero_police, nom_client, prime_annuelle à la table individuels...');
  const db = mysql.createConnection({ host: 'localhost', user: 'root', password: '', database: 'assurrec', port: 3307 });

  try {
    // Ajouter la colonne banque
    try {
      await db.promise().query(`
        ALTER TABLE individuels
        ADD COLUMN banque VARCHAR(255) NULL
      `);
      console.log('✓ Colonne banque ajoutée avec succès');
    } catch (err) {
      if (err.code === 'ER_DUP_FIELDNAME') {
        console.log('✓ Colonne banque existe déjà');
      } else {
        throw err;
      }
    }

    // Ajouter la colonne numero_police
    try {
      await db.promise().query(`
        ALTER TABLE individuels
        ADD COLUMN numero_police VARCHAR(100) NULL
      `);
      console.log('✓ Colonne numero_police ajoutée avec succès');
    } catch (err) {
      if (err.code === 'ER_DUP_FIELDNAME') {
        console.log('✓ Colonne numero_police existe déjà');
      } else {
        throw err;
      }
    }

    // Ajouter la colonne nom_client
    try {
      await db.promise().query(`
        ALTER TABLE individuels
        ADD COLUMN nom_client VARCHAR(255) NULL
      `);
      console.log('✓ Colonne nom_client ajoutée avec succès');
    } catch (err) {
      if (err.code === 'ER_DUP_FIELDNAME') {
        console.log('✓ Colonne nom_client existe déjà');
      } else {
        throw err;
      }
    }

    // Ajouter la colonne prime_annuelle
    try {
      await db.promise().query(`
        ALTER TABLE individuels
        ADD COLUMN prime_annuelle DECIMAL(10,2) NULL
      `);
      console.log('✓ Colonne prime_annuelle ajoutée avec succès');
    } catch (err) {
      if (err.code === 'ER_DUP_FIELDNAME') {
        console.log('✓ Colonne prime_annuelle existe déjà');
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
