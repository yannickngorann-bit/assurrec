const express = require('express');
const router = express.Router();
const db = require('./db');

const table = 'contrats_individuels';

// Helpers
function buildInsert(data){
  const cols = Object.keys(data);
  const placeholders = cols.map(()=>'?').join(', ');
  return {
    sql: `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`,
    values: cols.map(c=>data[c])
  }
}

function buildUpdate(data){
  const cols = Object.keys(data);
  const set = cols.map(c=>`${c} = ?`).join(', ');
  return { sql: `SET ${set}`, values: cols.map(c=>data[c]) };
}

router.get('/', (req,res)=>{
  db.query(`SELECT * FROM ${table}`, (err,rows)=>{
    if(err) return res.status(500).json({ error: err });
    res.json(rows);
  });
});

router.get('/:id', (req,res)=>{
  db.query(`SELECT * FROM ${table} WHERE id = ?`, [req.params.id], (err,rows)=>{
    if(err) return res.status(500).json({ error: err });
    res.json(rows[0] || null);
  });
});

router.post('/', (req,res)=>{
  const body = req.body;
  if(!body || Object.keys(body).length===0) return res.status(400).json({ error: 'No data' });
  const q = buildInsert(body);
  db.query(q.sql, q.values, (err,result)=>{
    if(err) return res.status(500).json({ error: err });
    res.json({ insertedId: result.insertId });
  });
});

router.put('/:id', (req,res)=>{
  const body = req.body;
  if(!body || Object.keys(body).length===0) return res.status(400).json({ error: 'No data' });
  const upd = buildUpdate(body);
  db.query(`UPDATE ${table} ${upd.sql} WHERE id = ?`, [...upd.values, req.params.id], (err,result)=>{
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
