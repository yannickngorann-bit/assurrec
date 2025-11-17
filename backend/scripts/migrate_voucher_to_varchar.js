const db = require('../db');

async function migrate() {
  console.log('🔄 Modification du champ Voucher pour accepter "XXX"...');
  
  try {
    // Modifier le type de Voucher de INT vers VARCHAR pour accepter 'XXX'
    const sql = `ALTER TABLE societes MODIFY COLUMN Voucher VARCHAR(50) NOT NULL`;
    
    await new Promise((resolve, reject) => {
      db.query(sql, (err, result) => {
        if (err) {
          reject(err);
        } else {
          console.log('✓ Colonne Voucher modifiée en VARCHAR(50) avec succès');
          resolve(result);
        }
      });
    });

    console.log('✅ Migration terminée avec succès');
    console.log('ℹ️  Le champ Voucher accepte maintenant des nombres ou le code "XXX"');
    process.exit(0);
  } catch (error) {
    console.error('❌ Erreur migration:', error.message);
    process.exit(1);
  }
}

migrate();
