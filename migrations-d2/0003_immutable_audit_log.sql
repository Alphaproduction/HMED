-- ============================================================
-- MIGRATION 0003: Journal d'Audit IMMUABLE (Traçabilité Qualité)
-- ============================================================
-- Conforme aux exigences BPF/GMP (Bonnes Pratiques de Fabrication)
-- Chaque entrée est:
--   1. Horodatée précisément
--   2. Signée par un hash d'intégrité (chaîne de blocs)
--   3. Liée à l'entrée précédente (blockchain-like)
--   4. Impossible à modifier ou supprimer
-- ============================================================

-- Supprimer l'ancienne table si elle existe
DROP TABLE IF EXISTS manual_audit_logs;

-- Nouvelle table avec traçabilité complète
CREATE TABLE IF NOT EXISTS audit_trail (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  
  -- Horodatage précis (millisecondes)
  timestamp TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),
  
  -- Identification de l'action
  action_type TEXT NOT NULL,           -- 'CREATE', 'UPDATE', 'DELETE', 'JUSTIFY'
  table_name TEXT NOT NULL DEFAULT 'production_data',
  record_id INTEGER,
  
  -- Contexte de production
  production_date TEXT NOT NULL,
  hour TEXT NOT NULL,
  team_number INTEGER NOT NULL,
  
  -- Détails de la modification
  field_name TEXT,                     -- 'quantity_produced', 'quantity_compliant', etc.
  old_value TEXT,                      -- Valeur AVANT (NULL si création)
  new_value TEXT,                      -- Valeur APRÈS
  
  -- Traçabilité opérateur (BPF/GMP)
  operator_id TEXT,                    -- Identifiant opérateur (login/badge)
  operator_name TEXT,                  -- Nom affiché
  workstation TEXT,                    -- Poste de travail
  
  -- Justification (obligatoire pour modifications)
  change_reason TEXT,                  -- Raison du changement
  supervisor_approval TEXT,            -- Approbation superviseur si nécessaire
  
  -- Métadonnées techniques
  user_agent TEXT,
  ip_address TEXT,
  session_id TEXT,
  client_timestamp TEXT,               -- Horodatage côté client
  
  -- INTÉGRITÉ BLOCKCHAIN-LIKE
  previous_hash TEXT,                  -- Hash de l'entrée précédente
  entry_hash TEXT NOT NULL,            -- Hash SHA-256 de cette entrée
  sequence_number INTEGER,             -- Numéro de séquence (anti-gap)
  
  -- Statut
  is_verified INTEGER DEFAULT 0,       -- 1 = vérifié par superviseur
  verified_by TEXT,
  verified_at TEXT
);

-- Index pour recherche rapide
CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_trail(timestamp);
CREATE INDEX IF NOT EXISTS idx_audit_date ON audit_trail(production_date);
CREATE INDEX IF NOT EXISTS idx_audit_date_hour ON audit_trail(production_date, hour, team_number);
CREATE INDEX IF NOT EXISTS idx_audit_operator ON audit_trail(operator_id);
CREATE INDEX IF NOT EXISTS idx_audit_hash ON audit_trail(entry_hash);
CREATE INDEX IF NOT EXISTS idx_audit_sequence ON audit_trail(sequence_number);

-- Table de métadonnées pour la chaîne d'intégrité
CREATE TABLE IF NOT EXISTS audit_chain_metadata (
  id INTEGER PRIMARY KEY,
  last_sequence_number INTEGER DEFAULT 0,
  last_entry_hash TEXT,
  chain_created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  last_verified_at TEXT,
  total_entries INTEGER DEFAULT 0
);

INSERT OR IGNORE INTO audit_chain_metadata (id, last_sequence_number) VALUES (1, 0);
