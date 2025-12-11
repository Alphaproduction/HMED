-- Migration 0026: Création table comments_store (séparation physique commentaires)
-- Date: 2025-12-11
-- Objectif: Isoler COMPLÈTEMENT les commentaires des quantités pour éviter écrasement

CREATE TABLE IF NOT EXISTS comments_store (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    production_date TEXT NOT NULL,
    hour_slot TEXT NOT NULL,
    team_number INTEGER NOT NULL,
    operator_comment TEXT,
    justifications TEXT, -- JSON des pannes/justifications
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(production_date, hour_slot, team_number)
);

-- Index pour performance lecture
CREATE INDEX IF NOT EXISTS idx_comments_date ON comments_store(production_date);
CREATE INDEX IF NOT EXISTS idx_comments_composite ON comments_store(production_date, hour_slot, team_number);
