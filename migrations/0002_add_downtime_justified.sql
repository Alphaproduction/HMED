-- Ajout de la colonne downtime_justified pour la persistence des justifications
-- 0 = non justifié, 1 = justifié

ALTER TABLE production_data ADD COLUMN downtime_justified INTEGER DEFAULT 0;

-- Ajouter fabrication_order et batch_number s'ils n'existent pas déjà
ALTER TABLE production_data ADD COLUMN fabrication_order TEXT DEFAULT '';
ALTER TABLE production_data ADD COLUMN batch_number TEXT DEFAULT '';

-- Créer un index pour optimiser les requêtes sur downtime_justified
CREATE INDEX IF NOT EXISTS idx_downtime_justified ON production_data(downtime_justified);
