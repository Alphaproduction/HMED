-- Migration: Ajouter colonne rework_quantity (quantité reprise)
-- Date: 2025-10-20
-- Description: Permet de suivre les quantités à retravailler/reprendre
-- 
-- NOTE: SQLite n'a pas de ADD COLUMN IF NOT EXISTS
-- Cette migration est idempotente via CREATE INDEX IF NOT EXISTS uniquement

-- Créer index pour performances (idempotent)
CREATE INDEX IF NOT EXISTS idx_production_rework ON production_data(rework_quantity);

-- Commentaire: La colonne rework_quantity doit être créée dans 0001_initial_schema.sql
-- pour éviter les erreurs de colonnes dupliquées lors des réapplications
