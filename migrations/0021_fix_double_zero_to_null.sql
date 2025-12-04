-- 🔥 v9.6.9: FIX CRITIQUE - Les lignes avec "00" (string double zéro) 
-- qui n'ont jamais été saisies doivent avoir NULL au lieu de "00"
-- 
-- CAUSE RACINE:
-- Le code JavaScript envoyait "00" au lieu de NULL pour les lignes vides
-- La migration 0012 ne corrigeait que les INTEGER 0, pas les STRING "00"
--
-- RÈGLE MÉTIER:
-- - NULL = Opérateur n'a RIEN saisi (heure non travaillée)
-- - "00" = Opérateur a saisi DOUBLE ZÉRO intentionnellement (arrêt complet justifié)
-- - 0 = Opérateur a saisi zéro (production nulle mais heure travaillée)
--
-- Cette migration corrige les "00" en NULL UNIQUEMENT pour les lignes
-- qui n'ont PAS de commentaire opérateur (indiquant qu'elles n'ont jamais été saisies)

-- Étape 1: Identifier les lignes concernées (debug)
-- SELECT id, hour, quantity_produced, operator_comment 
-- FROM production_data 
-- WHERE quantity_produced = '00' 
--   AND (operator_comment IS NULL OR operator_comment = '');

-- Étape 2: Corriger quantity_produced = '00' → NULL pour lignes non saisies
UPDATE production_data
SET quantity_produced = NULL
WHERE quantity_produced = '00'
  AND (operator_comment IS NULL OR operator_comment = '');

-- Étape 3: Corriger quantity_compliant = '00' → NULL pour lignes non saisies  
UPDATE production_data
SET quantity_compliant = NULL
WHERE quantity_compliant = '00'
  AND (operator_comment IS NULL OR operator_comment = '');

-- Étape 4: Log du nettoyage
-- SELECT COUNT(*) as cleaned_rows FROM production_data WHERE quantity_produced IS NULL;
