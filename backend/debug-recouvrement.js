const db = require('./db');

async function debugRecouvrement() {
  const year = 2025;
  const prevYear = year - 1;

  console.log(`\n=== DEBUG RECOUVREMENT ANNUEL ${year} ===\n`);

  // 1. Paiements décembre année précédente
  console.log(`1. Paiements Décembre ${prevYear}:`);
  const [p1] = await db.promise().query(
    `SELECT YEAR(date_paiement) AS y, MONTH(date_paiement) AS m, montant_paye, date_paiement 
     FROM paiements 
     WHERE YEAR(date_paiement)=? AND MONTH(date_paiement)=12`,
    [prevYear]
  );
  console.table(p1);
  const [[{ total_p1 = 0 }]] = await db.promise().query(
    `SELECT COALESCE(SUM(montant_paye),0) AS total_p1 FROM paiements WHERE YEAR(date_paiement)=? AND MONTH(date_paiement)=12`,
    [prevYear]
  );
  console.log(`Total Paiements Déc ${prevYear}: ${total_p1}\n`);

  // 2. Paiements année en cours
  console.log(`2. Paiements ${year} (Jan-Déc):`);
  const [p2] = await db.promise().query(
    `SELECT YEAR(date_paiement) AS y, MONTH(date_paiement) AS m, COUNT(*) AS nb, SUM(montant_paye) AS total
     FROM paiements 
     WHERE YEAR(date_paiement)=?
     GROUP BY YEAR(date_paiement), MONTH(date_paiement)
     ORDER BY m`,
    [year]
  );
  console.table(p2);
  const [[{ total_p2 = 0 }]] = await db.promise().query(
    `SELECT COALESCE(SUM(montant_paye),0) AS total_p2 FROM paiements WHERE YEAR(date_paiement)=?`,
    [year]
  );
  console.log(`Total Paiements ${year}: ${total_p2}\n`);

  // 3. Factures décembre année précédente
  console.log(`3. Factures Décembre ${prevYear}:`);
  const [f1] = await db.promise().query(
    `SELECT YEAR(date_facture) AS y, MONTH(date_facture) AS m, montant, date_facture 
     FROM factures 
     WHERE YEAR(date_facture)=? AND MONTH(date_facture)=12`,
    [prevYear]
  );
  console.table(f1);
  const [[{ total_f1 = 0 }]] = await db.promise().query(
    `SELECT COALESCE(SUM(montant),0) AS total_f1 FROM factures WHERE YEAR(date_facture)=? AND MONTH(date_facture)=12`,
    [prevYear]
  );
  console.log(`Total Factures Déc ${prevYear}: ${total_f1}\n`);

  // 4. Factures année en cours
  console.log(`4. Factures ${year} (Jan-Déc):`);
  const [f2] = await db.promise().query(
    `SELECT YEAR(date_facture) AS y, MONTH(date_facture) AS m, COUNT(*) AS nb, SUM(montant) AS total
     FROM factures 
     WHERE YEAR(date_facture)=?
     GROUP BY YEAR(date_facture), MONTH(date_facture)
     ORDER BY m`,
    [year]
  );
  console.table(f2);
  const [[{ total_f2 = 0 }]] = await db.promise().query(
    `SELECT COALESCE(SUM(montant),0) AS total_f2 FROM factures WHERE YEAR(date_facture)=?`,
    [year]
  );
  console.log(`Total Factures ${year}: ${total_f2}\n`);

  // 5. Calcul final
  console.log('=== CALCUL TAUX ===');
  const totalPaiements = parseFloat(total_p1) + parseFloat(total_p2);
  const totalFactures = parseFloat(total_f1) + parseFloat(total_f2);
  const taux = totalFactures > 0 ? (totalPaiements / totalFactures) * 100 : 0;
  console.log(`Total Paiements: ${totalPaiements} (${total_p1} + ${total_p2})`);
  console.log(`Total Factures: ${totalFactures} (${total_f1} + ${total_f2})`);
  console.log(`Taux recouvrement: ${taux.toFixed(2)}%\n`);

  process.exit(0);
}

debugRecouvrement().catch(e => {
  console.error('Erreur:', e);
  process.exit(1);
});
