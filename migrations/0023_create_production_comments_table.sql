-- Migration 0023: Créer table indépendante pour les commentaires
-- Date: 2025-12-10
-- Version: v10.0.0 - BREAKING CHANGE: Séparation des commentaires
--
-- OBJECTIF: Éliminer définitivement les race conditions entre commentaires et quantités
-- PRINCIPE: "Séparation des pouvoirs" - Commentaires et quantités dans des tables séparées
--
-- AVANTAGES:
-- 1. Sauvegarde commentaire ne touche JAMAIS aux quantités
-- 2. Sauvegarde quantité ne touche JAMAIS aux commentaires
-- 3. Plus de fusion/merge fragile
-- 4. Plus de CHECK-FIRST complexe pour commentaires
-- 5. Performances améliorées (requêtes plus légères)

-- Table dédiée uniquement aux commentaires opérateurs
CREATE TABLE IF NOT EXISTS production_comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    production_date DATE NOT NULL,
    hour_slot TEXT NOT NULL,      -- Format: "05h-06h", "06h-07h", etc.
    team_number INTEGER NOT NULL, -- 1 ou 2
    operator_comment TEXT,         -- Le commentaire opérateur
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    
    -- Contrainte d'unicité: Un seul commentaire par date/heure/équipe
    UNIQUE(production_date, hour_slot, team_number)
);

-- Index pour performance de lecture (par date)
CREATE INDEX IF NOT EXISTS idx_comments_date 
    ON production_comments(production_date);

-- Index pour recherche rapide par date+heure+équipe
CREATE INDEX IF NOT EXISTS idx_comments_lookup 
    ON production_comments(production_date, hour_slot, team_number);

-- Migration des commentaires existants depuis production_data
-- (Copie ponctuelle, pas de synchronisation continue)
INSERT OR IGNORE INTO production_comments (production_date, hour_slot, team_number, operator_comment)
SELECT 
    production_date,
    hour as hour_slot,
    team_number,
    operator_comment
FROM production_data
WHERE operator_comment IS NOT NULL 
  AND operator_comment != '';

-- Note: Les commentaires dans production_data NE SONT PAS supprimés
-- pour assurer la compatibilité descendante pendant la transition.
-- Ils pourront être supprimés dans une future migration après validation complète.
