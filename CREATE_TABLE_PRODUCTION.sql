-- ============================================
-- SCRIPT SQL POUR CLOUDFLARE D1 PRODUCTION
-- ============================================
-- Base de données: aic-760-production
-- Table: continuous_improvements
-- Date: 2025-11-03
-- Version: 1.0.0
-- ============================================

-- INSTRUCTIONS:
-- 1. Aller sur https://dash.cloudflare.com
-- 2. Workers & Pages → D1 SQL Database
-- 3. Sélectionner "aic-760-production"
-- 4. Cliquer sur "Console" ou "SQL Editor"
-- 5. Copier/coller ce script complet
-- 6. Cliquer sur "Execute"
-- ============================================

-- Table des améliorations continues
CREATE TABLE IF NOT EXISTS continuous_improvements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  hour INTEGER NOT NULL,
  team TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  validated_by TEXT,
  validated_at TEXT,
  impact TEXT,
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

-- ============================================
-- VERIFICATION
-- ============================================
-- Après exécution, vérifier avec:
-- SELECT name FROM sqlite_master WHERE type='table' AND name='continuous_improvements';
-- ============================================
