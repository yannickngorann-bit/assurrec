-- ============================================
-- SCHÉMA DE BASE DE DONNÉES - ASSURREC
-- ============================================
-- Ce fichier contient toutes les tables nécessaires
-- À exécuter sur votre hébergeur MySQL/MariaDB

-- Créer la base de données
CREATE DATABASE IF NOT EXISTS assurrec CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE assurrec;

-- ============================================
-- TABLE: users (Utilisateurs de l'application)
-- ============================================
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'user') DEFAULT 'user',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================
-- TABLE: societes (Compagnies d'assurance)
-- ============================================
CREATE TABLE IF NOT EXISTS societes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(255) NOT NULL,
  type VARCHAR(100),
  contact VARCHAR(255),
  nomInterlo VARCHAR(255),
  contactInterlo VARCHAR(255),
  fonction VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_nom (nom)
) ENGINE=InnoDB;

-- ============================================
-- TABLE: societe_interlocuteurs
-- ============================================
CREATE TABLE IF NOT EXISTS societe_interlocuteurs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  societe_id INT NOT NULL,
  nom VARCHAR(255) NOT NULL,
  contact VARCHAR(255),
  fonction VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_societe_id (societe_id),
  FOREIGN KEY (societe_id) REFERENCES societes(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================
-- TABLE: factures
-- ============================================
CREATE TABLE IF NOT EXISTS factures (
  id INT AUTO_INCREMENT PRIMARY KEY,
  societe_id INT NOT NULL,
  montant DECIMAL(15,2) NOT NULL,
  date_facture DATE,
  statut ENUM('pending', 'paid', 'overdue') DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_societe_id (societe_id),
  INDEX idx_date_facture (date_facture),
  FOREIGN KEY (societe_id) REFERENCES societes(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================
-- TABLE: paiements
-- ============================================
CREATE TABLE IF NOT EXISTS paiements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  facture_id INT NOT NULL,
  montant_paye DECIMAL(15,2) NOT NULL,
  date_paiement DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_facture_id (facture_id),
  INDEX idx_date_paiement (date_paiement),
  FOREIGN KEY (facture_id) REFERENCES factures(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================
-- TABLE: clients_individuels
-- ============================================
CREATE TABLE IF NOT EXISTS clients_individuels (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nom_complet VARCHAR(255) NOT NULL,
  numero_police VARCHAR(100),
  prime_annuelle DECIMAL(15,2) DEFAULT 0,
  nom_banque VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_nom (nom_complet),
  INDEX idx_police (numero_police)
) ENGINE=InnoDB;

-- ============================================
-- TABLE: paiements_individuels
-- ============================================
CREATE TABLE IF NOT EXISTS paiements_individuels (
  id INT AUTO_INCREMENT PRIMARY KEY,
  contrat_id INT NOT NULL,
  mois INT NOT NULL COMMENT 'Mois (1=Janvier, 12=Décembre)',
  annee INT NOT NULL COMMENT 'Année du paiement',
  montant DECIMAL(15,2) NOT NULL DEFAULT 0,
  date_paiement DATE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY unique_contrat_mois_annee (contrat_id, mois, annee),
  INDEX idx_contrat (contrat_id),
  INDEX idx_date (date_paiement),
  FOREIGN KEY (contrat_id) REFERENCES clients_individuels(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================
-- TABLE: alertes_impayes
-- ============================================
CREATE TABLE IF NOT EXISTS alertes_impayes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  facture_id INT NOT NULL,
  societe_id INT NULL,
  montant_du DECIMAL(10,2) NOT NULL,
  due_date DATE NOT NULL,
  days_overdue INT NOT NULL,
  niveau ENUM('INFO','WARNING','CRITICAL') NOT NULL,
  statut ENUM('OPEN','ACK','RESOLVED') NOT NULL DEFAULT 'OPEN',
  last_notified_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_facture (facture_id),
  INDEX idx_statut (statut),
  INDEX idx_niveau (niveau)
) ENGINE=InnoDB;

-- ============================================
-- TABLE: historique_relances
-- ============================================
CREATE TABLE IF NOT EXISTS historique_relances (
  id INT AUTO_INCREMENT PRIMARY KEY,
  alerte_id INT NOT NULL,
  user_id INT NULL,
  date_relance DATETIME NOT NULL,
  commentaire TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_alerte (alerte_id),
  FOREIGN KEY (alerte_id) REFERENCES alertes_impayes(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================
-- DONNÉES INITIALES
-- ============================================

-- Créer un utilisateur admin par défaut
-- Mot de passe: admin123 (à changer immédiatement après la première connexion)
-- Hash généré avec bcrypt
INSERT INTO users (username, password_hash, role) 
VALUES ('admin', '$2b$10$rQZ9vK4qM3gKxN5qGxYXyOxVzVfKqYl3J3VEZXvZXKxYXyOxVzVfK', 'admin')
ON DUPLICATE KEY UPDATE username=username;

-- ============================================
-- FIN DU SCHÉMA
-- ============================================
-- NOTES IMPORTANTES:
-- 1. Changez le mot de passe admin après la première connexion
-- 2. Configurez les variables d'environnement (.env) sur le serveur
-- 3. Vérifiez que le fuseau horaire MySQL correspond à votre localisation
-- ============================================
