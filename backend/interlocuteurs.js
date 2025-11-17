const express = require('express');
const router = express.Router();
const db = require('./db');

const table = 'societe_interlocuteurs';

function isValidPhone(phone){
  const digits = (phone || '').toString().replace(/[^0-9]/g, '');
  return digits.length >= 8 && digits.length <= 15;
}

// Santé/diagnostic
router.get('/', (req, res) => {
  res.json({ status: 'ok', resource: 'interlocuteurs' });
});

// Lister les interlocuteurs d'une société
router.get('/by-societe/:societeId', (req, res) => {
  db.query(`SELECT * FROM ${table} WHERE societe_id = ? ORDER BY id DESC`, [req.params.societeId], (err, rows) => {
    if (err) return res.status(500).json({ error: err });
    res.json(rows);
  });
});

// Ajouter un interlocuteur
router.post('/', (req, res) => {
  const { societe_id, nom, contact, fonction } = req.body || {};
  if(!societe_id || !nom) return res.status(400).json({ error: 'societe_id et nom requis' });
  if (contact && !isValidPhone(contact)) {
    return res.status(400).json({ error: 'Format téléphone invalide (8-15 chiffres)' });
  }
  const f = (fonction || '').toString().trim().substring(0, 100) || null;
  db.query(`INSERT INTO ${table} (societe_id, nom, contact, fonction) VALUES (?, ?, ?, ?)`, [societe_id, nom, contact || null, f], (err, result) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ insertedId: result.insertId });
  });
});

// Mettre à jour un interlocuteur
router.put('/:id', (req, res) => {
  const { nom, contact, fonction } = req.body || {};
  if (!nom) return res.status(400).json({ error: 'nom requis' });
  if (contact && !isValidPhone(contact)) {
    return res.status(400).json({ error: 'Format téléphone invalide (8-15 chiffres)' });
  }
  const f = (fonction || '').toString().trim().substring(0, 100) || null;
  db.query(`UPDATE ${table} SET nom = ?, contact = ?, fonction = ? WHERE id = ?`, [nom, contact || null, f, req.params.id], (err, result) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ affectedRows: result.affectedRows });
  });
});

// Supprimer un interlocuteur
router.delete('/:id', (req, res) => {
  db.query(`DELETE FROM ${table} WHERE id = ?`, [req.params.id], (err, result) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ affectedRows: result.affectedRows });
  });
});

module.exports = router;
