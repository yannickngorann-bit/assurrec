const db = require('../db');

async function migrate() {
  console.log('🔄 Ajout du type "IND" dans le champ type de la table societes...');
  
  try {
    // Modifier l'ENUM pour ajouter 'IND'
    const sql = `ALTER TABLE societes MODIFY COLUMN type ENUM('SS','EPN','CORPORATE','TRESOR','IND')`;
    
    await new Promise((resolve, reject) => {
      db.query(sql, (err, result) => {
        if (err) {
          reject(err);
        } else {
          console.log('✓ Type "IND" ajouté avec succès au champ type');
          resolve(result);
        }
      });
    });

    console.log('✅ Migration terminée avec succès');
    process.exit(0);
  } catch (error) {
    console.error('❌ Erreur migration:', error.message);
    process.exit(1);
  }
}

migrate();
