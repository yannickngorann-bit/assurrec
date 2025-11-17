# Alertes d'impayés (backend)

Ce module ajoute la gestion des alertes d'impayés à l'API.

## Configuration (.env)

Variables optionnelles avec valeurs par défaut:

- ALERTS_DUE_DAYS=30 (échéance = date_facture + 30j)
- ALERTS_WARNING_AFTER_DAYS=7 (niveau WARNING à partir de 7j de retard)
- ALERTS_CRITICAL_AFTER_DAYS=30 (niveau CRITICAL à partir de 30j de retard)

## Table créée

`alertes_impayes`:
- id, facture_id, societe_id, montant_du, due_date, days_overdue, niveau (INFO|WARNING|CRITICAL), statut (OPEN|ACK|RESOLVED), timestamps
- contrainte unique: une alerte par facture (facture_id)

## API

- GET /api/alertes_impayes?statut=OPEN|ACK|RESOLVED&niveau=INFO|WARNING|CRITICAL&societe_id=ID
- POST /api/alertes_impayes/generate (ADMIN)
- POST /api/alertes_impayes/:id/ack (auth)
- POST /api/alertes_impayes/:id/resolve (ADMIN)

## Génération automatique

Un cron quotidien (08:00) génère/actualise les alertes (via node-cron).

## Règles de calcul

Pour chaque facture: reste_du = montant_facture - somme(paiements.montant_paye). Si reste_du > 0:
- due_date = date_facture + ALERTS_DUE_DAYS
- days_overdue = max(0, aujourd'hui - due_date)
- niveau = INFO | WARNING | CRITICAL selon days_overdue

Les alertes existantes sont mises à jour. Celles dont le reste dû devient 0 sont marquées RESOLVED.
