const express = require('express');
const router = express.Router();
const db = require('./db');
const table = 'paiements';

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

router.post('/', (req,res)=>{ const body=req.body; if(!body||!Object.keys(body).length) return res.status(400).json({error:'No data'}); const q=buildInsert(body); db.query(q.sql,q.values,(e,r)=>{ if(e) return res.status(500).json({ error: e }); res.json({ insertedId: r.insertId }); }); });

router.put('/:id', (req,res)=>{ const body=req.body; if(!body||!Object.keys(body).length) return res.status(400).json({error:'No data'}); const u=buildUpdate(body); db.query(`UPDATE ${table} ${u.sql} WHERE id = ?`, [...u.values, req.params.id], (e,r)=>{ if(e) return res.status(500).json({ error: e }); res.json({ affectedRows: r.affectedRows }); }); });

router.delete('/:id', (req,res)=>{ db.query(`DELETE FROM ${table} WHERE id = ?`, [req.params.id], (e,r)=>{ if(e) return res.status(500).json({ error: e }); res.json({ affectedRows: r.affectedRows }); }); });

module.exports = router;
