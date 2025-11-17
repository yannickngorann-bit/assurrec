const express = require('express');
const router = express.Router();
const db = require('./db');
const table = 'paiements_individuels';

function buildInsert(data){ const cols=Object.keys(data); return { sql:`INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(()=>'?').join(',')})`, values: cols.map(c=>data[c]) } }
function buildUpdate(data){ const cols=Object.keys(data); return { sql:`SET ${cols.map(c=>`${c} = ?`).join(', ')}`, values: cols.map(c=>data[c]) } }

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
	const body=req.body; 
	if(!body||!Object.keys(body).length) return res.status(400).json({error:'No data'}); 
	const q=buildInsert(body); 
	db.query(q.sql,q.values,(e,r)=>{ 
		if(e) return res.status(500).json({ error: e }); 
		const insertedId = r.insertId;
		
		// Enregistrement croisé dans la table paiements pour vue unifiée
		// Trouver la société "A DEFINIR" pour l'utiliser comme marqueur
		db.query("SELECT id FROM societes WHERE nom = 'A DEFINIR' LIMIT 1", (eS, rS) => {
			const societeIndividuelId = (rS && rS[0]) ? rS[0].id : null;
			
			const paiementCroise = {
				facture_id: null,
				societe_id: societeIndividuelId, // Société "A DEFINIR" si elle existe
				// Lier le paiement agrégé à son contrat individuel pour affichage (nom client, police)
				contrat_id: body.contrat_id || null,
				montant_paye: body.montant || 0,
				date_paiement: body.date_paiement,
				date_enregistr_paiement: body.date_enregistrement || body.date_paiement,
				reference: body.reference || null,
				banque: body.banque || null,
				numero_cheque: body.numero_cheque || null
			};
			
			const qPaie = buildInsertPaiements(paiementCroise);
			db.query(qPaie.sql, qPaie.values, (e2) => {
				// On ne bloque pas si l'insertion dans paiements échoue (log seulement)
				if(e2) console.error('[paiements_individuels] Erreur enregistrement croisé dans paiements:', e2);
			});
		});
		
		res.json({ insertedId });
	}); 
});

function buildInsertPaiements(data){ 
	const cols=Object.keys(data); 
	return { 
		sql:`INSERT INTO paiements (${cols.join(',')}) VALUES (${cols.map(()=>'?').join(',')})`, 
		values: cols.map(c=>data[c]) 
	}; 
}

router.put('/:id', (req,res)=>{ const body=req.body; if(!body||!Object.keys(body).length) return res.status(400).json({error:'No data'}); const u=buildUpdate(body); db.query(`UPDATE ${table} ${u.sql} WHERE id = ?`, [...u.values, req.params.id], (e,r)=>{ if(e) return res.status(500).json({ error: e }); res.json({ affectedRows: r.affectedRows }); }); });

router.delete('/:id', (req,res)=>{ db.query(`DELETE FROM ${table} WHERE id = ?`, [req.params.id], (e,r)=>{ if(e) return res.status(500).json({ error: e }); res.json({ affectedRows: r.affectedRows }); }); });

module.exports = router;
