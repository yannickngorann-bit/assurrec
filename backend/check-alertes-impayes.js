const db = require('./db');

db.query('SHOW TABLES LIKE "alertes_impayes"', (e, r) => {
  if (e) { console.error(e); process.exit(1); }
  if (!r.length) { console.log('Table alertes_impayes absente'); process.exit(0); }
  db.query('SELECT COUNT(*) as total FROM alertes_impayes', (e2, r2) => {
    if (e2) { console.error(e2); process.exit(1); }
    console.log('Total alertes_impayes:', r2[0].total);
    db.query('SELECT * FROM alertes_impayes ORDER BY niveau DESC, days_overdue DESC, montant_du DESC LIMIT 5', (e3, r3) => {
      if (e3) { console.error(e3); process.exit(1); }
      console.log('Extrait:', JSON.stringify(r3, null, 2));
      process.exit(0);
    });
  });
});
