-- 🧹 Script de Nettoyage : Supprimer les lignes avec ancien format HH:MM
-- Version: v4.0.53
-- Date: 2025-11-01

-- ÉTAPE 1: Voir les doublons avant suppression
SELECT 
  '=== AVANT SUPPRESSION ===' as message,
  COUNT(*) as total_lines,
  SUM(CASE WHEN hour LIKE '%:%' THEN 1 ELSE 0 END) as old_format_count,
  SUM(CASE WHEN hour LIKE '%h-%' THEN 1 ELSE 0 END) as new_format_count
FROM production_data;

-- ÉTAPE 2: Lister les lignes à supprimer
SELECT 
  id,
  production_date,
  hour,
  team_number,
  quantity_produced,
  'À SUPPRIMER' as action
FROM production_data
WHERE hour LIKE '%:%'
ORDER BY production_date DESC, team_number, hour
LIMIT 20;

-- ÉTAPE 3: Supprimer les lignes avec ancien format (HH:MM)
-- ⚠️ ATTENTION: Cette action est IRREVERSIBLE !
DELETE FROM production_data 
WHERE hour LIKE '%:%';

-- ÉTAPE 4: Vérifier le résultat
SELECT 
  '=== APRÈS SUPPRESSION ===' as message,
  COUNT(*) as total_lines,
  SUM(CASE WHEN hour LIKE '%:%' THEN 1 ELSE 0 END) as old_format_count,
  SUM(CASE WHEN hour LIKE '%h-%' THEN 1 ELSE 0 END) as new_format_count
FROM production_data;

-- ÉTAPE 5: Vérifier par date
SELECT 
  production_date,
  COUNT(*) as lines_count,
  COUNT(DISTINCT team_number) as teams_count,
  GROUP_CONCAT(DISTINCT hour) as hours_sample
FROM production_data
GROUP BY production_date
ORDER BY production_date DESC
LIMIT 10;
