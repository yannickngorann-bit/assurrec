const express = require('express');
const db = require('./db');
const authMiddleware = require('./authMiddleware');
const cron = require('node-cron');

const router = express.Router();

// Paramètres (avec valeurs par défaut)
const DEFAULT_DUE_DAYS = parseInt(process.env.ALERTS_DUE_DAYS || '30', 10); // J+30 si non précisé
const WARNING_AFTER_DAYS = parseInt(process.env.ALERTS_WARNING_AFTER_DAYS || '7', 10);
const CRITICAL_AFTER_DAYS = parseInt(process.env.ALERTS_CRITICAL_AFTER_DAYS || '30', 10);

// Crée la table des alertes si nécessaire
async function ensureTable() {
  const createSql = `
    CREATE TABLE IF NOT EXISTS alertes_impayes (
      id INT AUTO_INCREMENT PRIMARY KEY,
      facture_id INT NOT NULL,
      societe_id INT NULL,
      montant_du DECIMAL(10,2) NOT NULL,
      due_date DATE NOT NULL,
      days_overdue INT NOT NULL,
      niveau ENUM('INFO','WARNING','CRITICAL') NOT NULL,
      statut ENUM('OPEN','ACK','RESOLVED') NOT NULL DEFAULT 'OPEN',
      last_notified_at DATETIME NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_facture (facture_id)
    ) ENGINE=InnoDB;
  `;
  await db.promise().query(createSql);
  
  // Créer table historique_relances
  const histoSql = `
    CREATE TABLE IF NOT EXISTS historique_relances (
      id INT AUTO_INCREMENT PRIMARY KEY,
      alerte_id INT NOT NULL,
      user_id INT NULL,
      date_relance DATETIME NOT NULL,
      commentaire TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_alerte (alerte_id)
    ) ENGINE=InnoDB;
  `;
  await db.promise().query(histoSql);
  
  // Si la colonne societe_id est NOT NULL, l'assouplir (cas où table déjà créée avant le patch)
  try {
    const [desc] = await db.promise().query("DESCRIBE alertes_impayes");
    const col = desc.find(c => c.Field === 'societe_id');
    if (col && col.Null === 'NO') {
      console.log('[ALERTES] ALTER TABLE pour autoriser societe_id NULL');
      await db.promise().query('ALTER TABLE alertes_impayes MODIFY societe_id INT NULL');
    }
  } catch (e) {
    console.warn('[ALERTES] Impossible de vérifier/altérer societe_id:', e.message);
  }
}

function nivelise(daysOverdue) {
  if (daysOverdue >= CRITICAL_AFTER_DAYS) return 'CRITICAL';
  if (daysOverdue >= WARNING_AFTER_DAYS) return 'WARNING';
  return 'INFO';
}

// Calcule les impayés par facture avec reste dû et days_overdue
async function computeUnpaids() {
  const [rows] = await db.promise().query(`
    SELECT 
      f.id AS facture_id,
      f.societe_id,
      f.montant AS montant_facture,
      COALESCE(f.date_facture, CURDATE()) AS base_date,
      COALESCE(SUM(p.montant_paye), 0) AS total_paye,
      DATE_ADD(COALESCE(f.date_facture, CURDATE()), INTERVAL ? DAY) AS due_date,
      GREATEST(DATEDIFF(CURDATE(), DATE_ADD(COALESCE(f.date_facture, CURDATE()), INTERVAL ? DAY)), 0) AS days_overdue
    FROM factures f
    LEFT JOIN paiements p ON p.facture_id = f.id
    GROUP BY f.id
    HAVING (montant_facture - total_paye) > 0
  `, [DEFAULT_DUE_DAYS, DEFAULT_DUE_DAYS]);

  return rows.map(r => ({
    facture_id: r.facture_id,
    societe_id: r.societe_id || null,
    montant_du: Number(r.montant_facture) - Number(r.total_paye),
    due_date: r.due_date,
    days_overdue: r.days_overdue,
    niveau: nivelise(r.days_overdue)
  }));
}

// Génère/Met à jour les alertes OPEN en base; clôture celles résolues
async function generateAlerts() {
  await ensureTable();
  const toOpen = await computeUnpaids();

  // Mettre à jour/insérer alertes OPEN
  for (const a of toOpen) {
    try {
      await db.promise().query(
        `INSERT INTO alertes_impayes (facture_id, societe_id, montant_du, due_date, days_overdue, niveau, statut)
         VALUES (?,?,?,?,?,?, 'OPEN')
         ON DUPLICATE KEY UPDATE 
           montant_du = VALUES(montant_du),
           due_date = VALUES(due_date),
           days_overdue = VALUES(days_overdue),
           niveau = VALUES(niveau),
           updated_at = CURRENT_TIMESTAMP`,
        [a.facture_id, a.societe_id, a.montant_du, a.due_date, a.days_overdue, a.niveau]
      );
    } catch (e) {
      console.error('[ALERTES][UPSERT] Facture', a.facture_id, 'Erreur:', e.message);
    }
  }

  // Clôturer les alertes dont la facture n'est plus impayée (reste dû = 0)
  const openIds = toOpen.map(a => a.facture_id);
  const placeholders = openIds.length ? openIds.map(() => '?').join(',') : '';
  const whereNotIn = openIds.length ? `facture_id NOT IN (${placeholders})` : '1=1';
  await db.promise().query(
    `UPDATE alertes_impayes SET statut = 'RESOLVED', updated_at = CURRENT_TIMESTAMP 
     WHERE statut IN ('OPEN','ACK') AND ${whereNotIn}`,
    openIds
  );
}

// Routes
// Lecture: tout utilisateur authentifié peut consulter
router.get('/', authMiddleware(), async (req, res) => {
  try {
    await ensureTable();
    const { statut = 'OPEN', niveau, societe_id, type_societe } = req.query;
    console.log('[ALERTES][LIST] Filtres reçus:', { statut, niveau, societe_id, type_societe });
    const clauses = []; const params = [];
    if (statut) { clauses.push('a.statut = ?'); params.push(statut.toUpperCase()); }
    if (niveau) { clauses.push('a.niveau = ?'); params.push(niveau.toUpperCase()); }
    if (societe_id) { clauses.push('a.societe_id = ?'); params.push(societe_id); }
    if (type_societe) { clauses.push('s.type = ?'); params.push(type_societe); }
    const where = clauses.length ? 'WHERE ' + clauses.join(' AND ') : '';
    console.log('[ALERTES][LIST] WHERE:', where, 'params:', params);
    const [rows] = await db.promise().query(
      `SELECT a.*, s.nom AS societe_nom, s.type AS societe_type, f.montant AS montant_facture, f.date_facture
       FROM alertes_impayes a
       LEFT JOIN societes s ON s.id = a.societe_id
       LEFT JOIN factures f ON f.id = a.facture_id
       ${where}
       ORDER BY a.niveau DESC, a.days_overdue DESC, a.montant_du DESC`
    , params);
    console.log('[ALERTES][LIST] Résultats:', rows.length, 'alerte(s)');
    res.json(rows);
  } catch (e) {
    console.error('[ALERTES][LIST] Erreur:', e.message);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// Déclenchement manuel de la génération (ADMIN)
router.post('/generate', authMiddleware('ADMIN'), async (req, res) => {
  try {
    await generateAlerts();
    res.json({ message: 'Alertes générées/actualisées' });
  } catch (e) {
    console.error('[ALERTES][GENERATE] Erreur:', e.message);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// Accuser réception (tous rôles)
router.post('/:id/ack', authMiddleware(), async (req, res) => {
  try {
    const { id } = req.params;
    const [r] = await db.promise().query(`UPDATE alertes_impayes SET statut = 'ACK' WHERE id = ? AND statut = 'OPEN'`, [id]);
    if (r.affectedRows === 0) return res.status(404).json({ message: 'Aucune alerte OPEN trouvée' });
    res.json({ message: 'Alerte accusée (ACK)' });
  } catch (e) {
    console.error('[ALERTES][ACK] Erreur:', e.message);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// Route RESOLVE supprimée : seule la génération auto-résout si facture payée intégralement

// Enregistrer une relance (tous rôles authentifiés)
router.post('/:id/relance', authMiddleware(), async (req, res) => {
  try {
    const { id } = req.params;
    const { commentaire } = req.body;
    const user_id = req.user.id;
    
    // Vérifier que l'alerte existe
    const [alert] = await db.promise().query('SELECT id FROM alertes_impayes WHERE id = ?', [id]);
    if (!alert.length) return res.status(404).json({ message: 'Alerte introuvable' });
    
    await db.promise().query(
      'INSERT INTO historique_relances (alerte_id, user_id, commentaire, date_relance) VALUES (?,?,?,NOW())',
      [id, user_id, commentaire || '']
    );
    res.json({ message: 'Relance enregistrée' });
  } catch (e) {
    console.error('[ALERTES][RELANCE] Erreur:', e.message);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// Obtenir l'historique des relances d'une alerte
router.get('/:id/relances', authMiddleware(), async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await db.promise().query(
      `SELECT r.*, u.nom AS user_nom 
       FROM historique_relances r
       LEFT JOIN utilisateurs u ON u.id = r.user_id
       WHERE r.alerte_id = ?
       ORDER BY r.date_relance DESC`,
      [id]
    );
    res.json(rows);
  } catch (e) {
    console.error('[ALERTES][RELANCES] Erreur:', e.message);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// Exposer planificateur (cron) à initialiser dans server.js
function initAlertsScheduler() {
  // Tous les jours à 08:00
  try {
    cron.schedule('0 8 * * *', async () => {
      console.log('[ALERTES][CRON] Génération quotidienne des alertes');
      try { await generateAlerts(); } catch (e) { console.error('[ALERTES][CRON] Erreur:', e.message); }
    });
    console.log('[ALERTES] Planificateur initialisé (quotidien 08:00)');
  } catch (e) {
    console.error('[ALERTES] Impossible d\'initialiser le planificateur:', e.message);
  }
}

module.exports = { router, initAlertsScheduler, generateAlerts };
