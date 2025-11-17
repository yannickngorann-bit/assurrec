const db = require('./db');

db.query(`SHOW TABLES LIKE 'factures'`, (err, rows) => {
  if (err) {
    console.error('❌ Erreur:', err);
    process.exit(1);
  }
  
  if (rows.length === 0) {
    console.log('⚠️  Table factures n\'existe pas');
    process.exit(0);
  }
  
  console.log('✅ Table factures existe');
  
  // Vérifier la structure
  db.query(`DESCRIBE factures`, (err2, cols) => {
    if (err2) {
      console.error('❌ Erreur description:', err2);
      process.exit(1);
    }
    console.log('\nStructure de la table factures:');
    cols.forEach(col => {
      console.log(`  - ${col.Field} (${col.Type}) ${col.Null === 'YES' ? 'NULL' : 'NOT NULL'} ${col.Key ? col.Key : ''} ${col.Default !== null ? `DEFAULT ${col.Default}` : ''}`);
    });
    
    // Compter les factures
    db.query('SELECT COUNT(*) as total FROM factures', (err3, count) => {
      if (err3) {
        console.error('❌ Erreur comptage:', err3);
      } else {
        console.log(`\n📊 Nombre de factures: ${count[0].total}`);
      }
      process.exit(0);
    });
  });
});
