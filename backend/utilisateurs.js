const express = require('express');
const router = express.Router();
const db = require('./db');
const bcrypt = require('bcrypt');
const authMiddleware = require('./authMiddleware');

// Middleware: accès réservé ADMIN
router.use(authMiddleware('ADMIN'));

// Helper: récupérer la liste des rôles autorisés depuis l'ENUM
async function fetchAllowedRoles() {
  const [rows] = await db.promise().query("SHOW COLUMNS FROM utilisateurs LIKE 'role'");
  const type = rows?.[0]?.Type || '';
  // type ressemble à: enum('ADMIN','AGENT','REPORTING')
  const match = type.match(/^enum\((.*)\)$/i);
  if (!match) return ['ADMIN'];
  return match[1]
    .split(',')
    .map(s => s.trim().replace(/^'(.*)'$/, '$1').toUpperCase())
    .filter(Boolean);
}

// GET liste des utilisateurs (sans mot de passe)
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT id, nom, role FROM utilisateurs ORDER BY id DESC');
    res.json(rows);
  } catch (e) {
    console.error('[UTILISATEURS][LIST] Erreur:', e.message);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// GET liste des rôles (basée sur l'ENUM de la colonne)
router.get('/roles', async (req, res) => {
  try {
    const roles = await fetchAllowedRoles();
    res.json(roles);
  } catch (e) {
    console.error('[UTILISATEURS][ROLES] Erreur:', e.message);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// POST créer un utilisateur
router.post('/', async (req, res) => {
  const { nom, password, role } = req.body;
  if (!nom || !password) {
    return res.status(400).json({ message: 'Nom et mot de passe requis' });
  }
  let finalRole = (role || '').toUpperCase();
  try {
    const allowed = await fetchAllowedRoles();
    if (!finalRole) finalRole = allowed[0] || 'ADMIN';
    if (!allowed.includes(finalRole)) {
      return res.status(400).json({ message: `Rôle invalide. Rôles autorisés: ${allowed.join(', ')}` });
    }
    // Vérifier unicité
    const [exist] = await db.promise().query('SELECT id FROM utilisateurs WHERE nom = ?', [nom]);
    if (exist.length) {
      return res.status(409).json({ message: 'Nom déjà utilisé' });
    }
    const hash = await bcrypt.hash(password, 10);
    const [result] = await db.promise().query('INSERT INTO utilisateurs (nom, password, role) VALUES (?,?,?)', [nom, hash, finalRole]);
    res.status(201).json({ id: result.insertId, nom, role: finalRole });
  } catch (e) {
    console.error('[UTILISATEURS][CREATE] Erreur:', e.message);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// PUT mise à jour (nom, rôle, mot de passe)
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { nom, password, role } = req.body;
  if (!nom && !password && !role) {
    return res.status(400).json({ message: 'Aucun champ à mettre à jour' });
  }
  try {
    // Construire dynamique
    const sets = []; const params = [];
    if (nom) { sets.push('nom = ?'); params.push(nom); }
    if (role) {
      const allowed = await fetchAllowedRoles();
      const finalRole = role.toUpperCase();
      if (!allowed.includes(finalRole)) {
        return res.status(400).json({ message: `Rôle invalide. Rôles autorisés: ${allowed.join(', ')}` });
      }
      sets.push('role = ?'); params.push(finalRole);
    }
    if (password) {
      const hash = await bcrypt.hash(password, 10);
      sets.push('password = ?'); params.push(hash);
    }
    params.push(id);
    const [result] = await db.promise().query(`UPDATE utilisateurs SET ${sets.join(', ')} WHERE id = ?`, params);
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Utilisateur introuvable' });
    res.json({ message: 'Utilisateur mis à jour' });
  } catch (e) {
    console.error('[UTILISATEURS][UPDATE] Erreur:', e.message);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// PATCH réinitialiser uniquement mot de passe
router.patch('/:id/password', async (req, res) => {
  const { id } = req.params;
  const { password } = req.body;
  if (!password) return res.status(400).json({ message: 'Mot de passe requis' });
  try {
    const hash = await bcrypt.hash(password, 10);
    const [result] = await db.promise().query('UPDATE utilisateurs SET password = ? WHERE id = ?', [hash, id]);
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Utilisateur introuvable' });
    res.json({ message: 'Mot de passe réinitialisé' });
  } catch (e) {
    console.error('[UTILISATEURS][RESET PASSWORD] Erreur:', e.message);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// DELETE suppression (empêcher suppression de soi-même)
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  if (parseInt(id,10) === req.user.id) {
    return res.status(400).json({ message: 'Impossible de supprimer votre propre compte' });
  }
  try {
    const [result] = await db.promise().query('DELETE FROM utilisateurs WHERE id = ?', [id]);
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Utilisateur introuvable' });
    res.json({ message: 'Utilisateur supprimé' });
  } catch (e) {
    console.error('[UTILISATEURS][DELETE] Erreur:', e.message);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

module.exports = router;
