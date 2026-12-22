-- Migration 0029: Suppression colonne operator_comment dans production_data
-- Date initiale: 2025-12-11 ; corrigee 2026-12-22.
--
-- La migration 0025 reconstruit deja production_data sans operator_comment,
-- sans downtime_justified, impactTRS, impactTRG ni supervisor_comment.
-- L'ancienne version de 0029 recopiait downtime_justified/impactTRS/impactTRG,
-- colonnes inexistantes apres 0025, et echouait avec "no such column".
-- Cette migration est donc une validation idempotente : aucune colonne legacy
-- n'est reintroduite ; les justifications restent dans downtime_justifications
-- et les commentaires dans comments_store.

SELECT 1;
