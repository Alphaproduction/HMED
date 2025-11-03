-- Migration: Changer quantity_produced et quantity_compliant en TEXT pour supporter "00"
-- Date: 2025-03-11
-- Raison: Différencier "00" de "0" et "" (vide)

-- SQLite ne supporte pas ALTER COLUMN TYPE directement
-- Il faut recréer la table

-- 1. Créer une nouvelle table avec TEXT
CREATE TABLE IF NOT EXISTS production_data_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  production_date DATE NOT NULL,
  hour TEXT NOT NULL,
  team_number INTEGER NOT NULL,
  quantity_produced TEXT DEFAULT NULL,
  quantity_compliant TEXT DEFAULT NULL,
  downtime_minutes REAL DEFAULT 0,
  downtime_justified INTEGER DEFAULT 0,
  fabrication_order TEXT DEFAULT '',
  batch_number TEXT DEFAULT '',
  rework_quantity INTEGER DEFAULT 0,
  operator_comment TEXT,
  hourly_objective INTEGER DEFAULT 2400,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(production_date, hour, team_number)
);

-- 2. Copier les données existantes (convertir INTEGER en TEXT)
INSERT INTO production_data_new 
  (id, production_date, hour, team_number, quantity_produced, quantity_compliant, 
   downtime_minutes, downtime_justified, fabrication_order, batch_number, 
   rework_quantity, operator_comment, hourly_objective, created_at, updated_at)
SELECT 
  id, production_date, hour, team_number,
  CASE 
    WHEN quantity_produced IS NULL THEN NULL
    WHEN quantity_produced = -999999 THEN '00'  -- Convertir l'ancien code spécial
    ELSE CAST(quantity_produced AS TEXT)
  END,
  CASE 
    WHEN quantity_compliant IS NULL THEN NULL
    WHEN quantity_compliant = -999999 THEN '00'  -- Convertir l'ancien code spécial
    ELSE CAST(quantity_compliant AS TEXT)
  END,
  downtime_minutes, downtime_justified, fabrication_order, batch_number,
  rework_quantity, operator_comment, 
  COALESCE(hourly_objective, 2400),
  created_at, updated_at
FROM production_data;

-- 3. Supprimer l'ancienne table
DROP TABLE production_data;

-- 4. Renommer la nouvelle table
ALTER TABLE production_data_new RENAME TO production_data;

-- 5. Recréer les index
CREATE INDEX IF NOT EXISTS idx_production_date ON production_data(production_date);
CREATE INDEX IF NOT EXISTS idx_production_date_team ON production_data(production_date, team_number);
CREATE INDEX IF NOT EXISTS idx_production_hour_team ON production_data(hour, team_number);
