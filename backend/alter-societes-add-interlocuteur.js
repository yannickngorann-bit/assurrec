const db = require('./db');

// Script d'altération pour ajouter les colonnes interlocuteur si manquantes
const columnsToAdd = [
  { name: 'nomInterlo', def: 'VARCHAR(255)' },
  { name: 'contactInterlo', def: 'VARCHAR(255)' }
];

function checkAndAlter() {
  db.query('SHOW COLUMNS FROM societes', (err, rows) => {
    if (err) {
      console.error('❌ Erreur lecture colonnes:', err);
      process.exit(1);
    }
    const existing = rows.map(r => r.Field);
    const toCreate = columnsToAdd.filter(c => !existing.includes(c.name));
    if (toCreate.length === 0) {
      console.log('✅ Colonnes déjà présentes');
      process.exit(0);
    }
    const alters = toCreate.map(c => `ADD COLUMN ${c.name} ${c.def}`);
    const sql = `ALTER TABLE societes ${alters.join(', ')}`;
    db.query(sql, (err2) => {
      if (err2) {
        console.error('❌ Erreur ALTER TABLE:', err2);
        process.exit(1);
      }
      console.log('✅ Colonnes ajoutées:', toCreate.map(c => c.name).join(', '));
      process.exit(0);
    });
  });
}

checkAndAlter();
