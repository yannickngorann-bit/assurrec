const db = require('./db');

db.query(`SHOW TABLES LIKE 'societe_interlocuteurs'`, (err, rows) => {
  if (err) {
    console.error('❌ Erreur:', err);
    process.exit(1);
  }
  
  if (rows.length === 0) {
    console.log('⚠️  Table societe_interlocuteurs n\'existe pas');
    process.exit(0);
  }
  
  console.log('✅ Table societe_interlocuteurs existe');
  
  // Vérifier la structure
  db.query(`DESCRIBE societe_interlocuteurs`, (err2, cols) => {
    if (err2) {
      console.error('❌ Erreur description:', err2);
      process.exit(1);
    }
    console.log('\nStructure de la table:');
    cols.forEach(col => {
      console.log(`  - ${col.Field} (${col.Type}) ${col.Null === 'YES' ? 'NULL' : 'NOT NULL'} ${col.Key ? col.Key : ''}`);
    });
    process.exit(0);
  });
});
