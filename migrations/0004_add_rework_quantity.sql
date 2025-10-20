-- Migration: Ajouter colonne rework_quantity (quantité reprise)
-- Date: 2025-10-20
-- Description: Permet de suivre les quantités à retravailler/reprendre

-- Ajouter colonne rework_quantity à la table production_data
ALTER TABLE production_data ADD COLUMN rework_quantity INTEGER DEFAULT 0;

-- Créer index pour performances
CREATE INDEX IF NOT EXISTS idx_production_rework ON production_data(rework_quantity);

-- Commentaire: Cette colonne optionnelle permet à l'opérateur de déclarer
-- les quantités nécessitant une reprise/retouche, affectant le TRQ
