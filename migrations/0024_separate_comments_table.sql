-- ============================================================
-- MIGRATION v10.0.0 - SÉPARATION ARCHITECTURALE DES COMMENTAIRES
-- ============================================================
-- 
-- OBJECTIF : Résoudre définitivement le bug "Commentaire écrase Quantité"
-- 
-- PROBLÈME RACINE :
-- - Les commentaires (texte libre) et les quantités (numériques) cohabitent
--   dans la même table production_data
-- - Un UPDATE pour le commentaire peut accidentellement mettre quantity_produced = NULL
-- - La "Fusion/Merge" JavaScript est fragile (15 corrections successives)
--
-- SOLUTION ARCHITECTURALE :
-- - Séparer les commentaires dans une table indépendante production_comments
-- - Garantir l'indépendance totale des workflows (quantités vs commentaires)
-- - Permettre des UPDATE chirurgicaux sans risque de corruption croisée
--
-- ============================================================

-- Créer la nouvelle table production_comments
CREATE TABLE IF NOT EXISTS production_comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  production_date DATE NOT NULL,
  hour_slot TEXT NOT NULL,          -- Format "08h-09h" ou "08:00"
  team_number INTEGER NOT NULL,
  operator_comment TEXT DEFAULT '',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  -- Contrainte d'unicité : un seul commentaire par (date, heure, équipe)
  UNIQUE(production_date, hour_slot, team_number)
);

-- Index pour performances (JOIN avec production_data)
CREATE INDEX IF NOT EXISTS idx_comments_date_hour_team 
  ON production_comments(production_date, hour_slot, team_number);

-- Index pour recherche par date seule
CREATE INDEX IF NOT EXISTS idx_comments_date 
  ON production_comments(production_date);

-- ============================================================
-- MIGRATION DES DONNÉES EXISTANTES
-- ============================================================
-- Copier tous les commentaires non vides de production_data vers production_comments

INSERT INTO production_comments (production_date, hour_slot, team_number, operator_comment, created_at)
SELECT 
  production_date,
  hour AS hour_slot,
  team_number,
  operator_comment,
  created_at
FROM production_data
WHERE operator_comment IS NOT NULL 
  AND operator_comment != ''
  AND operator_comment != 'undefined'
ON CONFLICT(production_date, hour_slot, team_number) DO UPDATE SET
  operator_comment = excluded.operator_comment,
  updated_at = CURRENT_TIMESTAMP;

-- ============================================================
-- NETTOYAGE (OPTIONNEL - À ACTIVER APRÈS VALIDATION)
-- ============================================================
-- Une fois la migration validée en production, on peut supprimer
-- la colonne operator_comment de production_data pour garantir
-- l'unicité de la source de vérité.
--
-- NOTE : SQLite ne supporte pas DROP COLUMN directement.
-- Il faudra recréer la table si on souhaite supprimer la colonne.
-- Pour l'instant, on conserve la colonne pour rétrocompatibilité.

-- Marquer l'ancienne colonne comme dépréciée (via commentaire)
-- ALTER TABLE production_data ... (non supporté en SQLite)

-- ============================================================
-- VALIDATION POST-MIGRATION
-- ============================================================
-- Vérifier que tous les commentaires ont été migrés :
-- SELECT COUNT(*) FROM production_data WHERE operator_comment IS NOT NULL AND operator_comment != '';
-- SELECT COUNT(*) FROM production_comments;
-- 
-- Les deux requêtes devraient retourner le même nombre.
