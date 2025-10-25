-- =====================================================
-- NETTOYAGE BASE DE PRODUCTION - Heures Numériques
-- v1.4.31 - Correction Bug 349-364
-- =====================================================

-- DIAGNOSTIC: Vérifier les heures corrompues
-- SELECT hour, COUNT(*) as count 
-- FROM production_data 
-- WHERE hour NOT LIKE '%h-%' 
-- GROUP BY hour;

-- ÉTAPE 1: Supprimer toutes les lignes avec des heures numériques ou mal formatées
-- (Tout ce qui ne contient pas 'h-' est considéré comme corrompu)
DELETE FROM production_data 
WHERE hour NOT LIKE '%h-%';

-- ÉTAPE 2: Supprimer les justifications associées aux heures corrompues
DELETE FROM downtime_justifications 
WHERE hour NOT LIKE '%h-%';

-- ÉTAPE 3: Vérification finale
SELECT 
  'Lignes restantes' as check_type,
  COUNT(*) as count,
  MIN(hour) as first_hour,
  MAX(hour) as last_hour
FROM production_data;

-- RÉSULTAT ATTENDU:
-- - Toutes les heures doivent être au format "HHh-HHh" (ex: "05h-06h")
-- - Les heures doivent aller de "05h-06h" à "20h-21h"
-- - Aucune valeur numérique (349, 350, etc.) ne doit rester
