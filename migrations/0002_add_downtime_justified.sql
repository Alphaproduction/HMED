-- Ajout de la colonne downtime_justified pour la persistence des justifications
-- 0 = non justifié, 1 = justifié
-- 
-- NOTE: SQLite n'a pas de ADD COLUMN IF NOT EXISTS
-- Si la migration échoue avec "duplicate column", c'est que la colonne existe déjà

-- Cette migration est intentionnellement vide car les colonnes
-- ont déjà été créées dans 0001_initial_schema.sql
-- Nous gardons ce fichier pour compatibilité avec l'historique des migrations

CREATE INDEX IF NOT EXISTS idx_downtime_justified ON production_data(downtime_justified);
