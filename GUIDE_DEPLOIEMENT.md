# 🚀 GUIDE DE DÉPLOIEMENT - ASSURREC

Ce guide vous explique comment mettre en ligne votre application de gestion d'assurance et de recouvrement.

## 📋 Table des matières
1. [Prérequis](#prérequis)
2. [Option 1: Hébergement mutualisé (Hostinger, OVH)](#option-1-hébergement-mutualisé)
3. [Option 2: Hébergement moderne (Vercel + Railway/Render)](#option-2-hébergement-moderne)
4. [Option 3: VPS (Serveur dédié)](#option-3-vps)
5. [Configuration finale](#configuration-finale)

---

## ✅ Prérequis

Avant de déployer, assurez-vous d'avoir:
- [ ] Un compte chez un hébergeur web
- [ ] Un nom de domaine (optionnel mais recommandé)
- [ ] Accès à votre base de données MySQL
- [ ] Les fichiers de votre projet prêts

---

## 🏢 Option 1: Hébergement mutualisé (Hostinger, OVH, LWS Starter, etc.)

Cette option est **simple** et **économique** pour les petites équipes.

### Étape 1: Préparer la base de données

1. Connectez-vous à **phpMyAdmin** de votre hébergeur
2. Créez une nouvelle base de données (ex: `assurrec`)
3. Importez le fichier `database_schema.sql` fourni
4. Notez vos identifiants MySQL:
   - Hôte (ex: `localhost` ou `mysql-1234.hosting.com`)
   - Utilisateur (ex: `u123456_assur`)
   - Mot de passe
   - Nom de la base de données

### Étape 2: Déployer le Backend

**⚠️ Important (LWS Starter)**: la formule Starter ne supporte pas l'exécution d'applications Node.js côté serveur. Vous devez:
- héberger le backend ailleurs (Railway/Render/VPS) et déployer uniquement le frontend statique sur LWS, OU
- upgrader vers une offre LWS avec support Node.js ou un VPS.

Résumé recommandé pour LWS Starter:
- Backend: Railway (gratuit) → URL: `https://votre-backend.railway.app`
- Base de données: MySQL Railway (ou Render) pour éviter les connexions externes bloquées
- Frontend: LWS (upload du dossier `dist/`) avec `.htaccess` déjà fourni
- Config frontend (`.env.production`): `VITE_API_URL=https://votre-backend.railway.app/api`

Si votre hébergeur supporte Node.js:

1. Uploadez le dossier `backend/` via FTP ou File Manager
2. Créez le fichier `.env` sur le serveur:
   ```env
   DB_HOST=votre-hote-mysql
   DB_PORT=3306
   DB_USER=votre-utilisateur
   DB_PASS=votre-mot-de-passe
   DB_NAME=assurrec
   JWT_SECRET=changez_ce_secret_en_production_123456789
   ALERTS_DUE_DAYS=30
   ALERTS_WARNING_AFTER_DAYS=7
   ALERTS_CRITICAL_AFTER_DAYS=30
   ```
3. Installez les dépendances: `npm install`
4. Démarrez le serveur: `npm start`

### Cas spécifique: LWS Starter (sans Node.js)

1. Déployez le backend sur Railway (voir Option 2 ci-dessous)
2. Dans `frontend/.env.production`, mettez:
   ```env
   VITE_API_URL=https://<votre-backend-railway>.railway.app/api
   ```
3. Build puis uploadez `frontend/dist/` chez LWS (dans `www/` ou `public_html/`)
4. Assurez-vous que le fichier `frontend/public/.htaccess` a bien été déployé (gère le routage React)
5. Dans le backend, mettez `FRONTEND_URL=https://votre-domaine-LWS` pour CORS

### Étape 3: Déployer le Frontend

1. **Construisez le frontend localement**:
   ```bash
   cd frontend
   npm install
   npm run build
   ```

2. Le dossier `dist/` contient votre application compilée

3. Modifiez le fichier `.env.production` avec l'URL de votre backend:
   ```env
   VITE_API_URL=https://votre-domaine.com/api
   ```
   ou si backend sur sous-domaine:
   ```env
   VITE_API_URL=https://api.votre-domaine.com/api
   ```

4. Rebuilder: `npm run build`

5. Uploadez le contenu de `frontend/dist/` à la racine de votre site (généralement `public_html/`)

### Étape 4: Configuration finale

1. Si votre backend est sur un port spécifique (ex: 5000), configurez un **reverse proxy** dans votre hébergeur
2. Testez votre application: `https://votre-domaine.com`
3. Changez le mot de passe admin par défaut

---

## 🌐 Option 2: Hébergement moderne (Recommandé)

Cette solution utilise des services cloud modernes - **GRATUIT** pour commencer!

### Frontend: Vercel (Gratuit)

**Vercel** est parfait pour les applications React/Vite.

1. **Créez un compte sur [vercel.com](https://vercel.com)**

2. **Connectez votre dépôt Git**:
   - Initialisez Git dans votre projet:
     ```bash
     cd AssurRec
     git init
     git add .
     git commit -m "Initial commit"
     ```
   - Créez un dépôt sur GitHub/GitLab
   - Poussez votre code:
     ```bash
     git remote add origin https://github.com/votre-username/assurrec.git
     git push -u origin main
     ```

3. **Importez le projet sur Vercel**:
   - Cliquez "New Project"
   - Sélectionnez votre dépôt
   - Configurez:
     - **Framework Preset**: Vite
     - **Root Directory**: `frontend`
     - **Build Command**: `npm run build`
     - **Output Directory**: `dist`
   
4. **Ajoutez les variables d'environnement**:
   - Dans Settings → Environment Variables
   - Ajoutez: `VITE_API_URL` = `https://votre-backend-url.railway.app/api`

5. **Déployez**: Vercel déploie automatiquement!

Votre frontend sera accessible sur: `https://votre-projet.vercel.app`

### Backend: Railway.app ou Render.com (Gratuit)

#### Option A: Railway.app

1. **Créez un compte sur [railway.app](https://railway.app)**

2. **Créez un nouveau projet**:
   - Cliquez "New Project"
   - Sélectionnez "Deploy from GitHub repo"
   - Choisissez votre dépôt

3. **Configurez le backend**:
   - Root Directory: `backend`
   - Start Command: `npm start`

4. **Ajoutez MySQL**:
   - Dans votre projet, cliquez "+ New"
   - Sélectionnez "Database" → "MySQL"
   - Railway crée automatiquement la base de données

5. **Configurez les variables d'environnement**:
   ```env
   DB_HOST=${{MySQL.MYSQL_HOST}}
   DB_PORT=${{MySQL.MYSQL_PORT}}
   DB_USER=${{MySQL.MYSQL_USER}}
   DB_PASS=${{MySQL.MYSQL_PASSWORD}}
   DB_NAME=${{MySQL.MYSQL_DATABASE}}
   JWT_SECRET=votre_secret_production_tres_securise
   ```

6. **Importez le schéma de base de données**:
   - Utilisez le client MySQL intégré de Railway
   - Copiez-collez le contenu de `database_schema.sql`
   - Exécutez

7. **Déployez**: Railway déploie automatiquement!

Votre backend sera sur: `https://votre-projet.railway.app`

#### Option B: Render.com

1. **Créez un compte sur [render.com](https://render.com)**

2. **Créez un Web Service**:
   - New → Web Service
   - Connectez votre dépôt GitHub
   - Configurez:
     - **Name**: assurrec-backend
     - **Root Directory**: `backend`
     - **Build Command**: `npm install`
     - **Start Command**: `npm start`
     - **Plan**: Free

3. **Créez une base de données PostgreSQL OU MySQL externe**:
   - Pour MySQL gratuit: utilisez [FreeSQLDatabase](https://www.freesqldatabase.com/)
   - Ou prenez un plan payant Render PostgreSQL

4. **Ajoutez les variables d'environnement** dans l'onglet Environment

5. **Déployez**

### Avantages de cette option:
✅ Gratuit pour commencer
✅ Déploiement automatique via Git
✅ SSL/HTTPS inclus
✅ Scaling automatique
✅ Logs et monitoring

---

## 🖥️ Option 3: VPS (Serveur dédié)

Pour un **contrôle total**, utilisez un VPS (Digital Ocean, Linode, AWS EC2).

### Étape 1: Préparer le serveur

```bash
# Connectez-vous en SSH
ssh root@votre-ip-serveur

# Mettez à jour le système
apt update && apt upgrade -y

# Installez Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt install -y nodejs

# Installez MySQL
apt install -y mysql-server

# Installez Nginx (reverse proxy)
apt install -y nginx

# Installez PM2 (gestionnaire de processus)
npm install -g pm2
```

### Étape 2: Configurer MySQL

```bash
# Sécurisez MySQL
mysql_secure_installation

# Connectez-vous à MySQL
mysql -u root -p

# Créez la base de données et l'utilisateur
CREATE DATABASE assurrec CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'assurrec_user'@'localhost' IDENTIFIED BY 'mot_de_passe_fort';
GRANT ALL PRIVILEGES ON assurrec.* TO 'assurrec_user'@'localhost';
FLUSH PRIVILEGES;
EXIT;

# Importez le schéma
mysql -u root -p assurrec < /chemin/vers/database_schema.sql
```

### Étape 3: Déployer le Backend

```bash
# Créez un dossier pour l'application
mkdir -p /var/www/assurrec
cd /var/www/assurrec

# Clonez votre projet (ou uploadez via FTP)
git clone https://github.com/votre-username/assurrec.git .

# Configurez le backend
cd backend
npm install --production

# Créez le fichier .env
nano .env
```

Contenu du `.env`:
```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=assurrec_user
DB_PASS=mot_de_passe_fort
DB_NAME=assurrec
JWT_SECRET=secret_production_tres_securise_changez_moi
NODE_ENV=production
```

```bash
# Démarrez avec PM2
pm2 start server.js --name assurrec-backend
pm2 save
pm2 startup
```

### Étape 4: Déployer le Frontend

```bash
cd /var/www/assurrec/frontend

# Créez .env.production
nano .env.production
```

Contenu:
```env
VITE_API_URL=https://votre-domaine.com/api
```

```bash
# Construisez le frontend
npm install
npm run build

# Copiez vers Nginx
cp -r dist/* /var/www/html/
```

### Étape 5: Configurer Nginx

```bash
nano /etc/nginx/sites-available/assurrec
```

Contenu:
```nginx
server {
    listen 80;
    server_name votre-domaine.com;

    # Frontend
    location / {
        root /var/www/html;
        try_files $uri $uri/ /index.html;
    }

    # Backend API
    location /api {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

```bash
# Activez le site
ln -s /etc/nginx/sites-available/assurrec /etc/nginx/sites-enabled/
nginx -t
systemctl restart nginx
```

### Étape 6: Installer SSL (HTTPS)

```bash
# Installez Certbot
apt install -y certbot python3-certbot-nginx

# Obtenez un certificat SSL gratuit
certbot --nginx -d votre-domaine.com

# Renouvellement automatique
certbot renew --dry-run
```

---

## 🔧 Configuration finale

### 1. Changez le mot de passe admin

Connectez-vous à l'application avec:
- **Username**: `admin`
- **Password**: `admin123`

**⚠️ CHANGEZ IMMÉDIATEMENT CE MOT DE PASSE!**

### 2. Testez les fonctionnalités

- [ ] Connexion/Déconnexion
- [ ] Import de clients (Excel/CSV)
- [ ] Création de paiements
- [ ] Suivi des paiements
- [ ] Génération de rapports

### 3. Sauvegardez régulièrement

**Automatisez les sauvegardes MySQL**:
```bash
# Créez un script de backup
nano /root/backup-assurrec.sh
```

Contenu:
```bash
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
mysqldump -u assurrec_user -p'mot_de_passe' assurrec > /backup/assurrec_$DATE.sql
# Garder seulement les 7 derniers jours
find /backup -name "assurrec_*.sql" -mtime +7 -delete
```

```bash
chmod +x /root/backup-assurrec.sh

# Ajoutez au cron (tous les jours à 2h du matin)
crontab -e
```
Ajoutez: `0 2 * * * /root/backup-assurrec.sh`

---

## 🆘 Dépannage

### Le frontend ne se connecte pas au backend

1. Vérifiez `VITE_API_URL` dans `.env.production`
2. Vérifiez les CORS dans `backend/server.js`
3. Ouvrez la console du navigateur (F12) pour voir les erreurs

### Erreur de base de données

1. Vérifiez les identifiants dans `.env`
2. Vérifiez que MySQL est démarré
3. Vérifiez que les tables existent: `SHOW TABLES;`

### Le backend ne démarre pas

1. Vérifiez les logs: `pm2 logs assurrec-backend`
2. Vérifiez que le port 5000 est libre: `netstat -tulpn | grep 5000`
3. Vérifiez les dépendances: `npm install`

---

## 📞 Besoin d'aide?

Pour choisir la meilleure option pour vous:

| Option | Coût | Difficulté | Idéal pour |
|--------|------|-----------|-----------|
| **Option 1** (Mutualisé) | 5-15€/mois | ⭐⭐ | Sites vitrines, limites Node.js |
| **Option 2** (Vercel+Railway) | Gratuit puis 5-20€/mois | ⭐ | **RECOMMANDÉ** - PME, startups |
| **Option 3** (VPS) | 5-50€/mois | ⭐⭐⭐ | Grandes équipes, contrôle total |

**Recommandation**: Commencez avec **Option 2** (Vercel + Railway) - gratuit, facile, et évolutif!

---

## ✅ Checklist finale

Avant de mettre en production:

- [ ] Base de données créée et schéma importé
- [ ] Variables d'environnement configurées (`.env`)
- [ ] Mot de passe admin changé
- [ ] HTTPS/SSL activé
- [ ] Sauvegardes automatiques configurées
- [ ] Tests de toutes les fonctionnalités
- [ ] Documentation remise à l'équipe

**Félicitations! Votre application est maintenant en ligne! 🎉**
