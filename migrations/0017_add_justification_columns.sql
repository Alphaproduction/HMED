-- Migration 0017: Ajouter colonnes justification dans production_data
-- Date: 2025-11-20
-- Objectif: Réintroduire downtime_justified et ajouter impactTRS/impactTRG

-- CONTEXTE:
-- Migration 0016 avait supprimé downtime_justified pour éviter redondance
-- PROBLÈME: Code backend nécessite ces colonnes pour performance
-- SOLUTION: Réintroduire avec architecture claire

-- ============================================
-- ÉTAPE 1: Ajouter downtime_justified
-- ============================================

ALTER TABLE production_data ADD COLUMN downtime_justified INTEGER DEFAULT 0;

-- ============================================
-- ÉTAPE 2: Ajouter impactTRS et impactTRG
-- ============================================

-- impactTRS: 1 si l'arrêt impacte le TRS (non planifié), 0 sinon (planifié)
ALTER TABLE production_data ADD COLUMN impactTRS INTEGER DEFAULT 1;

-- impactTRG: 1 si l'arrêt impacte le TRG, 0 sinon
ALTER TABLE production_data ADD COLUMN impactTRG INTEGER DEFAULT 1;

-- ============================================
-- ÉTAPE 3: Créer index pour requêtes
-- ============================================

CREATE INDEX IF NOT EXISTS idx_downtime_justified 
ON production_data(downtime_justified);

CREATE INDEX IF NOT EXISTS idx_impactTRS 
ON production_data(impactTRS);

-- ============================================
-- ÉTAPE 4: Synchroniser données existantes
-- ============================================

-- Marquer lignes justifiées depuis downtime_justifications
UPDATE production_data
SET downtime_justified = 1
WHERE EXISTS (
  SELECT 1 FROM downtime_justifications dj
  WHERE dj.production_date = production_data.production_date 
    AND dj.hour = production_data.hour 
    AND dj.team_number = production_data.team_number
);

-- Mettre à jour impactTRS depuis justifications
-- Si TOUTES les justifications sont planifiées (type='planned'), impactTRS=0
UPDATE production_data
SET impactTRS = 0
WHERE EXISTS (
  SELECT 1 FROM downtime_justifications dj
  WHERE dj.production_date = production_data.production_date 
    AND dj.hour = production_data.hour 
    AND dj.team_number = production_data.team_number
    AND dj.type = 'planned'
)
AND NOT EXISTS (
  SELECT 1 FROM downtime_justifications dj
  WHERE dj.production_date = production_data.production_date 
    AND dj.hour = production_data.hour 
    AND dj.team_number = production_data.team_number
    AND dj.type != 'planned'
);

-- ============================================
-- ARCHITECTURE CLARIFIÉE
-- ============================================

-- production_data: Cache pour performance (dénormalisé)
--   - downtime_justified: Flag rapide (0/1)
--   - impactTRS: Impact sur TRS calculé (0/1)
--   - impactTRG: Impact sur TRG calculé (0/1)
--
-- downtime_justifications: Source de vérité
--   - Détails complets des justifications
--   - Type: 'planned'/'unplanned'/'legacy'
--   - Mis à jour par /api/downtime-justifications
--
-- SYNCHRONISATION:
--   POST /api/downtime-justifications met à jour les deux tables
