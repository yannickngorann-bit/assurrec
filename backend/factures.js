const express = require('express');
const router = express.Router();
const db = require('./db');

const table = 'factures';

function buildInsert(data){
  const cols = Object.keys(data);
  const placeholders = cols.map(()=>'?').join(', ');
  return { sql: `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`, values: cols.map(c=>data[c]) };
}
function buildUpdate(data){
  const cols = Object.keys(data);
  const set = cols.map(c=>`${c} = ?`).join(', ');
  return { sql: `SET ${set}`, values: cols.map(c=>data[c]) };
}

router.get('/', (req,res)=>{ 
  db.query(`SELECT * FROM ${table}`, (e,r)=>{
    if(e) return res.status(500).json({ error: e });
    res.json(r);
  });
});

router.get('/:id', (req,res)=>{
  db.query(`SELECT * FROM ${table} WHERE id = ?`, [req.params.id], (e,r)=>{
    if(e) return res.status(500).json({ error: e });
    res.json(r[0]||null);
  });
});
router.post('/', (req,res)=>{
  const body = req.body;
  if(!body||!Object.keys(body).length) return res.status(400).json({error:'No data'});
  const q = buildInsert(body);
  db.query(q.sql, q.values, (e,r)=>{
    if(e) return res.status(500).json({ error: e });
    res.json({ insertedId: r.insertId });
  });
});

router.put('/:id', (req,res)=>{
  const body = req.body;
  if(!body||!Object.keys(body).length) return res.status(400).json({error:'No data'});
  const u = buildUpdate(body);
  db.query(`UPDATE ${table} ${u.sql} WHERE id = ?`, [...u.values, req.params.id], (e,r)=>{
    if(e) return res.status(500).json({ error: e });
    res.json({ affectedRows: r.affectedRows });
  });
});

router.delete('/:id', (req,res)=>{
  db.query(`DELETE FROM ${table} WHERE id = ?`, [req.params.id], (e,r)=>{
    if(e) return res.status(500).json({ error: e });
    res.json({ affectedRows: r.affectedRows });
  });
});

/**
 * POST /api/factures/dupliquer-mois-precedent
 * Body: { annee_source, mois_source, annee_cible, mois_cible }
 * Duplique toutes les factures d'un mois source vers un mois cible
 * Ajuste automatiquement la date_facture au premier jour du mois cible
 */
router.post('/dupliquer-mois-precedent', async (req, res) => {
  const { annee_source, mois_source, annee_cible, mois_cible, forcer, societes_ids } = req.body;

  // Validation des paramètres
  if (!annee_source || !mois_source || !annee_cible || !mois_cible) {
    return res.status(400).json({ 
      error: 'Paramètres manquants',
      message: 'Veuillez fournir annee_source, mois_source, annee_cible et mois_cible' 
    });
  }

  const as = parseInt(annee_source);
  const ms = parseInt(mois_source);
  const ac = parseInt(annee_cible);
  const mc = parseInt(mois_cible);

  if (isNaN(as) || isNaN(ms) || isNaN(ac) || isNaN(mc)) {
    return res.status(400).json({ error: 'Les paramètres doivent être des nombres' });
  }

  if (ms < 1 || ms > 12 || mc < 1 || mc > 12) {
    return res.status(400).json({ error: 'Les mois doivent être entre 1 et 12' });
  }

  // Vérification pour empêcher la duplication identique
  if (as === ac && ms === mc) {
    return res.status(400).json({
      error: 'Duplication identique',
      message: 'La source et la cible ne peuvent pas être identiques.'
    });
  }

  // Filtrer par sociétés si fourni
  let societesFilter = [];
  if (societes_ids && Array.isArray(societes_ids) && societes_ids.length > 0) {
    societesFilter = societes_ids.map(id => parseInt(id)).filter(id => !isNaN(id));
  }

  try {
    // Utiliser une transaction pour garantir le remplacement atomique
    const pool = db.promise ? db.promise() : null;
    if (!pool) {
      return res.status(500).json({ error: 'Connexion base indisponible' });
    }
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // 1. Récupérer toutes les factures du mois source (filtrer par sociétés si spécifié)
      let querySource = `SELECT societe_id, montant, date_facture 
         FROM factures 
         WHERE YEAR(date_facture) = ? AND MONTH(date_facture) = ?`;
      let paramsSource = [as, ms];
      
      if (societesFilter.length > 0) {
        querySource += ` AND societe_id IN (${societesFilter.map(() => '?').join(',')})`;
        paramsSource = paramsSource.concat(societesFilter);
      }

      const [facturesSource] = await connection.query(querySource, paramsSource);

      if (facturesSource.length === 0) {
        // Rien à dupliquer: réponse informative
        await connection.rollback();
        connection.release();
        return res.status(404).json({ 
          success: false,
          message: 'Aucune facture trouvée pour le mois source',
          details: { annee_source: as, mois_source: ms }
        });
      }

      // 2. Vérifier si des factures existent déjà pour le mois cible (filtrer par sociétés si spécifié)
      let queryTarget = `SELECT COUNT(*) as count 
         FROM factures 
         WHERE YEAR(date_facture) = ? AND MONTH(date_facture) = ?`;
      let paramsTarget = [ac, mc];
      
      if (societesFilter.length > 0) {
        queryTarget += ` AND societe_id IN (${societesFilter.map(() => '?').join(',')})`;
        paramsTarget = paramsTarget.concat(societesFilter);
      }

      const [facturesExistantes] = await connection.query(queryTarget, paramsTarget);

      const compteurExistant = facturesExistantes[0].count;

      // Protection: refuser si des factures existent déjà sur le mois cible sauf si forcer=true
      if (compteurExistant > 0 && !forcer) {
        await connection.rollback();
        connection.release();
        return res.status(409).json({
          success: false,
          message: 'Des factures existent déjà pour le mois cible. Cochez "Forcer" pour procéder à la duplication.',
          details: {
            mois_cible: { annee: ac, mois: mc },
            factures_existantes: compteurExistant
          }
        });
      }

      // 3. En mode forcer et si des factures existent: supprimer le mois cible pour remplacer (et non sommer)
      let deletedCount = 0;
      if (compteurExistant > 0 && !!forcer) {
        let queryDelete = `DELETE FROM factures WHERE YEAR(date_facture) = ? AND MONTH(date_facture) = ?`;
        let paramsDelete = [ac, mc];
        
        if (societesFilter.length > 0) {
          queryDelete += ` AND societe_id IN (${societesFilter.map(() => '?').join(',')})`;
          paramsDelete = paramsDelete.concat(societesFilter);
        }
        
        const [del] = await connection.query(queryDelete, paramsDelete);
        deletedCount = del.affectedRows || 0;
      }

      // 4. Date cible : premier jour du mois cible
      const dateCible = `${ac}-${String(mc).padStart(2, '0')}-01`;

      // 5. Insérer les nouvelles factures
      let insertCount = 0;
      for (const facture of facturesSource) {
        await connection.query(
          `INSERT INTO factures (societe_id, montant, date_facture) VALUES (?, ?, ?)`,
          [facture.societe_id, facture.montant, dateCible]
        );
        insertCount++;
      }

      await connection.commit();
      connection.release();

      res.json({
        success: true,
        message: `${insertCount} facture(s) dupliquée(s) avec succès${deletedCount ? ' (remplacement effectué)' : ''}${societesFilter.length > 0 ? ` pour ${societesFilter.length} société(s) filtrée(s)` : ''}`,
        details: {
          mois_source: { annee: as, mois: ms },
          mois_cible: { annee: ac, mois: mc },
          factures_copiees: insertCount,
          factures_existantes_avant: compteurExistant,
          factures_supprimees_cible: deletedCount,
          mode: compteurExistant > 0 && !!forcer ? 'remplacement' : 'insertion',
          societes_filtrees: societesFilter.length > 0 ? societesFilter : null,
          nouvelle_date: dateCible
        }
      });

    } catch (txErr) {
      try { await connection.rollback(); } catch(_) {}
      try { connection.release(); } catch(_) {}
      console.error('[FACTURES][DUPLICATION][TX] Erreur:', txErr);
      return res.status(500).json({ 
        error: 'Erreur lors de la duplication', 
        message: txErr.message 
      });
    }

  } catch (error) {
    console.error('[FACTURES][DUPLICATION] Erreur:', error);
    res.status(500).json({ 
      error: 'Erreur lors de la duplication', 
      message: error.message 
    });
  }
});

/**
 * GET /api/factures/dupliquer-apercu
 * Query: annee_source, mois_source (1-12), annee_cible, mois_cible (1-12)
 * Retourne le nombre de factures source et le nombre de factures déjà présentes sur le mois cible
 */
router.get('/dupliquer-apercu', async (req, res) => {
  const { annee_source, mois_source, annee_cible, mois_cible, societes_ids } = req.query;

  if (!annee_source || !mois_source || !annee_cible || !mois_cible) {
    return res.status(400).json({
      error: 'Paramètres manquants',
      message: 'Veuillez fournir annee_source, mois_source, annee_cible et mois_cible'
    });
  }

  const as = parseInt(annee_source);
  const ms = parseInt(mois_source);
  const ac = parseInt(annee_cible);
  const mc = parseInt(mois_cible);

  if (isNaN(as) || isNaN(ms) || isNaN(ac) || isNaN(mc)) {
    return res.status(400).json({ error: 'Les paramètres doivent être des nombres' });
  }
  if (ms < 1 || ms > 12 || mc < 1 || mc > 12) {
    return res.status(400).json({ error: 'Les mois doivent être entre 1 et 12' });
  }

  // Filtrer par sociétés si fourni
  let societesFilter = [];
  if (societes_ids) {
    const ids = societes_ids.split(',').map(id => parseInt(id.trim())).filter(id => !isNaN(id));
    if (ids.length > 0) {
      societesFilter = ids;
    }
  }

  try {
    const connection = db.promise ? db.promise() : db;
    
    let querySource = `SELECT COUNT(*) AS count FROM factures WHERE YEAR(date_facture)=? AND MONTH(date_facture)=?`;
    let paramsSource = [as, ms];
    if (societesFilter.length > 0) {
      querySource += ` AND societe_id IN (${societesFilter.map(() => '?').join(',')})`;
      paramsSource = paramsSource.concat(societesFilter);
    }
    
    let queryTarget = `SELECT COUNT(*) AS count FROM factures WHERE YEAR(date_facture)=? AND MONTH(date_facture)=?`;
    let paramsTarget = [ac, mc];
    if (societesFilter.length > 0) {
      queryTarget += ` AND societe_id IN (${societesFilter.map(() => '?').join(',')})`;
      paramsTarget = paramsTarget.concat(societesFilter);
    }

    const [[src]] = await connection.query(querySource, paramsSource);
    const [[tgt]] = await connection.query(queryTarget, paramsTarget);

    res.json({
      source_count: src?.count ?? 0,
      target_count: tgt?.count ?? 0,
      params: { annee_source: as, mois_source: ms, annee_cible: ac, mois_cible: mc, societes_filtrees: societesFilter.length > 0 ? societesFilter : null }
    });
  } catch (error) {
    console.error('[FACTURES][APERCU] Erreur:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération de l\'aperçu', message: error.message });
  }
});

module.exports = router;
