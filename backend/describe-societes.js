const db = require('./db');

db.query('SHOW COLUMNS FROM societes', (err, rows) => {
  if (err) {
    console.error('Erreur:', err);
    process.exit(1);
  }
  console.log('Colonnes de societes:', rows);
  process.exit(0);
});
