# ASSURREC - Application de Gestion d'Assurance et Recouvrement

Application web complète pour la gestion des sociétés d'assurance, clients individuels, factures et suivi des paiements.

## 📋 Fonctionnalités

- 🏢 Gestion des sociétés et interlocuteurs
- 👤 Gestion des clients individuels (import Excel/CSV massif)
- 💰 Gestion des factures et paiements
- 📊 Tableau de bord avec statistiques et graphiques
- ⚠️ Système d'alertes pour les impayés
- 📈 Suivi mensuel des paiements (feuille de recouvrement)
- 🔐 Authentification sécurisée (JWT)
- 📱 Interface responsive (mobile-friendly)

## 🛠️ Technologies

### Frontend
- React 18
- Vite
- React Router
- Axios
- TailwindCSS
- Chart.js
- XLSX & PapaParse (import de fichiers)

### Backend
- Node.js
- Express
- MySQL
- JWT Authentication
- Bcrypt
- Node-cron (alertes automatiques)

## 📁 Structure du projet

```
AssurRec/
├── backend/                    # API Node.js/Express
│   ├── server.js              # Point d'entrée
│   ├── db.js                  # Configuration MySQL
│   ├── authMiddleware.js      # Middleware JWT
│   ├── *.js                   # Routes (societes, individuels, paiements, etc.)
│   ├── .env                   # Variables d'environnement (non versionné)
│   ├── .env.example           # Template pour .env
│   └── package.json
│
├── frontend/                   # Application React
│   ├── src/
│   │   ├── pages/             # Pages de l'application
│   │   ├── components/        # Composants réutilisables
│   │   ├── services/          # API calls (axios)
│   │   └── App.jsx            # Composant principal
│   ├── .env                   # Variables d'environnement (non versionné)
│   ├── .env.production        # Config production (non versionné)
│   ├── .env.example           # Template pour .env
│   └── package.json
│
├── database_schema.sql         # Schéma complet de la base de données
├── GUIDE_DEPLOIEMENT.md       # Guide complet de déploiement
├── GUIDE_IMPORT_CLIENTS.md    # Guide d'import Excel/CSV
└── README.md                  # Ce fichier
```

## 🚀 Installation locale

### Prérequis

- Node.js 16+ ([télécharger](https://nodejs.org/))
- MySQL 5.7+ ou MariaDB ([XAMPP](https://www.apachefriends.org/) recommandé)
- Git (optionnel)

### Étape 1: Cloner le projet

```bash
git clone https://github.com/votre-username/assurrec.git
cd assurrec
```

Ou téléchargez et décompressez le ZIP.

### Étape 2: Configurer la base de données

1. Démarrez MySQL (via XAMPP ou autre)
2. Créez la base de données:
   ```sql
   CREATE DATABASE assurrec CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
3. Importez le schéma:
   ```bash
   mysql -u root -p assurrec < database_schema.sql
   ```

### Étape 3: Configurer le Backend

```bash
cd backend
npm install

# Copiez .env.example vers .env
copy .env.example .env   # Windows
# ou
cp .env.example .env     # Mac/Linux
```

Éditez `backend/.env`:
```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASS=
DB_NAME=assurrec
JWT_SECRET=votre_secret_local_changez_moi
```

### Étape 4: Configurer le Frontend

```bash
cd ../frontend
npm install

# Copiez .env.example vers .env
copy .env.example .env   # Windows
# ou
cp .env.example .env     # Mac/Linux
```

Éditez `frontend/.env`:
```env
VITE_API_URL=http://localhost:5000/api
```

### Étape 5: Lancer l'application

**Terminal 1 - Backend:**
```bash
cd backend
npm start
```
Le backend démarre sur `http://localhost:5000`

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
```
Le frontend démarre sur `http://localhost:5173`

### Étape 6: Se connecter

Ouvrez votre navigateur: `http://localhost:5173`

**Identifiants par défaut:**
- Username: `admin`
- Password: `admin123`

⚠️ **Changez ce mot de passe immédiatement après la première connexion!**

## 📝 Import de clients

Consultez `GUIDE_IMPORT_CLIENTS.md` pour les détails complets.

**Format Excel/CSV attendu:**
- Colonne B: Numéro de police
- Colonne F: Nom complet du client
- Colonne R: Prime annuelle
- Banque: Optionnelle (détectée automatiquement ou choisie manuellement)

**Fonctionnalités:**
- Import de fichiers jusqu'à 100+ MB
- Prévisualisation avant import
- Mode "Ajouter" ou "Remplacer"
- Protection automatique des clients avec paiements (en mode remplacer)
- Traitement par lots pour éviter les timeouts

## 🔒 Sécurité

- Mots de passe hashés avec bcrypt
- Authentification JWT
- Protection CORS configurée
- Variables d'environnement pour les secrets
- Validation des entrées utilisateur

## 📦 Déploiement en production

Consultez **`GUIDE_DEPLOIEMENT.md`** pour les instructions détaillées.

**Options recommandées:**
1. **Vercel (Frontend) + Railway (Backend + MySQL)** - Gratuit pour commencer
2. **VPS** (Digital Ocean, Linode) - Contrôle total
3. **Hébergement mutualisé** - Économique mais limité

## 🆘 Support et dépannage

### Le frontend ne charge pas les données

1. Vérifiez que le backend est démarré (`http://localhost:5000`)
2. Vérifiez `VITE_API_URL` dans `frontend/.env`
3. Ouvrez la console (F12) pour voir les erreurs

### Erreur de connexion MySQL

1. Vérifiez que MySQL est démarré
2. Vérifiez les identifiants dans `backend/.env`
3. Vérifiez que le port est correct (3306 ou 3307)
4. Testez: `mysql -u root -p -h 127.0.0.1 -P 3306`

### Import de fichier échoue

1. Vérifiez la taille du fichier (limite: 50k lignes pour Excel)
2. Utilisez CSV pour les fichiers très volumineux
3. Vérifiez les colonnes B, F, R dans votre fichier
4. Consultez la console pour les erreurs détaillées

### Erreur 401 (Unauthorized)

1. Reconnectez-vous
2. Vérifiez que `JWT_SECRET` est défini dans `backend/.env`
3. Videz le localStorage du navigateur et reconnectez-vous

## 📊 Aperçu des fonctionnalités

### Dashboard
- Statistiques globales (sociétés, clients, factures)
- Graphiques de recouvrement
- Alertes impayés
- Taux de recouvrement mensuel

### Gestion Sociétés
- CRUD complet
- Gestion des interlocuteurs multiples
- Import Excel/CSV

### Clients Individuels
- Import massif (Excel/CSV)
- Recherche et filtrage
- Édition en masse
- Export des données

### Paiements
- Saisie rapide avec autocomplétion
- Historique complet
- Filtrage par date/client
- Calcul automatique des primes mensuelles

### Suivi Paiements (Feuille de recouvrement)
- Vue mensuelle (12 mois)
- Calcul automatique des sommes par client et par mois
- Filtrage: afficher uniquement les clients avec paiements
- Indicateurs visuels (montants payés)

### Reporting
- Taux de recouvrement global et par période
- Graphiques interactifs (Chart.js)
- Export des rapports
- Historique des relances

## 🔄 Mises à jour

Pour mettre à jour l'application:

```bash
# Backend
cd backend
npm install
npm start

# Frontend
cd frontend
npm install
npm run build  # Pour production
```

Si le schéma de base de données a changé, exécutez les migrations SQL fournies.

## 🧪 Tests

Pour tester l'application:

1. Importez le fichier `test_import_petit.csv` (5 clients de test)
2. Créez quelques paiements via la page "Paiements"
3. Vérifiez le suivi sur "Suivi Paiement Individuel"
4. Testez un nouvel import en mode "Remplacer" → vérifiez que les clients avec paiements sont conservés

## 📄 Licence

Ce projet est privé. Tous droits réservés.

## 👨‍💻 Développement

Développé pour la gestion d'assurance et de recouvrement.

**Contact**: [Votre email ou informations de contact]

---

**Bon déploiement! 🚀**
#   a s s u r r e c  
 