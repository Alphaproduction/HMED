-- ============================================================
-- MIGRATION 0020: Créer table production_history (D2 logique)
-- ============================================================
-- Cette table est une copie READ-ONLY des données de production
-- Elle est utilisée UNIQUEMENT pour la consultation de l'historique
-- AUCUNE écriture ne doit se faire directement dans cette table
-- La synchronisation se fait via l'API /api/history/sync
-- ============================================================

-- Table historique (structure identique à production_data)
CREATE TABLE IF NOT EXISTS production_history (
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
    -- Métadonnées de synchronisation
    synced_from_production_id INTEGER,
    synced_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(production_date, hour, team_number)
);

-- Index pour recherche rapide par date
CREATE INDEX IF NOT EXISTS idx_history_date ON production_history(production_date);
CREATE INDEX IF NOT EXISTS idx_history_date_team ON production_history(production_date, team_number);

-- Copier les justifications aussi
CREATE TABLE IF NOT EXISTS downtime_justifications_history (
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
    synced_from_id INTEGER,
    synced_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(production_date, hour, team_number, equipment_id, cause)
);

CREATE INDEX IF NOT EXISTS idx_justif_history_date ON downtime_justifications_history(production_date);
