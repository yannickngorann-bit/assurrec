const db = require('../db');

async function migrate() {
  console.log('🔄 Ajout des champs type_paiement, banque, reference, numero_cheque à paiements_individuels...');
  
  const columns = [
    {
      name: 'type_paiement',
      definition: "VARCHAR(50) DEFAULT 'IND' COMMENT 'IND, BANQUE, REFERENCE, CHEQUE'",
      description: 'Type de paiement'
    },
    {
      name: 'banque',
      definition: "VARCHAR(255) NULL COMMENT 'Banque si type BANQUE ou CHEQUE'",
      description: 'Banque'
    },
    {
      name: 'reference',
      definition: "VARCHAR(255) NULL COMMENT 'Référence de paiement'",
      description: 'Référence'
    },
    {
      name: 'numero_cheque',
      definition: "VARCHAR(100) NULL COMMENT 'Numéro de chèque si type CHEQUE'",
      description: 'Numéro de chèque'
    }
  ];

  for (const col of columns) {
    try {
      const sql = `ALTER TABLE paiements_individuels ADD COLUMN ${col.name} ${col.definition}`;
      await new Promise((resolve, reject) => {
        db.query(sql, (err, result) => {
          if (err) {
            if (err.code === 'ER_DUP_FIELDNAME') {
              console.log(`⚠️  Colonne ${col.name} existe déjà`);
              resolve();
            } else {
              reject(err);
            }
          } else {
            console.log(`✓ Colonne ${col.name} ajoutée avec succès`);
            resolve(result);
          }
        });
      });
    } catch (error) {
      console.error(`❌ Erreur ajout colonne ${col.name}:`, error.message);
      throw error;
    }
  }

  console.log('✅ Migration terminée avec succès');
  process.exit(0);
}

migrate().catch(err => {
  console.error('❌ Erreur migration:', err);
  process.exit(1);
});
