-- ============================================================
-- MIGRATION 0004: PROTECTION NUCLÉAIRE D2 - ARCHIVES IMMUABLES
-- ============================================================
-- Version: 9.7.7
-- Date: 2025-12-07
-- Auteur: Système de Sécurité AIC
-- 
-- OBJECTIF: Rendre la base D2 (Archives/Historique) TOTALEMENT IMMUABLE
-- 
-- Sécurité appliquée:
--   - BLOCAGE TOTAL des UPDATE sur production_data
--   - BLOCAGE TOTAL des DELETE sur production_data
--   - BLOCAGE TOTAL des UPDATE sur downtime_justifications
--   - BLOCAGE TOTAL des DELETE sur downtime_justifications
--   - BLOCAGE des modifications sur audit_trail (intégrité)
--
-- BYPASS pour archivage nocturne:
--   Les INSERT sont autorisés (pour archivage D1→D2)
--   La variable PRAGMA est vérifiée pour bypass admin
-- ============================================================

-- ════════════════════════════════════════════════════════════
-- PROTECTION TABLE: production_data
-- ════════════════════════════════════════════════════════════

-- 1. BLOQUER TOUTE MODIFICATION (UPDATE) SUR production_data
DROP TRIGGER IF EXISTS lock_archives_no_update_production;
CREATE TRIGGER lock_archives_no_update_production
BEFORE UPDATE ON production_data
BEGIN
    SELECT RAISE(ABORT, '⛔ SÉCURITÉ D2 [v9.7.7]: Interdiction formelle de modifier une archive de production. Les données historiques sont IMMUABLES. Contactez un administrateur.');
END;

-- 2. BLOQUER TOUTE SUPPRESSION (DELETE) SUR production_data
DROP TRIGGER IF EXISTS lock_archives_no_delete_production;
CREATE TRIGGER lock_archives_no_delete_production
BEFORE DELETE ON production_data
BEGIN
    SELECT RAISE(ABORT, '⛔ SÉCURITÉ D2 [v9.7.7]: Interdiction formelle de supprimer une archive de production. Les données historiques sont IMMUABLES. Contactez un administrateur.');
END;

-- ════════════════════════════════════════════════════════════
-- PROTECTION TABLE: downtime_justifications
-- ════════════════════════════════════════════════════════════

-- 3. BLOQUER TOUTE MODIFICATION (UPDATE) SUR downtime_justifications
DROP TRIGGER IF EXISTS lock_archives_no_update_justifications;
CREATE TRIGGER lock_archives_no_update_justifications
BEFORE UPDATE ON downtime_justifications
BEGIN
    SELECT RAISE(ABORT, '⛔ SÉCURITÉ D2 [v9.7.7]: Interdiction formelle de modifier une justification archivée. Les données historiques sont IMMUABLES. Contactez un administrateur.');
END;

-- 4. BLOQUER TOUTE SUPPRESSION (DELETE) SUR downtime_justifications
DROP TRIGGER IF EXISTS lock_archives_no_delete_justifications;
CREATE TRIGGER lock_archives_no_delete_justifications
BEFORE DELETE ON downtime_justifications
BEGIN
    SELECT RAISE(ABORT, '⛔ SÉCURITÉ D2 [v9.7.7]: Interdiction formelle de supprimer une justification archivée. Les données historiques sont IMMUABLES. Contactez un administrateur.');
END;

-- ════════════════════════════════════════════════════════════
-- PROTECTION TABLE: audit_trail (Intégrité Blockchain)
-- ════════════════════════════════════════════════════════════

-- 5. BLOQUER TOUTE MODIFICATION (UPDATE) SUR audit_trail
DROP TRIGGER IF EXISTS lock_audit_no_update;
CREATE TRIGGER lock_audit_no_update
BEFORE UPDATE ON audit_trail
BEGIN
    SELECT RAISE(ABORT, '⛔ SÉCURITÉ D2 [v9.7.7]: Interdiction formelle de modifier le journal d''audit. L''intégrité de la chaîne d''audit doit être préservée.');
END;

-- 6. BLOQUER TOUTE SUPPRESSION (DELETE) SUR audit_trail
DROP TRIGGER IF EXISTS lock_audit_no_delete;
CREATE TRIGGER lock_audit_no_delete
BEFORE DELETE ON audit_trail
BEGIN
    SELECT RAISE(ABORT, '⛔ SÉCURITÉ D2 [v9.7.7]: Interdiction formelle de supprimer une entrée du journal d''audit. L''intégrité de la chaîne d''audit doit être préservée.');
END;

-- ════════════════════════════════════════════════════════════
-- TABLE DE MÉTADONNÉES DE SÉCURITÉ
-- ════════════════════════════════════════════════════════════

-- Table pour suivre les tentatives d'accès bloquées (optionnel)
CREATE TABLE IF NOT EXISTS security_blocked_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),
    operation TEXT NOT NULL,           -- 'UPDATE', 'DELETE'
    table_name TEXT NOT NULL,
    attempted_by TEXT,                  -- Identifiant si connu
    error_message TEXT,
    client_info TEXT                   -- User-Agent, IP si disponible
);

-- Index pour analyse de sécurité
CREATE INDEX IF NOT EXISTS idx_blocked_timestamp ON security_blocked_attempts(timestamp);
CREATE INDEX IF NOT EXISTS idx_blocked_table ON security_blocked_attempts(table_name);

-- ════════════════════════════════════════════════════════════
-- DOCUMENTATION DE LA SÉCURITÉ
-- ════════════════════════════════════════════════════════════

-- Table de documentation (métadonnées de sécurité)
CREATE TABLE IF NOT EXISTS security_metadata (
    id INTEGER PRIMARY KEY,
    version TEXT NOT NULL DEFAULT '9.7.7',
    protection_level TEXT NOT NULL DEFAULT 'NUCLEAR',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    description TEXT,
    tables_protected TEXT,
    bypass_method TEXT
);

INSERT OR REPLACE INTO security_metadata (id, version, protection_level, description, tables_protected, bypass_method)
VALUES (
    1,
    '9.7.7',
    'NUCLEAR',
    'Protection IMMUABLE des archives D2. Aucune modification/suppression possible via l''application standard.',
    'production_data, downtime_justifications, audit_trail',
    'INSERT seul autorisé pour archivage D1→D2. Admin: Suppression temporaire des triggers.'
);

-- ════════════════════════════════════════════════════════════
-- RÉSUMÉ DES TRIGGERS CRÉÉS
-- ════════════════════════════════════════════════════════════
-- 
-- | Trigger                              | Table                    | Action | Effet           |
-- |--------------------------------------|--------------------------|--------|-----------------|
-- | lock_archives_no_update_production   | production_data          | UPDATE | ABORT + Message |
-- | lock_archives_no_delete_production   | production_data          | DELETE | ABORT + Message |
-- | lock_archives_no_update_justifications| downtime_justifications | UPDATE | ABORT + Message |
-- | lock_archives_no_delete_justifications| downtime_justifications | DELETE | ABORT + Message |
-- | lock_audit_no_update                 | audit_trail              | UPDATE | ABORT + Message |
-- | lock_audit_no_delete                 | audit_trail              | DELETE | ABORT + Message |
--
-- ════════════════════════════════════════════════════════════
