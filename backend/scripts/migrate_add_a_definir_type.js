const db = require('../db');

async function migrate() {
  console.log('🔄 Ajout du type "A DEFINIR" à la table societes...\n');

  try {
    // Modifier le champ type pour ajouter 'A DEFINIR' à l'ENUM
    const query = `
      ALTER TABLE societes 
      MODIFY COLUMN type ENUM('SS','EPN','CORPORATE','TRESOR','IND','A DEFINIR')
    `;

    await new Promise((resolve, reject) => {
      db.query(query, (err, result) => {
        if (err) {
          // Ignorer l'erreur si le type existe déjà
          if (err.code === 'ER_DUP_FIELDNAME' || err.message.includes('Duplicate')) {
            console.log('⚠️  Le type "A DEFINIR" existe déjà');
            resolve();
          } else {
            reject(err);
          }
        } else {
          console.log('✓ Type "A DEFINIR" ajouté avec succès au champ type');
          resolve(result);
        }
      });
    });

    console.log('\n✅ Migration terminée avec succès');
    process.exit(0);
  } catch (error) {
    console.error('\n❌ Erreur lors de la migration:', error.message);
    process.exit(1);
  }
}

migrate();
