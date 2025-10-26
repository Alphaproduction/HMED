-- Migration pour supprimer les fonctionnalités IA
-- Supprime la table ai_suggestions si elle existe

DROP TABLE IF EXISTS ai_suggestions;
DROP INDEX IF EXISTS idx_ai_suggestions_production;

-- Mise à jour de la table production_data pour supprimer toute colonne AI si elle existe
-- (Cette ligne est sécurisée car elle ignore les erreurs si la colonne n'existe pas)