-- Migration 0007: Table robuste pour l'état complet de la colonne d'arrêt
-- Objectif: Persister TOUT l'état visuel et les données de la colonne d'arrêt
-- Chaque ligne = une cellule d'arrêt pour une heure/équipe/date spécifique

CREATE TABLE IF NOT EXISTS downtime_column_state (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  production_date DATE NOT NULL,
  hour TEXT NOT NULL,
  team_number INTEGER NOT NULL,
  
  -- Données de calcul
  downtime_minutes REAL NOT NULL DEFAULT 0,
  quantity_produced INTEGER,
  hourly_objective INTEGER,
  
  -- État de justification
  is_justified INTEGER NOT NULL DEFAULT 0,  -- 0=non justifié, 1=justifié
  justification_text TEXT,
  justification_category TEXT,
  justification_priority TEXT,
  
  -- État visuel
  display_text TEXT,              -- Texte affiché dans la cellule
  background_color TEXT,          -- Couleur de fond
  text_color TEXT,                -- Couleur du texte
  is_blinking INTEGER DEFAULT 0,  -- 0=pas de clignotement, 1=clignotement actif
  
  -- Métadonnées
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  -- Contrainte d'unicité : une seule entrée par date/heure/équipe
  UNIQUE(production_date, hour, team_number)
);

-- Index pour accélération des requêtes
CREATE INDEX IF NOT EXISTS idx_downtime_state_date_team ON downtime_column_state(production_date, team_number);
CREATE INDEX IF NOT EXISTS idx_downtime_state_date ON downtime_column_state(production_date);
CREATE INDEX IF NOT EXISTS idx_downtime_state_justified ON downtime_column_state(is_justified);

-- Trigger pour mise à jour automatique de updated_at
CREATE TRIGGER IF NOT EXISTS update_downtime_state_timestamp 
AFTER UPDATE ON downtime_column_state
BEGIN
  UPDATE downtime_column_state 
  SET updated_at = CURRENT_TIMESTAMP 
  WHERE id = NEW.id;
END;
