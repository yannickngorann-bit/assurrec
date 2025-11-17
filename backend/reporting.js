const express = require('express');
const router = express.Router();
console.log('[reporting] Module reporting chargé');
const db = require('./db');
const authMiddleware = require('./authMiddleware');

// Healthcheck NON protégé pour diagnostic
router.get('/health', (req,res)=>{
  console.log('[reporting] GET /health');
  res.json({ ok: true, ts: Date.now(), module: 'reporting' });
});

/**
 * Helper: calcule les agrégats nécessaires pour le taux annuel de recouvrement
 * Formule demandée:
 *  Taux annuel année Y = (Paiements Dec(Y-1) + Paiements Jan..Dec(Y)) / (Factures Dec(Y-1) + Factures Jan..Dec(Y)) * 100
 * Hypothèse: on utilise date_facture pour dater les factures et date_paiement pour les paiements.
 * Si certaines factures/paiements n'ont pas ces dates -> elles sont ignorées.
 */
async function computeAnnual(year) {
  const prevYear = year - 1;
  // Sous-requêtes séparées pour clarté
  const [[{ paiements_prev_dec = 0 }]] = await db.promise().query(
    `SELECT COALESCE(SUM(montant_paye),0) AS paiements_prev_dec FROM paiements WHERE YEAR(date_paiement)=? AND MONTH(date_paiement)=12`,
    [prevYear]
  );
  const [[{ paiements_year = 0 }]] = await db.promise().query(
    `SELECT COALESCE(SUM(montant_paye),0) AS paiements_year FROM paiements WHERE YEAR(date_paiement)=?`,
    [year]
  );
  const [[{ factures_prev_dec = 0 }]] = await db.promise().query(
    `SELECT COALESCE(SUM(montant),0) AS factures_prev_dec FROM factures WHERE YEAR(date_facture)=? AND MONTH(date_facture)=12`,
    [prevYear]
  );
  const [[{ factures_year = 0 }]] = await db.promise().query(
    `SELECT COALESCE(SUM(montant),0) AS factures_year FROM factures WHERE YEAR(date_facture)=?`,
    [year]
  );

  // Convertir explicitement en nombres (MySQL retourne des strings pour DECIMAL)
  const paiementsPrevDec = parseFloat(paiements_prev_dec) || 0;
  const paiementsYear = parseFloat(paiements_year) || 0;
  const facturesPrevDec = parseFloat(factures_prev_dec) || 0;
  const facturesYear = parseFloat(factures_year) || 0;

  const totalPaiementsConsideres = paiementsPrevDec + paiementsYear;
  const totalFacturesConsideres = facturesPrevDec + facturesYear;
  const taux = totalFacturesConsideres > 0 ? (totalPaiementsConsideres / totalFacturesConsideres) * 100 : 0;

  console.log('[REPORTING][ANNUEL] Calculs:', {
    paiementsPrevDec, paiementsYear, facturesPrevDec, facturesYear,
    totalPaiementsConsideres, totalFacturesConsideres, taux
  });

  return {
    year,
    previousDecember: {
      paiements: paiementsPrevDec,
      factures: facturesPrevDec
    },
    currentYear: {
      paiements: paiementsYear,
      factures: facturesYear
    },
    totalPaiementsConsideres,
    totalFacturesConsideres,
    taux
  };
}

/**
 * Helper: retourne les agrégats par mois pour une année donnée
 */
async function computeMonthlyBreakdown(year) {
  // Paiements par mois
  const [payRows] = await db.promise().query(
    `SELECT MONTH(date_paiement) AS m, COALESCE(SUM(montant_paye),0) AS total FROM paiements WHERE YEAR(date_paiement)=? GROUP BY MONTH(date_paiement)`,
    [year]
  );
  // Factures par mois
  const [factRows] = await db.promise().query(
    `SELECT MONTH(date_facture) AS m, COALESCE(SUM(montant),0) AS total FROM factures WHERE YEAR(date_facture)=? GROUP BY MONTH(date_facture)`,
    [year]
  );
  const factMap = new Map(factRows.map(r => [r.m, parseFloat(r.total) || 0]));
  const payMap = new Map(payRows.map(r => [r.m, parseFloat(r.total) || 0]));
  const months = [];
  for (let m = 1; m <= 12; m++) {
    const fact = factMap.get(m) || 0;
    const pay = payMap.get(m) || 0;
    const taux = fact > 0 ? (pay / fact) * 100 : 0;
    months.push({ month: m, factures: fact, paiements: pay, taux });
  }
  return months;
}

/**
 * GET /api/reporting/recouvrement/annuel?year=YYYY
 * Accès: utilisateurs authentifiés
 */
router.get('/recouvrement/annuel', authMiddleware(), async (req, res) => {
  console.log('[reporting] GET /recouvrement/annuel query=', req.query);
  const year = parseInt(req.query.year || new Date().getFullYear(), 10);
  if (isNaN(year) || year < 2000) return res.status(400).json({ message: 'Année invalide' });
  try {
    const data = await computeAnnual(year);
    res.json(data);
  } catch (e) {
    console.error('[REPORTING][ANNUEL] Erreur:', e.message);
    res.status(500).json({ message: 'Erreur serveur', detail: e.message });
  }
});

/**
 * GET /api/reporting/recouvrement/mois?year=YYYY
 * Liste complète Jan..Dec pour graphiques.
 * Accès: utilisateurs authentifiés
 */
router.get('/recouvrement/mois', authMiddleware(), async (req, res) => {
  console.log('[reporting] GET /recouvrement/mois query=', req.query);
  const year = parseInt(req.query.year || new Date().getFullYear(), 10);
  if (isNaN(year) || year < 2000) return res.status(400).json({ message: 'Année invalide' });
  try {
    const months = await computeMonthlyBreakdown(year);
    res.json({ year, months });
  } catch (e) {
    console.error('[REPORTING][MOIS] Erreur:', e.message);
    res.status(500).json({ message: 'Erreur serveur', detail: e.message });
  }
});

/**
 * GET /api/reporting/recouvrement/mensuel?year=YYYY&month=M
 * Détail pour un mois spécifique.
 * Accès: utilisateurs authentifiés
 */
router.get('/recouvrement/mensuel', authMiddleware(), async (req, res) => {
  console.log('[reporting] GET /recouvrement/mensuel query=', req.query);
  const year = parseInt(req.query.year || new Date().getFullYear(), 10);
  const month = parseInt(req.query.month || new Date().getMonth() + 1, 10);
  if (isNaN(year) || year < 2000) return res.status(400).json({ message: 'Année invalide' });
  if (isNaN(month) || month < 1 || month > 12) return res.status(400).json({ message: 'Mois invalide' });
  try {
    const [[{ factures = 0 }]] = await db.promise().query(
      `SELECT COALESCE(SUM(montant),0) AS factures FROM factures WHERE YEAR(date_facture)=? AND MONTH(date_facture)=?`,
      [year, month]
    );
    const [[{ paiements = 0 }]] = await db.promise().query(
      `SELECT COALESCE(SUM(montant_paye),0) AS paiements FROM paiements WHERE YEAR(date_paiement)=? AND MONTH(date_paiement)=?`,
      [year, month]
    );
    const facturesNum = parseFloat(factures) || 0;
    const paiementsNum = parseFloat(paiements) || 0;
    const taux = facturesNum > 0 ? (paiementsNum / facturesNum) * 100 : 0;
    res.json({ year, month, factures: facturesNum, paiements: paiementsNum, taux });
  } catch (e) {
    console.error('[REPORTING][MENSUEL] Erreur:', e.message);
    res.status(500).json({ message: 'Erreur serveur', detail: e.message });
  }
});

/**
 * GET /api/reporting/paiements/par-type?year=YYYY
 * Répartition des paiements par type (VIREMENT, CHEQUE, ESPECES, etc.)
 * Accès: utilisateurs authentifiés
 */
router.get('/paiements/par-type', authMiddleware(), async (req, res) => {
  console.log('[reporting] GET /paiements/par-type query=', req.query);
  const year = req.query.year ? parseInt(req.query.year, 10) : null;
  
  try {
    let query = `
      SELECT 
        UPPER(COALESCE(reference, 'NON SPECIFIE')) AS type_paiement,
        COUNT(*) AS nombre,
        COALESCE(SUM(montant_paye), 0) AS montant_total
      FROM paiements
      WHERE 1=1
    `;
    const params = [];
    
    if (year && !isNaN(year)) {
      query += ` AND YEAR(date_paiement) = ?`;
      params.push(year);
    }
    
    query += ` GROUP BY UPPER(COALESCE(reference, 'NON SPECIFIE'))
               ORDER BY montant_total DESC`;
    
    const [rows] = await db.promise().query(query, params);
    
    // Convertir les montants en nombres
    const stats = rows.map(r => ({
      type_paiement: r.type_paiement,
      nombre: parseInt(r.nombre) || 0,
      montant_total: parseFloat(r.montant_total) || 0
    }));
    
    // Calculer le total général
    const total = stats.reduce((sum, s) => sum + s.montant_total, 0);
    
    // Ajouter pourcentage
    const statsAvecPourcentage = stats.map(s => ({
      ...s,
      pourcentage: total > 0 ? (s.montant_total / total) * 100 : 0
    }));
    
    res.json({
      year: year || 'all',
      types: statsAvecPourcentage,
      total_general: total
    });
  } catch (e) {
    console.error('[REPORTING][PAR-TYPE] Erreur:', e.message);
    res.status(500).json({ message: 'Erreur serveur', detail: e.message });
  }
});

/**
 * GET /api/reporting/paiements/par-semaine?year=YYYY&month=M
 * Répartition des paiements par semaine pour un mois donné
 * Accès: utilisateurs authentifiés
 */
router.get('/paiements/par-semaine', authMiddleware(), async (req, res) => {
  console.log('[reporting] GET /paiements/par-semaine query=', req.query);
  const year = parseInt(req.query.year || new Date().getFullYear(), 10);
  const month = parseInt(req.query.month || new Date().getMonth() + 1, 10);
  
  if (isNaN(year) || year < 2000) return res.status(400).json({ message: 'Année invalide' });
  if (isNaN(month) || month < 1 || month > 12) return res.status(400).json({ message: 'Mois invalide' });
  
  try {
    // Récupérer tous les paiements du mois avec leur date
    const [paiements] = await db.promise().query(
      `SELECT 
        DATE(date_paiement) AS date_paiement,
        WEEK(date_paiement, 1) AS semaine,
        DAYOFWEEK(date_paiement) AS jour_semaine,
        montant_paye,
        reference
       FROM paiements 
       WHERE YEAR(date_paiement) = ? AND MONTH(date_paiement) = ?
       ORDER BY date_paiement`,
      [year, month]
    );

    // Grouper par semaine
    const parSemaine = {};
    paiements.forEach(p => {
      const semaine = p.semaine;
      if (!parSemaine[semaine]) {
        parSemaine[semaine] = {
          semaine,
          nombre: 0,
          montant_total: 0,
          paiements: []
        };
      }
      const montant = parseFloat(p.montant_paye) || 0;
      parSemaine[semaine].nombre++;
      parSemaine[semaine].montant_total += montant;
      parSemaine[semaine].paiements.push({
        date: p.date_paiement,
        montant: montant,
        type: p.reference
      });
    });

    // Convertir en tableau et trier
    const semaines = Object.values(parSemaine).sort((a, b) => a.semaine - b.semaine);

    // Calculer statistiques du mois
    const totalMois = semaines.reduce((sum, s) => sum + s.montant_total, 0);
    const nombreTotalPaiements = semaines.reduce((sum, s) => sum + s.nombre, 0);

    res.json({
      year,
      month,
      semaines,
      statistiques: {
        total_mois: totalMois,
        nombre_total: nombreTotalPaiements,
        moyenne_par_semaine: semaines.length > 0 ? totalMois / semaines.length : 0
      }
    });
  } catch (e) {
    console.error('[REPORTING][PAR-SEMAINE] Erreur:', e.message);
    res.status(500).json({ message: 'Erreur serveur', detail: e.message });
  }
});

module.exports = router;

