# Guide d'Import des Clients Individuels

## 📋 Structure du fichier source

Le système est configuré pour votre fichier Excel spécifique avec **41 colonnes (A à AO)**.

### Colonnes extraites automatiquement

| Position Excel | Données extraites | Obligatoire |
|----------------|-------------------|-------------|
| **Colonne B** | N° de Police | ✅ Oui |
| **Colonne F** | Nom du Client | ❌ Non (N/A si vide) |
| **Colonne R** | Prime annuelle | ❌ Non (NULL si vide) |

### Banque saisie manuellement

La **colonne Banque** n'est pas dans le fichier source. Vous devrez la sélectionner manuellement lors de l'import car le client peut changer de banque au moment du paiement.

## 📊 Format du fichier

- **Format accepté**: `.xlsx` ou `.xls`
- **Nombre de colonnes**: 41 colonnes (A à AO)
- **Colonnes utilisées**: Seulement B, F, et R
- **Autres colonnes**: Automatiquement ignorées
- **Lignes vides**: Automatiquement ignorées
- **En-têtes**: Détectés automatiquement dans les 10 premières lignes

## ✅ Processus d'import en 2 étapes

### Étape 1: Sélection de la banque
1. Le système analyse votre fichier Excel (41 colonnes)
2. Extrait les colonnes B (Police), F (Client), R (Prime)
3. Affiche un aperçu des 5 premières lignes
4. **Vous sélectionnez la banque** dans une liste déroulante
5. Tous les clients seront attribués à cette banque

### Étape 2: Aperçu et confirmation
1. Vérification du mode d'import (Ajouter/Remplacer)
2. Aperçu final avec la banque sélectionnée
3. Confirmation de l'import

## 🎯 Modes d'import

### 1. Mode "Ajouter" (Recommandé)
- ✅ Conserve tous les clients existants
- ✅ Ajoute uniquement les nouveaux clients du fichier
- ✅ **Idéal pour mises à jour mensuelles**
- ⚠️ Peut créer des doublons si même N° police

### 2. Mode "Remplacer"
- ⚠️ **SUPPRIME TOUS les clients existants**
- ✅ Importe uniquement les clients du fichier
- ✅ Garantit une base propre
- ⚠️ **SAUVEGARDE OBLIGATOIRE AVANT**

## 📝 Étapes d'import détaillées

1. **📊 Exporter d'abord** vos données actuelles comme sauvegarde
2. Préparer votre fichier Excel complet (41 colonnes, pas de modification nécessaire)
3. Cliquer sur **"📥 Importer Excel"**
4. Sélectionner votre fichier
5. **Étape 1**: Choisir la banque dans la liste
   - Le système montre combien de clients ont été détectés
   - Aperçu des 5 premières lignes
   - Sélection de la banque obligatoire
6. **Étape 2**: Vérifier l'aperçu final
   - Choisir le mode (Ajouter/Remplacer)
   - Voir les 10 premières lignes avec la banque
7. Cliquer sur **"✓ Importer"**

## 💡 Cas d'usage typiques

### Mise à jour mensuelle - Même banque
1. Exportez le fichier complet de l'entreprise (41 colonnes)
2. Importez directement sans modification
3. Sélectionnez la banque principale
4. Mode **"Ajouter"**
5. Import en quelques secondes!

### Changement de banque
1. Exportez le fichier complet
2. À l'import, sélectionnez la **nouvelle banque**
3. Mode **"Remplacer"** pour tout réinitialiser
4. Ou mode **"Ajouter"** si vous voulez garder les anciennes données

### Plusieurs banques
Si vos clients sont répartis sur plusieurs banques:
1. Filtrez votre fichier Excel par banque (en dehors de l'application)
2. Importez chaque fichier séparément
3. Sélectionnez la banque correspondante à chaque import
4. Utilisez le mode **"Ajouter"** à chaque fois

## 🔧 Informations techniques

### Colonnes Excel exactes
- **Colonne B (index 1)**: N° de Police - Extrait automatiquement
- **Colonne F (index 5)**: Client - Extrait automatiquement  
- **Colonne R (index 17)**: Prime - Extrait automatiquement
- **Les 38 autres colonnes**: Ignorées

### Validation
- Au minimum, la **colonne B (N° Police)** doit être remplie
- Si colonne F vide → "N/A" est enregistré
- Si colonne R vide → NULL (pas de prime)
- Lignes sans N° Police → Automatiquement ignorées avec compteur

## ⚠️ Messages importants

### "X lignes ignorées (N° Police manquant)"
→ Normal: Certaines lignes de votre fichier n'ont pas de N° Police dans la colonne B

### "Veuillez sélectionner la banque"
→ La sélection de la banque est obligatoire à l'étape 1

### "Format invalide: Impossible de détecter la ligne d'en-tête"
→ Vérifiez que votre fichier a au moins 10 colonnes dans les 10 premières lignes

## 📞 Support

En cas de problème:
- Vérifiez que votre fichier a bien 41 colonnes
- Vérifiez que la colonne B contient les N° de Police
- Contactez l'administrateur système avec le message d'erreur exact

## 🎯 Avantages

- ✅ Import direct du fichier complet (41 colonnes) sans modification
- ✅ Flexibilité de la banque (changement possible chaque mois)
- ✅ Import rapide par batch (50 clients à la fois)
- ✅ Aperçu avant validation
- ✅ Compteur de lignes ignorées pour suivi
