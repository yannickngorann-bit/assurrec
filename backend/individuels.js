const express = require('express');
const router = express.Router();
const db = require('./db');

const table = 'individuels';

function buildInsert(data){ const cols = Object.keys(data); return { sql: `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(()=>'?').join(', ')})`, values: cols.map(c=>data[c]) } }
function buildUpdate(data){ const cols = Object.keys(data); return { sql: `SET ${cols.map(c=>`${c} = ?`).join(', ')}`, values: cols.map(c=>data[c]) } }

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

router.post('/', (req,res)=>{ const body=req.body; if(!body||!Object.keys(body).length) return res.status(400).json({error:'No data'}); const q=buildInsert(body); db.query(q.sql,q.values,(e,r)=>{ if(e) return res.status(500).json({ error: e }); res.json({ insertedId: r.insertId }); }); });

router.put('/:id', (req,res)=>{ const body=req.body; if(!body||!Object.keys(body).length) return res.status(400).json({error:'No data'}); const u=buildUpdate(body); db.query(`UPDATE ${table} ${u.sql} WHERE id = ?`, [...u.values, req.params.id], (e,r)=>{ if(e) return res.status(500).json({ error: e }); res.json({ affectedRows: r.affectedRows }); }); });

router.delete('/:id', (req,res)=>{ db.query(`DELETE FROM ${table} WHERE id = ?`, [req.params.id], (e,r)=>{ if(e) return res.status(500).json({ error: e }); res.json({ affectedRows: r.affectedRows }); }); });

// Route pour supprimer tous les clients (utilisé avant un remplacement complet)
// CONSERVE automatiquement les clients qui ont des paiements
router.delete('/all/confirm', (req,res)=>{
	// D'abord, récupérer les IDs des clients qui ont des paiements
	db.query(`
		SELECT DISTINCT contrat_id 
		FROM paiements_individuels 
		WHERE contrat_id IS NOT NULL
	`, (e, paiements) => {
		if(e) return res.status(500).json({ error: e });
		
		const clientsAvecPaiements = paiements.map(p => p.contrat_id);
		
		if (clientsAvecPaiements.length === 0) {
			// Aucun paiement, on peut tout supprimer
			db.query(`DELETE FROM ${table}`, (e2, r2) => {
				if(e2) return res.status(500).json({ error: e2 });
				res.json({ 
					affectedRows: r2.affectedRows, 
					preserved: 0,
					message: 'Tous les clients ont été supprimés (aucun paiement enregistré)' 
				});
			});
		} else {
			// Supprimer uniquement les clients SANS paiements
			const placeholders = clientsAvecPaiements.map(() => '?').join(', ');
			db.query(
				`DELETE FROM ${table} WHERE id NOT IN (${placeholders})`,
				clientsAvecPaiements,
				(e2, r2) => {
					if(e2) return res.status(500).json({ error: e2 });
					res.json({ 
						affectedRows: r2.affectedRows, 
						preserved: clientsAvecPaiements.length,
						message: `${r2.affectedRows} client(s) supprimé(s), ${clientsAvecPaiements.length} client(s) conservé(s) (avec paiements)` 
					});
				}
			);
		}
	});
});

// Route pour import en masse
router.post('/batch/import', (req,res)=>{
	const { clients } = req.body;
	
	if (!clients || !Array.isArray(clients) || clients.length === 0) {
		return res.status(400).json({ error: 'Aucun client fourni' });
	}

	// Valider les données (banque optionnelle à l'import; sera éditable plus tard)
	const validClients = clients.filter(c => 
		c.numero_police && c.nom_client
	);

	if (validClients.length === 0) {
		return res.status(400).json({ error: 'Aucun client valide (numero_police et nom_client requis)' });
	}

	// Préparer l'insertion en masse
	const values = validClients.map(c => [
		c.banque || null,
		c.numero_police,
		c.nom_client,
		c.prime_annuelle || null
	]);

	const placeholders = values.map(() => '(?, ?, ?, ?)').join(', ');
	const flatValues = values.flat();

	const sql = `INSERT INTO ${table} (banque, numero_police, nom_client, prime_annuelle) VALUES ${placeholders}`;

	db.query(sql, flatValues, (e, r) => {
		if (e) return res.status(500).json({ error: e });
		res.json({ 
			insertedCount: validClients.length,
			firstInsertId: r.insertId,
			message: `${validClients.length} client(s) importé(s) avec succès`
		});
	});
});

module.exports = router;
