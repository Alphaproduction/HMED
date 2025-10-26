-- Ajouter colonne pour stocker l'état de justification des arrêts
ALTER TABLE production_data ADD COLUMN downtime_justified INTEGER DEFAULT 0;

-- 0 = non justifié, 1 = justifié
