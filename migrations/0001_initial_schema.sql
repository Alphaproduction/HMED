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
  downtime_justified INTEGER DEFAULT 0, -- 0 = non justifié, 1 = justifié
  fabrication_order TEXT DEFAULT '',
  batch_number TEXT DEFAULT '',
  rework_quantity INTEGER DEFAULT 0, -- Quantité à retravailler
  operator_comment TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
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


-- Données initiales
INSERT OR IGNORE INTO team_config (team_number, start_time, end_time) VALUES 
  (1, '06:00', '13:00'),
  (2, '13:00', '21:00');

INSERT OR IGNORE INTO break_config (break_time, duration_minutes) VALUES 
  ('10:00', 30),
  ('17:30', 30);

INSERT OR IGNORE INTO system_config (config_key, config_value) VALUES 
  ('theoretical_rate', '40'),
  ('company_name', 'Production Cosmétique'),
  ('timezone', 'Europe/Paris');