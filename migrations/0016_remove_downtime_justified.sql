-- Migration 0016: Supprimer redondance downtime_justified
-- Date: 2025-11-15
-- Objectif: Éliminer la redondance architecturale identifiée dans l'audit
--           Utiliser downtime_justifications comme source unique de vérité

-- CONTEXTE ARCHITECTURAL:
-- Avant cette migration, l'état de justification était stocké à 2 endroits:
--   1. production_data.downtime_justified (flag 0/1) - REDONDANT
--   2. downtime_justifications (détails) - SOURCE DE VÉRITÉ
--
-- PROBLÈME: Désynchronisation possible si UPDATE de l'un oublie l'autre
-- SOLUTION: Supprimer la colonne redondante et calculer is_justified via EXISTS

-- ============================================
-- ÉTAPE 1: Supprimer la colonne downtime_justified
-- ============================================

-- NOTE: SQLite 3.35.0+ (D1) supporte ALTER TABLE DROP COLUMN
-- Si erreur "no such column to drop", la colonne est déjà supprimée
ALTER TABLE production_data DROP COLUMN downtime_justified;

-- ============================================
-- ÉTAPE 2: Supprimer l'index associé
-- ============================================

DROP INDEX IF EXISTS idx_downtime_justified;

-- ============================================
-- ÉTAPE 3: Créer index optimisé pour requêtes JOIN
-- ============================================

-- Accélérer les requêtes EXISTS/JOIN avec downtime_justifications
-- Cet index existait déjà mais on le recrée pour être certain
DROP INDEX IF EXISTS idx_justifications_date_hour_team;
CREATE INDEX IF NOT EXISTS idx_justifications_date_hour_team 
ON downtime_justifications(production_date, hour, team_number);

-- ============================================
-- VÉRIFICATION POST-MIGRATION
-- ============================================

-- Les requêtes de lecture doivent maintenant utiliser:
-- SELECT pd.*, 
--        EXISTS (
--          SELECT 1 FROM downtime_justifications dj
--          WHERE dj.production_date = pd.production_date 
--            AND dj.hour = pd.hour 
--            AND dj.team_number = pd.team_number
--        ) AS is_justified
-- FROM production_data pd;

-- ============================================
-- IMPACTS SUR LE CODE
-- ============================================

-- Fichiers à modifier après cette migration:
-- 1. src/routes/justification.ts - Retirer UPDATE production_data.downtime_justified
-- 2. src/routes/production.ts - Adapter PUT pour retirer downtime_justified
-- 3. src/routes/production.ts - Adapter reset pour retirer downtime_justified
-- 4. src/index.tsx - Retirer schéma downtime_justified (lignes commentées)
-- 5. Frontend (app.js) - Adapter lectures pour utiliser is_justified calculé

-- ============================================
-- ROLLBACK (si nécessaire)
-- ============================================

-- Pour annuler cette migration (NON RECOMMANDÉ):
-- ALTER TABLE production_data ADD COLUMN downtime_justified INTEGER DEFAULT 0;
-- CREATE INDEX idx_downtime_justified ON production_data(downtime_justified);
-- UPDATE production_data SET downtime_justified = 1 
-- WHERE EXISTS (
--   SELECT 1 FROM downtime_justifications 
--   WHERE production_date = production_data.production_date 
--     AND hour = production_data.hour 
--     AND team_number = production_data.team_number
-- );
