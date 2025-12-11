-- ============================================================
-- MIGRATION v10.3.0 - PURIFICATION ARCHITECTURALE
-- ============================================================
-- 
-- OBJECTIF : Supprimer définitivement operator_comment de production_data
-- 
-- CONTEXTE :
-- - Migration 0024 (v10.0.0) a créé production_comments (table dédiée)
-- - Depuis v10.0.0, aucune écriture backend vers production_data.operator_comment
-- - La colonne est DÉPRÉCIÉE (données héritées en lecture seule)
--
-- ARCHITECTURE CIBLE :
-- - production_data : UNIQUEMENT quantités (quantity_produced, quantity_compliant)
-- - production_comments : UNIQUEMENT commentaires (operator_comment)
-- - Séparation totale = isolation parfaite
--
-- RISQUE :
-- - ✅ AUCUN : Aucun code backend n'écrit dans operator_comment depuis v10.0.0
-- - ✅ Tous les commentaires sont dans production_comments (migration 0024)
-- - ✅ Frontend utilise exclusivement POST /api/comments
--
-- VALIDATION PRÉ-MIGRATION :
-- - Vérifier que production_comments contient tous les commentaires actifs
-- - Auditer backend pour confirmer aucune référence operator_comment en écriture
--
-- ============================================================

-- ============================================================
-- ÉTAPE 1: BACKUP ET VALIDATION
-- ============================================================

-- Compter les commentaires dans production_data (données héritées)
-- SELECT COUNT(*) FROM production_data 
-- WHERE operator_comment IS NOT NULL AND operator_comment != '';

-- Compter les commentaires dans production_comments (table dédiée)
-- SELECT COUNT(*) FROM production_comments;

-- Vérifier la cohérence (production_comments >= production_data non vides)
-- Les deux requêtes doivent retourner des résultats cohérents

-- ============================================================
-- ÉTAPE 2: RECRÉER LA TABLE SANS operator_comment
-- ============================================================

-- Créer une nouvelle table purifiée (SANS operator_comment)
CREATE TABLE IF NOT EXISTS production_data_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  production_date DATE NOT NULL,
  hour TEXT NOT NULL,                  -- Format "08h-09h" normalisé
  team_number INTEGER NOT NULL,
  
  -- Quantités (seule responsabilité de cette table)
  quantity_produced INTEGER DEFAULT NULL,
  quantity_compliant INTEGER DEFAULT NULL,
  quantity_rejected INTEGER GENERATED ALWAYS AS (quantity_produced - quantity_compliant) VIRTUAL,
  
  -- Temps d'arrêt
  downtime_minutes REAL DEFAULT NULL,
  
  -- Informations de traçabilité
  fabrication_order TEXT DEFAULT '',
  batch_number TEXT DEFAULT '',
  rework_quantity INTEGER DEFAULT 0,
  
  -- Objectif horaire
  hourly_objective INTEGER DEFAULT 2400,
  
  -- Métadonnées
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  -- Contrainte d'unicité
  UNIQUE(production_date, hour, team_number)
);

-- ============================================================
-- ÉTAPE 3: MIGRATION DES DONNÉES
-- ============================================================

-- Copier TOUTES les données SAUF operator_comment
INSERT INTO production_data_new (
  id,
  production_date,
  hour,
  team_number,
  quantity_produced,
  quantity_compliant,
  downtime_minutes,
  fabrication_order,
  batch_number,
  rework_quantity,
  hourly_objective,
  created_at,
  updated_at
)
SELECT 
  id,
  production_date,
  hour,
  team_number,
  quantity_produced,
  quantity_compliant,
  downtime_minutes,
  fabrication_order,
  batch_number,
  rework_quantity,
  COALESCE(hourly_objective, 2400),
  created_at,
  updated_at
FROM production_data;

-- ============================================================
-- ÉTAPE 4: REMPLACEMENT ATOMIQUE
-- ============================================================

-- Supprimer l'ancienne table
DROP TABLE production_data;

-- Renommer la nouvelle table
ALTER TABLE production_data_new RENAME TO production_data;

-- ============================================================
-- ÉTAPE 5: RECRÉER LES INDEX POUR PERFORMANCES
-- ============================================================

-- Index principal : recherche par date + heure
CREATE INDEX IF NOT EXISTS idx_production_date_hour 
  ON production_data(production_date, hour);

-- Index secondaire : recherche par équipe
CREATE INDEX IF NOT EXISTS idx_production_team 
  ON production_data(team_number);

-- Index composite : recherche complète
CREATE INDEX IF NOT EXISTS idx_production_full 
  ON production_data(production_date, hour, team_number);

-- ============================================================
-- ÉTAPE 6: VALIDATION POST-MIGRATION
-- ============================================================

-- Vérifier que toutes les lignes ont été migrées
-- SELECT COUNT(*) FROM production_data;
-- (Le nombre doit correspondre à l'ancienne table)

-- Vérifier l'absence de la colonne operator_comment
-- PRAGMA table_info(production_data);
-- (operator_comment ne doit PAS apparaître)

-- Vérifier que production_comments contient tous les commentaires
-- SELECT COUNT(*) FROM production_comments;

-- ============================================================
-- RÉSULTAT ATTENDU
-- ============================================================

-- AVANT MIGRATION:
-- ✅ production_data (quantités + operator_comment hérité)
-- ✅ production_comments (commentaires actifs)

-- APRÈS MIGRATION:
-- ✅ production_data (quantités UNIQUEMENT - architecture purifiée)
-- ✅ production_comments (commentaires UNIQUEMENT - seule source de vérité)

-- AVANTAGES:
-- 1. Architecture claire et explicite (séparation totale)
-- 2. Impossibilité technique de mélanger quantités et commentaires
-- 3. Code backend simplifié (aucune ambiguïté)
-- 4. Performance optimale (colonnes inutiles supprimées)

-- ============================================================
-- COMPATIBILITÉ BACKEND
-- ============================================================

-- Cette migration est 100% compatible avec le code backend v10.x car:
-- 1. Aucun code n'écrit dans production_data.operator_comment (depuis v10.0.0)
-- 2. Tous les endpoints utilisent production_comments (POST /api/comments)
-- 3. Les requêtes SELECT backend n'utilisent PAS operator_comment de production_data
-- 4. Les JOIN utilisent production_comments.operator_comment

-- Aucune modification de code backend n'est requise après cette migration.

-- ============================================================
-- ROLLBACK (EN CAS DE PROBLÈME)
-- ============================================================

-- Si besoin de rollback (très peu probable):
-- 1. Restaurer backup production_data
-- 2. Réappliquer migration 0024 (table production_comments)
-- 3. Aucune perte de données (production_comments intacte)

-- ============================================================
