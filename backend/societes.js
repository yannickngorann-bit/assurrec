const express = require('express');
const router = express.Router();
const db = require('./db');

const table = 'societes';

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

// Ajouter une société (générique)
router.post('/', (req, res) => {
  const body = req.body;
  if(!body || Object.keys(body).length === 0) return res.status(400).json({ error: 'No data' });
  // Validation basique téléphone interlocuteur si présent
  if(body.contactInterlo){
    const phone = body.contactInterlo.toString().trim();
    const phoneDigits = phone.replace(/[^0-9]/g,'');
    if(phoneDigits.length < 8 || phoneDigits.length > 15){
      return res.status(400).json({ error: 'Format téléphone interlocuteur invalide (8-15 chiffres)' });
    }
  }
  const q = buildInsert(body);
  db.query(q.sql, q.values, (err, result) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ insertedId: result.insertId });
  });
});

// Lister les sociétés
router.get('/', (req, res) => {
  console.log('[routes/societes] GET / called');
  db.query(`SELECT * FROM ${table}`, (err, rows) => {
    if (err) return res.status(500).json({ error: err });
    res.json(rows);
  });
});

router.get('/:id', (req,res)=>{
  db.query(`SELECT * FROM ${table} WHERE id = ?`, [req.params.id], (err,rows)=>{
    if(err) return res.status(500).json({ error: err });
    res.json(rows[0] || null);
  });
});

router.put('/:id', (req,res)=>{
  const body = req.body;
  if(!body || Object.keys(body).length===0) return res.status(400).json({ error: 'No data' });
  // Sécuriser uniquement les colonnes autorisées
  const allowed = ['nom','type','contact','nomInterlo','contactInterlo','fonction','Voucher'];
  const filtered = {};
  Object.keys(body).forEach(k => { if(allowed.includes(k)) filtered[k] = body[k]; });
  if(Object.keys(filtered).length===0) return res.status(400).json({ error: 'No valid fields' });
  const u = buildUpdate(filtered);
  db.query(`UPDATE ${table} ${u.sql} WHERE id = ?`, [...u.values, req.params.id], (err,result)=>{
    if(err) return res.status(500).json({ error: err });
    res.json({ affectedRows: result.affectedRows });
  });
});

router.delete('/:id', (req,res)=>{
  db.query(`DELETE FROM ${table} WHERE id = ?`, [req.params.id], (err,result)=>{
    if(err) return res.status(500).json({ error: err });
    res.json({ affectedRows: result.affectedRows });
  });
});

module.exports = router;