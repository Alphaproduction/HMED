-- Migration 0009: Ajout de la colonne hourly_objective
-- Date: 2025-11-02
-- Description: Stocker l'objectif horaire avec chaque ligne de production
--              pour permettre un calcul précis du downtime dans l'historique

-- Ajouter la colonne hourly_objective avec valeur par défaut 2400
ALTER TABLE production_data ADD COLUMN hourly_objective INTEGER DEFAULT 2400;

-- Mettre à jour les lignes existantes pour utiliser 2400 si NULL
UPDATE production_data SET hourly_objective = 2400 WHERE hourly_objective IS NULL;

-- Créer un index pour améliorer les performances des requêtes d'agrégation
CREATE INDEX IF NOT EXISTS idx_production_hourly_objective ON production_data(hourly_objective);
