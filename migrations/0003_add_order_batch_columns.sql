-- Ajout des colonnes fabrication_order et batch_number
-- Ces colonnes sont nécessaires pour les nouvelles fonctionnalités

ALTER TABLE production_data ADD COLUMN fabrication_order TEXT;
ALTER TABLE production_data ADD COLUMN batch_number TEXT;

-- Index pour améliorer les performances
CREATE INDEX IF NOT EXISTS idx_production_fabrication_order ON production_data(fabrication_order);
CREATE INDEX IF NOT EXISTS idx_production_batch_number ON production_data(batch_number);