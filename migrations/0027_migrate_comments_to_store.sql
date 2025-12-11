-- Migration 0027: Migration commentaires de production_comments vers comments_store
-- Date: 2025-12-11
-- Objectif: Transférer les commentaires existants vers la nouvelle table D3

-- Insérer les commentaires de production_comments dans comments_store
-- En utilisant ON CONFLICT pour éviter les doublons
INSERT INTO comments_store (
    production_date,
    hour_slot,
    team_number,
    operator_comment,
    updated_at
)
SELECT 
    production_date,
    hour_slot,
    team_number,
    operator_comment,
    updated_at
FROM production_comments
WHERE operator_comment IS NOT NULL 
  AND operator_comment != ''
ON CONFLICT(production_date, hour_slot, team_number) 
DO UPDATE SET
    operator_comment = CASE 
        WHEN excluded.updated_at > comments_store.updated_at 
        THEN excluded.operator_comment 
        ELSE comments_store.operator_comment 
    END,
    updated_at = CASE 
        WHEN excluded.updated_at > comments_store.updated_at 
        THEN excluded.updated_at 
        ELSE comments_store.updated_at 
    END;
