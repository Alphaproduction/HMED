-- Migration 0014: Update existing justifications with correct impactTRS based on category
-- Created: 2025-11-08
-- Purpose: Fix v4.0.156 - Set impactTRS=0 for planned categories, impactTRS=1 for unplanned
-- Impact: Enables correct TRS calculation (excludes planned stops from availability calculation)

-- 🟢 PLANNED CATEGORIES (impactTRS = 0, do NOT impact TRS)
-- These are normal operations: breaks, changeovers, preventive maintenance

UPDATE downtime_justifications 
SET 
  type = 'planned',
  impactTRS = 0,
  impactTRG = 1
WHERE category IN (
  'debut_poste',
  'fin_poste',
  'pause',
  'changement_serie',
  'changement_materiel',
  'maintenance_preventive',
  'reglage_ligne',
  'controle_qualite'
);

-- 🔴 UNPLANNED CATEGORIES (impactTRS = 1, DO impact TRS)
-- These are real losses: breakdowns, material shortage, quality issues

UPDATE downtime_justifications 
SET 
  type = 'unplanned',
  impactTRS = 1,
  impactTRG = 1
WHERE category IN (
  'panne_mecanique',
  'panne_electrique',
  'panne_automatisme',
  'bourrage_ligne',
  'attente_matiere',
  'attente_composant',
  'probleme_qualite',
  'defaut_emballage',
  'probleme_hygiene',
  'probleme_reglage',
  'autre_technique',
  'probleme_environnement',
  'attente_validation',
  'formation_operateur'
);

-- Verification: Count updated records
SELECT 
  type,
  impactTRS,
  COUNT(*) as count
FROM downtime_justifications
GROUP BY type, impactTRS
ORDER BY type, impactTRS;
