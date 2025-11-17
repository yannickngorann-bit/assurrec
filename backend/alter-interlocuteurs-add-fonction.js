const db = require('./db');

const column = 'fonction';
const definition = 'VARCHAR(100)';

function run(){
  db.query('SHOW COLUMNS FROM societe_interlocuteurs', (err, rows) => {
    if (err) { console.error('❌ Erreur lecture colonnes:', err); process.exit(1); }
    const exists = rows.some(r => r.Field === column);
    if (exists){
      console.log('✅ Colonne fonction déjà présente');
      process.exit(0);
    }
    db.query(`ALTER TABLE societe_interlocuteurs ADD COLUMN ${column} ${definition}`, (err2) => {
      if (err2){ console.error('❌ Erreur ajout colonne fonction:', err2); process.exit(1); }
      console.log('✅ Colonne fonction ajoutée');
      process.exit(0);
    });
  });
}

run();
