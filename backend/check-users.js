const db = require('./db');

db.query(`SHOW TABLES LIKE 'utilisateurs'`, (err, rows) => {
  if (err) {
    console.error('❌ Erreur:', err);
    process.exit(1);
  }
  
  if (rows.length === 0) {
    console.log('⚠️  Table utilisateurs n\'existe pas');
    process.exit(0);
  }
  
  console.log('✅ Table utilisateurs existe');
  
  // Vérifier la structure
  db.query(`DESCRIBE utilisateurs`, (err2, cols) => {
    if (err2) {
      console.error('❌ Erreur description:', err2);
      process.exit(1);
    }
    console.log('\nStructure de la table:');
    cols.forEach(col => {
      console.log(`  - ${col.Field} (${col.Type}) ${col.Null === 'YES' ? 'NULL' : 'NOT NULL'}`);
    });
    
    // Lister les utilisateurs
    db.query('SELECT id, nom, role FROM utilisateurs', (err3, users) => {
      if (err3) {
        console.error('❌ Erreur lecture:', err3);
      } else {
        console.log(`\n👥 Utilisateurs dans la base:`);
        users.forEach(u => {
          console.log(`  - ID: ${u.id}, Nom: ${u.nom}, Role: ${u.role}`);
        });
      }
      process.exit(0);
    });
  });
});
