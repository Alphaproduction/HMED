-- 🔥 v9.2.2: FIX - Les lignes NON SAISIES doivent avoir NULL au lieu de 0
-- Problème: DEFAULT 0 fait que calculateDowntime() retourne 60min pour lignes vides
-- Solution: DEFAULT NULL → calculateDowntime() retourne 0min

-- ⚠️ CRITIQUE: SQLite ne supporte PAS ALTER COLUMN
-- On doit recréer la table avec le bon schéma

-- Étape 1: Créer une nouvelle table avec DEFAULT NULL
CREATE TABLE IF NOT EXISTS production_data_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  production_date DATE NOT NULL,
  hour TEXT NOT NULL,
  team_number INTEGER NOT NULL,
  quantity_produced INTEGER DEFAULT NULL, -- 🔥 Changé: DEFAULT NULL au lieu de DEFAULT 0
  quantity_compliant INTEGER DEFAULT NULL, -- 🔥 Changé: DEFAULT NULL au lieu de DEFAULT 0
  quantity_rejected INTEGER GENERATED ALWAYS AS (quantity_produced - quantity_compliant) VIRTUAL,
  downtime_minutes REAL DEFAULT NULL, -- 🔥 Changé: DEFAULT NULL au lieu de DEFAULT 0
  downtime_justified INTEGER DEFAULT 0,
  fabrication_order TEXT DEFAULT '',
  batch_number TEXT DEFAULT '',
  rework_quantity INTEGER DEFAULT 0,
  operator_comment TEXT,
  hourly_objective INTEGER DEFAULT 2400, -- ✅ AJOUTÉ: Colonne manquante
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Étape 2: Copier les données existantes (0 → NULL si jamais saisi)
INSERT INTO production_data_new (
  id, production_date, hour, team_number,
  quantity_produced, quantity_compliant, downtime_minutes,
  downtime_justified, fabrication_order, batch_number, rework_quantity,
  operator_comment, hourly_objective, created_at, updated_at
)
SELECT 
  id, production_date, hour, team_number,
  CASE WHEN quantity_produced = 0 AND operator_comment IS NULL THEN NULL ELSE quantity_produced END,
  CASE WHEN quantity_compliant = 0 AND operator_comment IS NULL THEN NULL ELSE quantity_compliant END,
  CASE WHEN downtime_minutes = 0 AND operator_comment IS NULL THEN NULL ELSE downtime_minutes END,
  downtime_justified, fabrication_order, batch_number, rework_quantity,
  operator_comment, COALESCE(hourly_objective, 2400), created_at, updated_at
FROM production_data;

-- Étape 3: Supprimer l'ancienne table
DROP TABLE production_data;

-- Étape 4: Renommer la nouvelle table
ALTER TABLE production_data_new RENAME TO production_data;

-- Étape 5: Recréer les index
CREATE INDEX IF NOT EXISTS idx_production_date_hour ON production_data(production_date, hour);
CREATE INDEX IF NOT EXISTS idx_production_team ON production_data(team_number);
