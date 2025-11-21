-- Migration 0018: Nettoyer doublons et ajouter contrainte UNIQUE
-- Date: 2025-11-21
-- Objectif: Éliminer les lignes dupliquées et empêcher les futures duplications

-- 🔍 DIAGNOSTIC INITIAL
-- Problème: Plusieurs lignes existent pour même (production_date, hour, team_number)
-- Exemple: 05h-06h a 12 doublons, 06h-07h a 7 doublons
-- Cause: Pas de contrainte UNIQUE sur (production_date, hour, team_number)

-- ÉTAPE 1: Créer table temporaire avec contrainte UNIQUE
CREATE TABLE production_data_temp (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  production_date DATE NOT NULL,
  hour TEXT NOT NULL,
  team_number INTEGER NOT NULL,
  quantity_produced INTEGER DEFAULT NULL,
  quantity_compliant INTEGER DEFAULT NULL,
  quantity_rejected INTEGER GENERATED ALWAYS AS (quantity_produced - quantity_compliant) VIRTUAL,
  downtime_minutes REAL DEFAULT NULL,
  fabrication_order TEXT DEFAULT '',
  batch_number TEXT DEFAULT '',
  rework_quantity INTEGER DEFAULT 0,
  operator_comment TEXT,
  hourly_objective INTEGER DEFAULT 2400,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  downtime_justified INTEGER DEFAULT 0,
  impactTRS INTEGER DEFAULT 1,
  impactTRG INTEGER DEFAULT 1,
  -- 🔥 CONTRAINTE UNIQUE pour empêcher doublons
  UNIQUE(production_date, hour, team_number)
);

-- ÉTAPE 2: Copier UNIQUEMENT la ligne la plus récente de chaque groupe
-- Utilise MAX(id) pour garder la dernière ligne insérée
-- ⚠️ Ne pas inclure quantity_rejected (colonne VIRTUAL)
INSERT INTO production_data_temp (
  id, production_date, hour, team_number,
  quantity_produced, quantity_compliant,
  downtime_minutes, fabrication_order, batch_number,
  rework_quantity, operator_comment, hourly_objective,
  created_at, updated_at,
  downtime_justified, impactTRS, impactTRG
)
  SELECT 
    id, production_date, hour, team_number,
    quantity_produced, quantity_compliant,
    downtime_minutes, fabrication_order, batch_number,
    rework_quantity, operator_comment, hourly_objective,
    created_at, updated_at,
    downtime_justified, impactTRS, impactTRG
  FROM production_data 
  WHERE id IN (
    SELECT MAX(id) 
    FROM production_data 
    GROUP BY production_date, hour, team_number
  );

-- ÉTAPE 3: Supprimer ancienne table
DROP TABLE production_data;

-- ÉTAPE 4: Renommer la nouvelle table
ALTER TABLE production_data_temp RENAME TO production_data;

-- ÉTAPE 5: Recréer les index (si nécessaire)
CREATE INDEX IF NOT EXISTS idx_production_date ON production_data(production_date);
CREATE INDEX IF NOT EXISTS idx_hour_team ON production_data(hour, team_number);

-- ✅ RÉSULTAT ATTENDU:
-- - Doublons éliminés (une seule ligne par date/heure/équipe)
-- - Contrainte UNIQUE empêche futures duplications
-- - Ligne la plus récente conservée (MAX(id))
