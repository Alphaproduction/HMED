-- ============================================================
-- MIGRATION 0002: Table Journal d'Audit (Boîte Noire)
-- ============================================================
-- Cette table trace CHAQUE action manuelle de l'opérateur
-- Elle est INDÉPENDANTE de la synchronisation production_data
-- Même si production_data est écrasé, cette table reste intacte
-- ============================================================

-- Table pour tracer chaque action manuelle en temps réel
CREATE TABLE IF NOT EXISTS manual_audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp TEXT DEFAULT CURRENT_TIMESTAMP,
  action_type TEXT NOT NULL,      -- 'UPDATE', 'CREATE', 'DELETE'
  table_name TEXT NOT NULL,       -- 'production_data'
  record_id INTEGER,              -- ID de la ligne modifiée
  production_date TEXT,           -- Date de production
  hour TEXT,                      -- Créneau horaire
  team_number INTEGER,            -- Équipe
  field_name TEXT,                -- 'quantity_produced', 'quantity_compliant', etc.
  old_value TEXT,                 -- Valeur AVANT modification
  new_value TEXT,                 -- Valeur APRÈS modification
  user_agent TEXT,                -- Info navigateur (traçabilité)
  session_id TEXT,                -- Session utilisateur
  synced_to_d1 INTEGER DEFAULT 1  -- 1=Confirmé envoyé à D1
);

-- Index pour recherche rapide
CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON manual_audit_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_audit_record ON manual_audit_logs(record_id);
CREATE INDEX IF NOT EXISTS idx_audit_date ON manual_audit_logs(production_date);
CREATE INDEX IF NOT EXISTS idx_audit_date_hour ON manual_audit_logs(production_date, hour, team_number);
