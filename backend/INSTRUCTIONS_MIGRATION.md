# Instructions de migration - Détails des paiements

## Colonnes à ajouter à la table `paiements`

Pour activer les nouvelles fonctionnalités de la page État de cotisation, vous devez ajouter les colonnes suivantes à la table `paiements` :

1. **mode_paiement** : Type de paiement (virement, espèce, chèque)
2. **date_reglement** : Date effective du règlement

La colonne `numero_cheque` devrait déjà exister suite à une migration précédente.

## Exécution de la migration

### Option 1 : Via le script automatique (recommandé)

Assurez-vous que MySQL est démarré, puis exécutez :

```powershell
cd C:\Users\KSOMS\Desktop\AssurRec\backend
node scripts/migrate_add_paiement_details.js
```

### Option 2 : Manuellement via MySQL

Si vous préférez exécuter les commandes SQL manuellement :

```sql
USE assurrec;

-- Ajouter la colonne mode_paiement
ALTER TABLE paiements
ADD COLUMN mode_paiement ENUM('virement', 'espece', 'cheque') NULL DEFAULT 'virement';

-- Ajouter la colonne date_reglement
ALTER TABLE paiements
ADD COLUMN date_reglement DATE NULL;
```

## Vérification

Après la migration, vous pouvez vérifier que les colonnes ont été ajoutées :

```sql
DESCRIBE paiements;
```

Vous devriez voir :
- `mode_paiement` : enum('virement','espece','cheque')
- `date_reglement` : date
- `numero_cheque` : varchar(50)

## Fonctionnalités ajoutées dans l'interface

Une fois la migration effectuée, la page **État de cotisation** affichera :

✅ Un bouton d'expansion (▶/▼) sur chaque mois ayant des paiements  
✅ Détails dépliables par mois avec :
   - Mode de paiement (badge coloré : Virement, Espèce, Chèque)
   - Date de règlement
   - Numéro de chèque (si applicable)
   - Montant de chaque paiement

✅ Export Excel enrichi incluant tous les détails de paiement

✅ Vue d'impression professionnelle avec en-tête (préparé par, date d'édition)
