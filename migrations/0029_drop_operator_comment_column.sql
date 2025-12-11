-- Migration 0029: Suppression colonne operator_comment dans production_data
-- Date: 2025-12-11
-- Objectif: FINALISER migration D3 - Les commentaires sont dans comments_store uniquement

-- ⚠️ SQLite ne supporte pas ALTER TABLE DROP COLUMN directement pour les anciennes versions
-- Solution: Créer nouvelle table sans operator_comment, copier données, supprimer ancienne, renommer

-- 1️⃣ Créer nouvelle table sans operator_comment
CREATE TABLE production_data_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  production_date DATE NOT NULL,
  hour TEXT NOT NULL,
  team_number INTEGER NOT NULL,
  quantity_produced INTEGER DEFAULT NULL,
  quantity_compliant INTEGER DEFAULT NULL,
  downtime_minutes REAL DEFAULT NULL,
  fabrication_order TEXT DEFAULT '',
  batch_number TEXT DEFAULT '',
  rework_quantity INTEGER DEFAULT 0,
  hourly_objective INTEGER DEFAULT 2400,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  downtime_justified INTEGER DEFAULT 0,
  impactTRS INTEGER DEFAULT 1,
  impactTRG INTEGER DEFAULT 1,
  supervisor_comment TEXT DEFAULT '',
  UNIQUE(production_date, hour, team_number)
);

-- 2️⃣ Copier TOUTES les données (sans operator_comment)
INSERT INTO production_data_new (
  id, production_date, hour, team_number,
  quantity_produced, quantity_compliant, downtime_minutes,
  fabrication_order, batch_number, rework_quantity,
  hourly_objective, created_at, updated_at,
  downtime_justified, impactTRS, impactTRG, supervisor_comment
)
SELECT 
  id, production_date, hour, team_number,
  quantity_produced, quantity_compliant, downtime_minutes,
  fabrication_order, batch_number, rework_quantity,
  hourly_objective, created_at, updated_at,
  downtime_justified, impactTRS, impactTRG, supervisor_comment
FROM production_data;

-- 3️⃣ Supprimer ancienne table
DROP TABLE production_data;

-- 4️⃣ Renommer nouvelle table
ALTER TABLE production_data_new RENAME TO production_data;

-- 5️⃣ Recréer les index
CREATE INDEX IF NOT EXISTS idx_production_date ON production_data(production_date);
CREATE INDEX IF NOT EXISTS idx_production_hour ON production_data(hour);
CREATE INDEX IF NOT EXISTS idx_production_team ON production_data(team_number);
