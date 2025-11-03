-- Migration: Nettoyer les valeurs avec .0 dans quantity_produced et quantity_compliant
-- Date: 2025-11-03
-- Raison: CAST(INTEGER AS TEXT) peut produire "500.0" au lieu de "500"

-- Nettoyer quantity_produced
UPDATE production_data 
SET quantity_produced = CAST(CAST(quantity_produced AS INTEGER) AS TEXT)
WHERE quantity_produced LIKE '%.%' 
  AND quantity_produced IS NOT NULL
  AND quantity_produced != ''
  AND quantity_produced != '00';

-- Nettoyer quantity_compliant
UPDATE production_data 
SET quantity_compliant = CAST(CAST(quantity_compliant AS INTEGER) AS TEXT)
WHERE quantity_compliant LIKE '%.%' 
  AND quantity_compliant IS NOT NULL
  AND quantity_compliant != ''
  AND quantity_compliant != '00';
