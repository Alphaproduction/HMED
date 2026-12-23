-- ============================================================
-- H-MED desktop — baseline SQLite locale de production (ex-D1)
-- ============================================================
-- Schéma canonique reconstitué à partir des migrations D1 présentes dans
-- `migrations/` jusqu'à 0030_cleanup_duplicate_hours.sql (état final).
--
-- Décisions de baseline :
--   * 0001..0030 sont condensées en un seul état final, sans rejouer les
--     reconstructions de tables ni les doublons 0012 / 0020.
--   * production_data correspond à la reconstruction 0025 (schéma post-0025) :
--     ni operator_comment, ni supervisor_comment, ni downtime_justified,
--     ni impactTRS/impactTRG. Les justifications vivent dans
--     downtime_justifications et les commentaires dans comments_store.
--   * production_comments (0024) est supprimée par 0028 : absente.
--   * downtime_column_state (0007) est supprimée par 0015 : absente.
--   * ai_suggestions (0006) est supprimée : absente.
--   * Aucune donnée métier n'est insérée (pas de seed, pas d'utilisateur).
--   * table de suivi du runner : schema_migrations (créée par le runner).
--
-- LIMITE CONNUE : ce fichier n'a pas été confronté à une introspection live
-- de la D1 distante. Toute divergence constatée au lot d'introspection devra
-- donner lieu à une migration locale corrective, pas à une modification
-- silencieuse de cette baseline.
-- ============================================================

-- Configuration
CREATE TABLE IF NOT EXISTS team_config (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  team_number INTEGER NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS break_config (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  break_time TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 30,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS system_config (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  config_key TEXT UNIQUE NOT NULL,
  config_value TEXT NOT NULL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Production horaire (état final de 0025_remove_operator_comment_column.sql)
CREATE TABLE IF NOT EXISTS production_data (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  production_date DATE NOT NULL,
  hour TEXT NOT NULL,
  team_number INTEGER NOT NULL,
  quantity_produced INTEGER DEFAULT NULL,
  quantity_compliant INTEGER DEFAULT NULL,
  quantity_rejected INTEGER GENERATED ALWAYS AS (quantity_produced - quantity_compliant) VIRTUAL,
  downtime_minutes REAL DEFAULT NULL,
  fabrication_order TEXT DEFAULT '',
  batch_number TEXT DEFAULT '',
  rework_quantity INTEGER DEFAULT 0,
  hourly_objective INTEGER DEFAULT 2400,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(production_date, hour, team_number)
);

CREATE INDEX IF NOT EXISTS idx_production_date_hour
  ON production_data(production_date, hour);
CREATE INDEX IF NOT EXISTS idx_production_team
  ON production_data(team_number);
CREATE INDEX IF NOT EXISTS idx_production_full
  ON production_data(production_date, hour, team_number);

-- Justifications d'arrêt (0005 + colonnes de typage de 0013)
CREATE TABLE IF NOT EXISTS downtime_justifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  production_date DATE NOT NULL,
  hour TEXT NOT NULL,
  team_number INTEGER NOT NULL,
  category TEXT NOT NULL,
  reason TEXT NOT NULL,
  duration_minutes REAL NOT NULL DEFAULT 0,
  priority TEXT DEFAULT 'medium',
  status TEXT DEFAULT 'pending',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  production_id INTEGER,
  type TEXT DEFAULT 'legacy',
  impactTRS INTEGER DEFAULT 1,
  impactTRG INTEGER DEFAULT 1,
  FOREIGN KEY (production_id) REFERENCES production_data(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_justifications_date_hour_team
  ON downtime_justifications(production_date, hour, team_number);
CREATE INDEX IF NOT EXISTS idx_justifications_production_id
  ON downtime_justifications(production_id);
CREATE INDEX IF NOT EXISTS idx_justifications_type
  ON downtime_justifications(type);

-- Causes d'arrêt personnalisées (0008)
CREATE TABLE IF NOT EXISTS custom_downtime_causes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cause_text TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'custom',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_by TEXT DEFAULT 'system',
  is_active INTEGER DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_custom_causes_category
  ON custom_downtime_causes(category);
CREATE INDEX IF NOT EXISTS idx_custom_causes_active
  ON custom_downtime_causes(is_active);
CREATE UNIQUE INDEX IF NOT EXISTS idx_custom_causes_unique
  ON custom_downtime_causes(cause_text, category)
  WHERE is_active = 1;

-- Amélioration continue (0010)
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

CREATE INDEX IF NOT EXISTS idx_improvements_date
  ON continuous_improvements(date);
CREATE INDEX IF NOT EXISTS idx_improvements_status
  ON continuous_improvements(status);
CREATE INDEX IF NOT EXISTS idx_improvements_team
  ON continuous_improvements(team);

CREATE VIEW IF NOT EXISTS improvements_stats AS
SELECT
  date,
  team,
  COUNT(*) AS total_improvements,
  SUM(CASE WHEN status = 'validated' THEN 1 ELSE 0 END) AS validated_count,
  SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_count,
  SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected_count
FROM continuous_improvements
GROUP BY date, team;

-- Palettisation (0020_add_palettisation.sql)
CREATE TABLE IF NOT EXISTS palettisation (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  production_date TEXT NOT NULL,
  team_number INTEGER NOT NULL DEFAULT 1,
  numero_palette_base INTEGER DEFAULT 1,
  produits_par_carton INTEGER DEFAULT 24,
  cartons_par_palette INTEGER DEFAULT 48,
  cartons_initial_palette INTEGER DEFAULT 0,
  cartons_produits_jour INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(production_date, team_number)
);

CREATE INDEX IF NOT EXISTS idx_palettisation_date
  ON palettisation(production_date);

CREATE TABLE IF NOT EXISTS palettisation_historique (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  production_date TEXT NOT NULL,
  team_number INTEGER NOT NULL DEFAULT 1,
  heure TEXT NOT NULL,
  cartons_ajoutes INTEGER NOT NULL,
  cartons_total INTEGER NOT NULL,
  numero_palette INTEGER NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_palettisation_hist_date
  ON palettisation_historique(production_date, team_number);

-- Historique local hérité (0020_create_history_table.sql)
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
  synced_from_production_id INTEGER,
  synced_at TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(production_date, hour, team_number)
);

CREATE INDEX IF NOT EXISTS idx_history_date
  ON production_history(production_date);
CREATE INDEX IF NOT EXISTS idx_history_date_team
  ON production_history(production_date, team_number);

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

CREATE INDEX IF NOT EXISTS idx_justif_history_date
  ON downtime_justifications_history(production_date);

-- Commentaires et justifications séparés (0026_create_comments_store.sql)
-- production_comments (0024) est supprimée par 0028 et n'est pas recréée.
CREATE TABLE IF NOT EXISTS comments_store (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  production_date TEXT NOT NULL,
  hour_slot TEXT NOT NULL,
  team_number INTEGER NOT NULL,
  operator_comment TEXT,
  justifications TEXT,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(production_date, hour_slot, team_number)
);

CREATE INDEX IF NOT EXISTS idx_comments_date
  ON comments_store(production_date);
CREATE INDEX IF NOT EXISTS idx_comments_composite
  ON comments_store(production_date, hour_slot, team_number);
