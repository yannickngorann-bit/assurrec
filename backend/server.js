const express = require("express");
const cors = require("cors");
const db = require("./db");
const path = require('path');
const fs = require('fs');
// Charger le .env du dossier backend, même si on lance depuis le parent
require("dotenv").config({ path: path.join(__dirname, '.env') });
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');

const app = express();

// Configuration CORS pour la production
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:3003',
  'http://localhost:5173',
  process.env.FRONTEND_URL // URL du frontend en production
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Autoriser les requêtes sans origine (comme Postman) en développement
    if (!origin && process.env.NODE_ENV !== 'production') {
      return callback(null, true);
    }
    if (allowedOrigins.indexOf(origin) !== -1 || !origin) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Routes par table
const societesRoutes = require('./societes');
const contratsIndividuelsRoutes = require('./contrats_individuels');
const facturesRoutes = require('./factures');
const individuelsRoutes = require('./individuels');
const paiementsRoutes = require('./paiements');
const paiementsIndividuelsRoutes = require('./paiements_individuels');
const interlocuteursRoutes = require('./interlocuteurs');
const utilisateursRoutes = require('./utilisateurs');
const reportingRoutes = require('./reporting');
const { router: alertesImpayesRoutes, initAlertsScheduler, generateAlerts } = require('./alertes_impayes');

app.use('/api/societes', societesRoutes);
app.use('/api/contrats_individuels', contratsIndividuelsRoutes);
app.use('/api/factures', facturesRoutes);
app.use('/api/individuels', individuelsRoutes);
app.use('/api/paiements', paiementsRoutes);
app.use('/api/paiements_individuels', paiementsIndividuelsRoutes);
console.log('[server] Mounting /api/interlocuteurs routes');
app.use('/api/interlocuteurs', interlocuteursRoutes);
console.log('[server] Mounting /api/utilisateurs routes');
app.use('/api/utilisateurs', utilisateursRoutes); // Gestion des utilisateurs (ADMIN)
console.log('[server] Mounting /api/reporting routes');
app.use('/api/reporting', reportingRoutes); // Reporting & taux de recouvrement
console.log('[server] Mounting /api/alertes_impayes routes');
app.use('/api/alertes_impayes', alertesImpayesRoutes);

// Optionnel: servir le frontend buildé (Vite) depuis le backend en production
// Activez en mettant SERVE_FRONTEND=true dans le .env et en plaçant le dossier frontend/dist
try {
  const serveFrontend = (process.env.SERVE_FRONTEND || '').toLowerCase() === 'true';
  const distPath = path.join(__dirname, '..', 'frontend', 'dist');
  if (serveFrontend && fs.existsSync(distPath)) {
    console.log('[server] SERVE_FRONTEND activé, distribution trouvée à', distPath);
    app.use(express.static(distPath));
    // Rediriger toutes les autres routes vers index.html pour le mode SPA
    app.get('*', (req, res, next) => {
      // Ne pas intercepter les routes /api
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
} catch (e) {
  console.warn('[server] Impossible de configurer le service du frontend:', e.message);
}

// Route test
app.get("/", (req, res) => {
  res.send("API Assurance en marche 🚀");
});

// Lancer le serveur
const PORT = process.env.PORT || 5000;

app.get('/api/dashboard-stats', async (req, res) => {
  try {
    // Exemple : requêtes SQL via ton module db
    const [encaissements] = await db.promise().query('SELECT SUM(montant) AS total FROM paiements');
    const [societes] = await db.promise().query('SELECT COUNT(*) AS total FROM societes');

    const totalEncaissements = encaissements[0].total || 0;
    const nombreSocietes = societes[0].total || 0;

    // Exemple calcul taux recouvrement (à adapter selon ta logique)
    const tauxRecouvrement = ((totalEncaissements / 1000000) * 100).toFixed(2); // Suppose objectif = 1M

    res.json({ totalEncaissements, tauxRecouvrement, nombreSocietes });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur lors du calcul des statistiques' });
  }
});


// Route Login
app.post('/api/auth/login', async (req, res) => {
  console.log('[LOGIN] Tentative de connexion:', req.body?.username);
  const { username, password } = req.body;
  try {
    const [user] = await db.promise().query('SELECT * FROM utilisateurs WHERE nom = ?', [username]);
    console.log('[LOGIN] Utilisateurs trouvés:', user.length);
    if (!user.length) return res.status(401).json({ message: 'Utilisateur non trouvé' });

    const validPassword = await bcrypt.compare(password, user[0].password);
    console.log('[LOGIN] Mot de passe valide:', validPassword);
    if (!validPassword) return res.status(401).json({ message: 'Mot de passe incorrect' });

    const token = jwt.sign(
      { id: user[0].id, role: user[0].role },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    console.log('[LOGIN] Connexion réussie pour:', username);
    res.json({ token, role: user[0].role });
  } catch (error) {
    console.error('[LOGIN] Erreur:', error);
    res.status(500).json({ error: error.message });
  }
});

// Route pour vérifier le token et renvoyer le payload (id, role)
const authMiddleware = require('./authMiddleware');
app.get('/api/auth/me', authMiddleware(), (req, res) => {
  // req.user contient le payload décodé du token (id, role, iat, exp)
  res.json({
    id: req.user.id,
    role: req.user.role,
    iat: req.user.iat,
    exp: req.user.exp
  });
});


app.listen(PORT, () => {
  console.log('Serveur démarré sur le port ' + PORT);
  // Initialiser le planificateur des alertes et faire un premier passage au démarrage
  // try { initAlertsScheduler(); } catch (e) { console.error('[server] Erreur init scheduler:', e.message); }
  // try { generateAlerts().then(()=> console.log('[server] Alertes impayés initialisées')).catch(()=>{}); } catch (e) {}
  console.log('[server] Mode simplifié: Alertes désactivées temporairement');
});

process.on('uncaughtException', (err) => {
  console.error('[FATAL] uncaughtException:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('[FATAL] unhandledRejection at:', promise, 'reason:', reason);
});

