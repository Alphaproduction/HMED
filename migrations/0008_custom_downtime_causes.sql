-- 🆕 v2.6.18: Table pour les causes d'arrêt personnalisées
-- Permet aux opérateurs d'ajouter leurs propres causes d'arrêt

CREATE TABLE IF NOT EXISTS custom_downtime_causes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cause_text TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'custom',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_by TEXT DEFAULT 'system',
  is_active INTEGER DEFAULT 1
);

-- Index pour recherche rapide
CREATE INDEX IF NOT EXISTS idx_custom_causes_category ON custom_downtime_causes(category);
CREATE INDEX IF NOT EXISTS idx_custom_causes_active ON custom_downtime_causes(is_active);

-- Index pour éviter les doublons
CREATE UNIQUE INDEX IF NOT EXISTS idx_custom_causes_unique ON custom_downtime_causes(cause_text, category) WHERE is_active = 1;
