-- Migration 0028: Suppression table production_comments (ancienne table)
-- Date: 2025-12-11
-- Objectif: Nettoyer l'ancienne table après migration vers comments_store (D3)

-- IMPORTANT: Vérifier que la migration 0027 est terminée avant d'exécuter !
-- Vérifier avec: SELECT COUNT(*) FROM comments_store;
-- Devrait être égal à: SELECT COUNT(*) FROM production_comments WHERE operator_comment != '';

-- Supprimer l'ancienne table production_comments
DROP TABLE IF EXISTS production_comments;

-- Note: Les routes /api/comments peuvent être supprimées du code après cette migration
-- La nouvelle architecture D3 utilise exclusivement:
-- - /api/comments-store pour l'écriture
-- - /api/production/:date pour la lecture fusionnée
