-- Configuration des équipes et pauses
CREATE TABLE IF NOT EXISTS team_config (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  team_number INTEGER NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS break_config (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  break_time TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 30,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Données de production horaire
CREATE TABLE IF NOT EXISTS production_data (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  production_date DATE NOT NULL,
  hour TEXT NOT NULL, -- Format HH:MM
  team_number INTEGER NOT NULL,
  quantity_produced INTEGER DEFAULT 0,
  quantity_compliant INTEGER DEFAULT 0,
  quantity_rejected INTEGER GENERATED ALWAYS AS (quantity_produced - quantity_compliant) VIRTUAL,
  downtime_minutes REAL DEFAULT 0,
  operator_comment TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Table pour stocker les suggestions IA
CREATE TABLE IF NOT EXISTS ai_suggestions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  production_data_id INTEGER NOT NULL,
  downtime_minutes REAL NOT NULL,
  suggested_cause TEXT NOT NULL,
  suggested_action TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (production_data_id) REFERENCES production_data(id)
);

-- Configuration système (cadence théorique, etc.)
CREATE TABLE IF NOT EXISTS system_config (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  config_key TEXT UNIQUE NOT NULL,
  config_value TEXT NOT NULL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Index pour optimiser les performances
CREATE INDEX IF NOT EXISTS idx_production_date_hour ON production_data(production_date, hour);
CREATE INDEX IF NOT EXISTS idx_production_team ON production_data(team_number);
CREATE INDEX IF NOT EXISTS idx_ai_suggestions_production ON ai_suggestions(production_data_id);

-- Données initiales
INSERT OR IGNORE INTO team_config (team_number, start_time, end_time) VALUES 
  (1, '05:00', '13:00'),
  (2, '13:00', '21:00');

INSERT OR IGNORE INTO break_config (break_time, duration_minutes) VALUES 
  ('10:00', 30),
  ('17:30', 30);

INSERT OR IGNORE INTO system_config (config_key, config_value) VALUES 
  ('theoretical_rate', '40'),
  ('company_name', 'Production Cosmétique'),
  ('timezone', 'Europe/Paris');