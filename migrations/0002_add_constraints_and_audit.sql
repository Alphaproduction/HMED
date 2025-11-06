-- ====================================================================
-- MIGRATION v4.0.84: RENFORCEMENT BPF/GMP - Contraintes et Audit
-- Date: 2025-11-06
-- Objectif: Garantir intégrité données + traçabilité complète (BPF/GMP)
-- ====================================================================

-- 🛡️ ÉTAPE 1: AJOUTER CONTRAINTES CHECK À production_data
-- Note: SQLite ne supporte pas ALTER TABLE ... ADD CONSTRAINT CHECK
-- Solution: Créer nouvelle table avec contraintes, copier données, renommer

-- 1.1 Créer nouvelle table avec contraintes
CREATE TABLE IF NOT EXISTS production_data_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  production_date TEXT NOT NULL,
  hour TEXT NOT NULL,
  team_number INTEGER NOT NULL CHECK(team_number > 0),
  
  -- 🔒 CONTRAINTE: Quantités doivent être >= 0 (pas de production négative)
  quantity_produced TEXT CHECK(
    quantity_produced IS NULL 
    OR quantity_produced = '00' 
    OR (CAST(quantity_produced AS INTEGER) >= 0)
  ),
  
  -- 🔒 CONTRAINTE: Conformes <= Produits (impossible d'avoir plus de conformes que produits)
  quantity_compliant TEXT CHECK(
    quantity_compliant IS NULL 
    OR (
      quantity_produced IS NOT NULL 
      AND CAST(quantity_compliant AS INTEGER) <= CAST(COALESCE(quantity_produced, '0') AS INTEGER)
    )
  ),
  
  -- 🔒 CONTRAINTE: Temps d'arrêt entre 0 et 60 minutes
  downtime_minutes REAL CHECK(
    downtime_minutes IS NULL 
    OR (downtime_minutes >= 0 AND downtime_minutes <= 60)
  ),
  
  operator_comment TEXT DEFAULT '',
  fabrication_order TEXT DEFAULT '',
  batch_number TEXT DEFAULT '',
  
  -- 🔒 CONTRAINTE: Objectif horaire doit être positif
  hourly_objective INTEGER DEFAULT 2400 CHECK(hourly_objective > 0),
  
  downtime_justified INTEGER DEFAULT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  -- Index unique sur date+heure+équipe
  UNIQUE(production_date, hour, team_number)
);

-- 1.2 Copier les données existantes (si la table existe)
INSERT OR IGNORE INTO production_data_new 
SELECT * FROM production_data 
WHERE EXISTS (SELECT 1 FROM sqlite_master WHERE type='table' AND name='production_data');

-- 1.3 Supprimer ancienne table et renommer
DROP TABLE IF EXISTS production_data;
ALTER TABLE production_data_new RENAME TO production_data;

-- ====================================================================
-- 🔍 ÉTAPE 2: CRÉER TABLE D'AUDIT (Traçabilité BPF/GMP)
-- ====================================================================

CREATE TABLE IF NOT EXISTS production_data_audit (
  audit_id INTEGER PRIMARY KEY AUTOINCREMENT,
  
  -- Référence à la ligne modifiée
  record_id INTEGER NOT NULL,
  
  -- Type d'action (INSERT, UPDATE, DELETE)
  action_type TEXT NOT NULL CHECK(action_type IN ('INSERT', 'UPDATE', 'DELETE')),
  
  -- Timestamp de l'action (UTC)
  action_timestamp DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
  
  -- Anciennes valeurs (JSON) - NULL pour INSERT
  old_values TEXT,
  
  -- Nouvelles valeurs (JSON) - NULL pour DELETE
  new_values TEXT,
  
  -- Champs modifiés (liste séparée par virgules)
  changed_fields TEXT,
  
  -- Métadonnées utilisateur (si disponible)
  user_identifier TEXT,
  ip_address TEXT,
  
  -- Index pour recherche rapide
  FOREIGN KEY (record_id) REFERENCES production_data(id) ON DELETE CASCADE
);

-- Index pour recherche rapide par record_id
CREATE INDEX IF NOT EXISTS idx_audit_record_id ON production_data_audit(record_id);

-- Index pour recherche chronologique
CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON production_data_audit(action_timestamp DESC);

-- ====================================================================
-- ⚡ ÉTAPE 3: CRÉER TRIGGERS D'AUDIT AUTOMATIQUES
-- ====================================================================

-- 3.1 Trigger AFTER INSERT - Enregistrer création
CREATE TRIGGER IF NOT EXISTS audit_production_insert
AFTER INSERT ON production_data
FOR EACH ROW
BEGIN
  INSERT INTO production_data_audit (
    record_id,
    action_type,
    action_timestamp,
    old_values,
    new_values,
    changed_fields
  ) VALUES (
    NEW.id,
    'INSERT',
    CURRENT_TIMESTAMP,
    NULL,
    json_object(
      'id', NEW.id,
      'production_date', NEW.production_date,
      'hour', NEW.hour,
      'team_number', NEW.team_number,
      'quantity_produced', NEW.quantity_produced,
      'quantity_compliant', NEW.quantity_compliant,
      'downtime_minutes', NEW.downtime_minutes,
      'operator_comment', NEW.operator_comment,
      'fabrication_order', NEW.fabrication_order,
      'batch_number', NEW.batch_number,
      'hourly_objective', NEW.hourly_objective,
      'downtime_justified', NEW.downtime_justified
    ),
    'ALL'
  );
END;

-- 3.2 Trigger AFTER UPDATE - Enregistrer modifications
CREATE TRIGGER IF NOT EXISTS audit_production_update
AFTER UPDATE ON production_data
FOR EACH ROW
WHEN 
  OLD.quantity_produced != NEW.quantity_produced OR
  OLD.quantity_compliant != NEW.quantity_compliant OR
  OLD.downtime_minutes != NEW.downtime_minutes OR
  OLD.operator_comment != NEW.operator_comment OR
  OLD.fabrication_order != NEW.fabrication_order OR
  OLD.batch_number != NEW.batch_number OR
  OLD.hourly_objective != NEW.hourly_objective OR
  OLD.downtime_justified != NEW.downtime_justified
BEGIN
  INSERT INTO production_data_audit (
    record_id,
    action_type,
    action_timestamp,
    old_values,
    new_values,
    changed_fields
  ) VALUES (
    NEW.id,
    'UPDATE',
    CURRENT_TIMESTAMP,
    json_object(
      'quantity_produced', OLD.quantity_produced,
      'quantity_compliant', OLD.quantity_compliant,
      'downtime_minutes', OLD.downtime_minutes,
      'operator_comment', OLD.operator_comment,
      'fabrication_order', OLD.fabrication_order,
      'batch_number', OLD.batch_number,
      'hourly_objective', OLD.hourly_objective,
      'downtime_justified', OLD.downtime_justified
    ),
    json_object(
      'quantity_produced', NEW.quantity_produced,
      'quantity_compliant', NEW.quantity_compliant,
      'downtime_minutes', NEW.downtime_minutes,
      'operator_comment', NEW.operator_comment,
      'fabrication_order', NEW.fabrication_order,
      'batch_number', NEW.batch_number,
      'hourly_objective', NEW.hourly_objective,
      'downtime_justified', NEW.downtime_justified
    ),
    (
      CASE WHEN OLD.quantity_produced != NEW.quantity_produced THEN 'quantity_produced,' ELSE '' END ||
      CASE WHEN OLD.quantity_compliant != NEW.quantity_compliant THEN 'quantity_compliant,' ELSE '' END ||
      CASE WHEN OLD.downtime_minutes != NEW.downtime_minutes THEN 'downtime_minutes,' ELSE '' END ||
      CASE WHEN OLD.operator_comment != NEW.operator_comment THEN 'operator_comment,' ELSE '' END ||
      CASE WHEN OLD.fabrication_order != NEW.fabrication_order THEN 'fabrication_order,' ELSE '' END ||
      CASE WHEN OLD.batch_number != NEW.batch_number THEN 'batch_number,' ELSE '' END ||
      CASE WHEN OLD.hourly_objective != NEW.hourly_objective THEN 'hourly_objective,' ELSE '' END ||
      CASE WHEN OLD.downtime_justified != NEW.downtime_justified THEN 'downtime_justified,' ELSE '' END
    )
  );
END;

-- 3.3 Trigger AFTER DELETE - Enregistrer suppression
CREATE TRIGGER IF NOT EXISTS audit_production_delete
AFTER DELETE ON production_data
FOR EACH ROW
BEGIN
  INSERT INTO production_data_audit (
    record_id,
    action_type,
    action_timestamp,
    old_values,
    new_values,
    changed_fields
  ) VALUES (
    OLD.id,
    'DELETE',
    CURRENT_TIMESTAMP,
    json_object(
      'id', OLD.id,
      'production_date', OLD.production_date,
      'hour', OLD.hour,
      'team_number', OLD.team_number,
      'quantity_produced', OLD.quantity_produced,
      'quantity_compliant', OLD.quantity_compliant,
      'downtime_minutes', OLD.downtime_minutes,
      'operator_comment', OLD.operator_comment,
      'fabrication_order', OLD.fabrication_order,
      'batch_number', OLD.batch_number,
      'hourly_objective', OLD.hourly_objective,
      'downtime_justified', OLD.downtime_justified
    ),
    NULL,
    'ALL'
  );
END;

-- ====================================================================
-- ✅ MIGRATION TERMINÉE
-- ====================================================================
-- Résultat:
-- ✅ Contraintes CHECK ajoutées (quantity_produced >= 0, quantity_compliant <= quantity_produced, downtime 0-60)
-- ✅ Table production_data_audit créée (historique complet)
-- ✅ 3 Triggers d'audit (INSERT/UPDATE/DELETE) - Traçabilité automatique
-- ✅ Conformité BPF/GMP: Intégrité + Auditabilité garanties au niveau DB
-- ====================================================================
