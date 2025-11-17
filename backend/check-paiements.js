const db = require('./db');

db.query('DESCRIBE paiements', (e, r) => {
  if (e) {
    console.error('ERROR:', e.message);
  } else {
    console.log('\nStructure table paiements:');
    r.forEach(row => {
      console.log(`  ${row.Field} (${row.Type}) ${row.Null === 'NO' ? 'NOT NULL' : ''} ${row.Key ? '[' + row.Key + ']' : ''}`);
    });
  }
  
  db.query('SELECT * FROM paiements LIMIT 3', (e2, r2) => {
    if (e2) {
      console.error('\nERROR fetching data:', e2.message);
    } else {
      console.log('\nPremiers paiements:', JSON.stringify(r2, null, 2));
    }
    db.end();
  });
});
