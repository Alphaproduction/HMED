-- Migration 0010: Système d'amélioration continue
-- Date: 2025-11-03
-- Description: Table pour enregistrer et suivre les améliorations continues (AIC)

-- Table des améliorations continues
CREATE TABLE IF NOT EXISTS continuous_improvements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  hour INTEGER NOT NULL,
  team TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL, -- 'quality', 'productivity', 'safety', 'cost', 'environment'
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'validated', 'rejected'
  validated_by TEXT, -- Nom du manager qui valide
  validated_at TEXT, -- Date de validation
  impact TEXT, -- Impact estimé/réel
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

-- Index pour améliorer les performances
CREATE INDEX IF NOT EXISTS idx_improvements_date ON continuous_improvements(date);
CREATE INDEX IF NOT EXISTS idx_improvements_status ON continuous_improvements(status);
CREATE INDEX IF NOT EXISTS idx_improvements_team ON continuous_improvements(team);

-- Vue pour les statistiques d'amélioration
CREATE VIEW IF NOT EXISTS improvements_stats AS
SELECT 
  date,
  team,
  COUNT(*) as total_improvements,
  SUM(CASE WHEN status = 'validated' THEN 1 ELSE 0 END) as validated_count,
  SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_count,
  SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected_count
FROM continuous_improvements
GROUP BY date, team;
