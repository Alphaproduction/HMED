-- Migration 0015: Suppression de la table orpheline downtime_column_state
-- Date: 2025-11-15
-- Raison: Simplification architecturale. La table est désynchronisée
--         et non lue par l'API principale (GET /api/production/:date).
-- Impact: Élimine le risque de conflit avec production_data.downtime_justified.

-- Suppression de la table
DROP TABLE IF EXISTS downtime_column_state;

-- Suppression des index associés
DROP INDEX IF EXISTS idx_downtime_state_date_team;
DROP INDEX IF EXISTS idx_downtime_state_date;
DROP INDEX IF EXISTS idx_downtime_state_justified;

-- Suppression du trigger (si existant)
DROP TRIGGER IF EXISTS update_downtime_state_timestamp;

-- ✅ Cohérence garantie : La source de vérité est désormais uniquement
--    production_data.downtime_justified et downtime_justifications.
