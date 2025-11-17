const db = require('./db');

db.query('SHOW TABLES', (err, rows) => {
  if (err) {
    console.error('Erreur:', err);
    process.exit(1);
  }
  console.log('Tables:', rows);
  process.exit(0);
});
