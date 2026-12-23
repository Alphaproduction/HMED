-- ============================================================
-- H-MED desktop — baseline SQLite locale d'historique (ex-D2)
-- ============================================================
-- Schéma canonique reconstitué à partir de `migrations-d2/` :
--   0001_init_history_schema.sql
--   0002_add_audit_log.sql   (table manual_audit_logs remplacée par 0003)
--   0003_immutable_audit_log.sql
--   0004_nuclear_protection_triggers.sql
--
-- Ce fichier est appliqué à une base DISTINCTE de la production
-- (`history.db`). Les six triggers d'immutabilité D2 sont inclus.
-- Seules les lignes de métadonnées structurelles prévues par les migrations
-- (singletons sync_metadata, audit_chain_metadata, security_metadata) sont
-- insérées ; aucune donnée de production ou d'audit n'est inventée.
--
-- LIMITE CONNUE : schéma non confronté à une introspection live de la D2
-- distante ; toute divergence devra être traitée par migration corrective.
-- ============================================================

-- Archives de production (lecture seule en exploitation via triggers)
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

CREATE INDEX IF NOT EXISTS idx_prod_date
  ON production_data(production_date);
CREATE INDEX IF NOT EXISTS idx_prod_date_team
  ON production_data(production_date, team_number);

-- Archives des justifications d'arrêt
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

CREATE INDEX IF NOT EXISTS idx_justif_date
  ON downtime_justifications(production_date);

-- Configuration des équipes
CREATE TABLE IF NOT EXISTS team_config (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  team_number INTEGER NOT NULL UNIQUE,
  team_name TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  hourly_objective INTEGER DEFAULT 2500
);

-- Équipements
CREATE TABLE IF NOT EXISTS equipment (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT DEFAULT 'unplanned',
  is_active INTEGER DEFAULT 1,
  display_order INTEGER DEFAULT 0
);

-- Métadonnées de synchronisation
CREATE TABLE IF NOT EXISTS sync_metadata (
  id INTEGER PRIMARY KEY,
  last_sync_date TEXT,
  last_sync_timestamp TEXT,
  records_synced INTEGER DEFAULT 0
);

INSERT OR IGNORE INTO sync_metadata (id) VALUES (1);

-- Journal d'audit immuable (0003_immutable_audit_log.sql)
CREATE TABLE IF NOT EXISTS audit_trail (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),
  action_type TEXT NOT NULL,
  table_name TEXT NOT NULL DEFAULT 'production_data',
  record_id INTEGER,
  production_date TEXT NOT NULL,
  hour TEXT NOT NULL,
  team_number INTEGER NOT NULL,
  field_name TEXT,
  old_value TEXT,
  new_value TEXT,
  operator_id TEXT,
  operator_name TEXT,
  workstation TEXT,
  change_reason TEXT,
  supervisor_approval TEXT,
  user_agent TEXT,
  ip_address TEXT,
  session_id TEXT,
  client_timestamp TEXT,
  previous_hash TEXT,
  entry_hash TEXT NOT NULL,
  sequence_number INTEGER,
  is_verified INTEGER DEFAULT 0,
  verified_by TEXT,
  verified_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_audit_timestamp
  ON audit_trail(timestamp);
CREATE INDEX IF NOT EXISTS idx_audit_date
  ON audit_trail(production_date);
CREATE INDEX IF NOT EXISTS idx_audit_date_hour
  ON audit_trail(production_date, hour, team_number);
CREATE INDEX IF NOT EXISTS idx_audit_operator
  ON audit_trail(operator_id);
CREATE INDEX IF NOT EXISTS idx_audit_hash
  ON audit_trail(entry_hash);
CREATE INDEX IF NOT EXISTS idx_audit_sequence
  ON audit_trail(sequence_number);

CREATE TABLE IF NOT EXISTS audit_chain_metadata (
  id INTEGER PRIMARY KEY,
  last_sequence_number INTEGER DEFAULT 0,
  last_entry_hash TEXT,
  chain_created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  last_verified_at TEXT,
  total_entries INTEGER DEFAULT 0
);

INSERT OR IGNORE INTO audit_chain_metadata (id, last_sequence_number) VALUES (1, 0);

-- ============================================================
-- Protection D2 (0004_nuclear_protection_triggers.sql)
-- Les INSERT restent autorisés pour l'archivage D1→D2.
-- ============================================================

CREATE TRIGGER IF NOT EXISTS lock_archives_no_update_production
BEFORE UPDATE ON production_data
BEGIN
  SELECT RAISE(ABORT, '⛔ SÉCURITÉ D2 [v9.7.7]: Interdiction formelle de modifier une archive de production. Les données historiques sont IMMUABLES. Contactez un administrateur.');
END;

CREATE TRIGGER IF NOT EXISTS lock_archives_no_delete_production
BEFORE DELETE ON production_data
BEGIN
  SELECT RAISE(ABORT, '⛔ SÉCURITÉ D2 [v9.7.7]: Interdiction formelle de supprimer une archive de production. Les données historiques sont IMMUABLES. Contactez un administrateur.');
END;

CREATE TRIGGER IF NOT EXISTS lock_archives_no_update_justifications
BEFORE UPDATE ON downtime_justifications
BEGIN
  SELECT RAISE(ABORT, '⛔ SÉCURITÉ D2 [v9.7.7]: Interdiction formelle de modifier une justification archivée. Les données historiques sont IMMUABLES. Contactez un administrateur.');
END;

CREATE TRIGGER IF NOT EXISTS lock_archives_no_delete_justifications
BEFORE DELETE ON downtime_justifications
BEGIN
  SELECT RAISE(ABORT, '⛔ SÉCURITÉ D2 [v9.7.7]: Interdiction formelle de supprimer une justification archivée. Les données historiques sont IMMUABLES. Contactez un administrateur.');
END;

CREATE TRIGGER IF NOT EXISTS lock_audit_no_update
BEFORE UPDATE ON audit_trail
BEGIN
  SELECT RAISE(ABORT, '⛔ SÉCURITÉ D2 [v9.7.7]: Interdiction formelle de modifier le journal d''audit. L''intégrité de la chaîne d''audit doit être préservée.');
END;

CREATE TRIGGER IF NOT EXISTS lock_audit_no_delete
BEFORE DELETE ON audit_trail
BEGIN
  SELECT RAISE(ABORT, '⛔ SÉCURITÉ D2 [v9.7.7]: Interdiction formelle de supprimer une entrée du journal d''audit. L''intégrité de la chaîne d''audit doit être préservée.');
END;

-- Tables de sécurité D2
CREATE TABLE IF NOT EXISTS security_blocked_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),
  operation TEXT NOT NULL,
  table_name TEXT NOT NULL,
  attempted_by TEXT,
  error_message TEXT,
  client_info TEXT
);

CREATE INDEX IF NOT EXISTS idx_blocked_timestamp
  ON security_blocked_attempts(timestamp);
CREATE INDEX IF NOT EXISTS idx_blocked_table
  ON security_blocked_attempts(table_name);

CREATE TABLE IF NOT EXISTS security_metadata (
  id INTEGER PRIMARY KEY,
  version TEXT NOT NULL DEFAULT '9.7.7',
  protection_level TEXT NOT NULL DEFAULT 'NUCLEAR',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  description TEXT,
  tables_protected TEXT,
  bypass_method TEXT
);

INSERT OR REPLACE INTO security_metadata
  (id, version, protection_level, description, tables_protected, bypass_method)
VALUES (
  1,
  '9.7.7',
  'NUCLEAR',
  'Protection IMMUABLE des archives D2. Aucune modification/suppression possible via l''application standard.',
  'production_data, downtime_justifications, audit_trail',
  'INSERT seul autorisé pour archivage D1→D2. Admin: Suppression temporaire des triggers.'
);
