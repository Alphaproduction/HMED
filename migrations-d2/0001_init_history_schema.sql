-- ============================================================
-- D2 HISTORY DATABASE - Schema initial
-- ============================================================
-- Cette base est LECTURE SEULE pour l'historique
-- Les données sont synchronisées depuis D1 (production)
-- ============================================================

-- Table principale de production (copie de D1)
CREATE TABLE IF NOT EXISTS production_data (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    production_date TEXT NOT NULL,
    hour TEXT NOT NULL,
    team_number INTEGER NOT NULL,
    quantity_produced TEXT,
    quantity_compliant TEXT,
    downtime_minutes INTEGER DEFAULT 0,
    operator_comment TEXT DEFAULT '',
    supervisor_comment TEXT DEFAULT '',
    fabrication_order TEXT DEFAULT '',
    batch_number TEXT DEFAULT '',
    impact_trs REAL DEFAULT 1.0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    synced_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(production_date, hour, team_number)
);

CREATE INDEX IF NOT EXISTS idx_prod_date ON production_data(production_date);
CREATE INDEX IF NOT EXISTS idx_prod_date_team ON production_data(production_date, team_number);

-- Table des justifications d'arrêts
CREATE TABLE IF NOT EXISTS downtime_justifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    production_date TEXT NOT NULL,
    hour TEXT NOT NULL,
    team_number INTEGER NOT NULL,
    equipment_id INTEGER,
    equipment_name TEXT,
    cause TEXT,
    duration_minutes INTEGER NOT NULL,
    is_planned INTEGER DEFAULT 0,
    comment TEXT DEFAULT '',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    synced_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_justif_date ON downtime_justifications(production_date);

-- Table de configuration équipe
CREATE TABLE IF NOT EXISTS team_config (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    team_number INTEGER NOT NULL UNIQUE,
    team_name TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    hourly_objective INTEGER DEFAULT 2500
);

-- Table des équipements
CREATE TABLE IF NOT EXISTS equipment (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT DEFAULT 'unplanned',
    is_active INTEGER DEFAULT 1,
    display_order INTEGER DEFAULT 0
);

-- Métadonnées sync
CREATE TABLE IF NOT EXISTS sync_metadata (
    id INTEGER PRIMARY KEY,
    last_sync_date TEXT,
    last_sync_timestamp TEXT,
    records_synced INTEGER DEFAULT 0
);

INSERT OR IGNORE INTO sync_metadata (id) VALUES (1);
