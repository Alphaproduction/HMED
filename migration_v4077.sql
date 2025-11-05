-- Migration v4.0.77: DEFAULT 0 → DEFAULT NULL
BEGIN TRANSACTION;

CREATE TABLE production_data_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  production_date DATE NOT NULL,
  hour TEXT NOT NULL,
  team_number INTEGER NOT NULL,
  quantity_produced TEXT DEFAULT NULL,
  quantity_compliant TEXT DEFAULT NULL,
  downtime_minutes REAL DEFAULT NULL,
  downtime_justified INTEGER DEFAULT NULL,
  fabrication_order TEXT DEFAULT '',
  batch_number TEXT DEFAULT '',
  rework_quantity INTEGER DEFAULT NULL,
  operator_comment TEXT,
  hourly_objective INTEGER DEFAULT 2400,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(production_date, hour, team_number)
);

INSERT INTO production_data_new SELECT * FROM production_data;
DROP TABLE production_data;
ALTER TABLE production_data_new RENAME TO production_data;

CREATE INDEX IF NOT EXISTS idx_production_data_date ON production_data(production_date);

COMMIT;
