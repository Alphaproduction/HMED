-- Migration 0030: Nettoyage doublons heures (format HH:00 vs HHh-HHh)
-- Date: 2025-12-11
-- Objectif: Supprimer lignes avec format HH:00 (garder uniquement HHh-HHh)

-- Les doublons sont créés car :
-- - Ancien code créait des lignes avec format "05:00", "06:00", etc.
-- - Nouveau code (v9.6.12+) normalise vers "05h-06h", "06h-07h", etc.
-- Résultat: 2 lignes par créneau horaire

-- Supprimer TOUTES les lignes avec format HH:00 ou HH:MM
DELETE FROM production_data 
WHERE hour LIKE '%:%' 
  AND hour NOT LIKE '%h-%';

-- Note: Cette requête supprime UNIQUEMENT les lignes au format "HH:00" ou "HH:MM"
-- Les lignes au format "HHh-HHh" (format correct) sont CONSERVÉES
