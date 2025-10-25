-- 🔄 MIGRATION FORMAT HORAIRE : HH:00-HH:00 → HHh-HHh
-- Version : v1.4.28
-- Date : 2025-10-25
-- 
-- ⚠️ ATTENTION : Ce script est OPTIONNEL
-- L'application supporte désormais les DEUX formats simultanément
-- Exécuter ce script uniquement si vous souhaitez uniformiser toutes les données
--
-- Usage Local (développement) :
--   npx wrangler d1 execute aic-760-production --local --file=migration_format_heures.sql
--
-- Usage Production (après tests) :
--   npx wrangler d1 execute aic-760-production --file=migration_format_heures.sql

-- ===================================================================
-- MIGRATION TABLE : production_data
-- ===================================================================

-- Équipe 1 : 05h-13h (9 heures de production)
UPDATE production_data SET hour = '05h-06h' WHERE hour = '05:00-06:00';
UPDATE production_data SET hour = '06h-07h' WHERE hour = '06:00-07:00';
UPDATE production_data SET hour = '07h-08h' WHERE hour = '07:00-08:00';
UPDATE production_data SET hour = '08h-09h' WHERE hour = '08:00-09:00';
UPDATE production_data SET hour = '09h-10h' WHERE hour = '09:00-10:00';
UPDATE production_data SET hour = '10h-11h' WHERE hour = '10:00-11:00'; -- Pause Équipe 1
UPDATE production_data SET hour = '11h-12h' WHERE hour = '11:00-12:00';
UPDATE production_data SET hour = '12h-13h' WHERE hour = '12:00-13:00';
UPDATE production_data SET hour = '13h-14h' WHERE hour = '13:00-14:00';

-- Équipe 2 : 13h-20h (8 heures de production)
UPDATE production_data SET hour = '14h-15h' WHERE hour = '14:00-15:00';
UPDATE production_data SET hour = '15h-16h' WHERE hour = '15:00-16:00';
UPDATE production_data SET hour = '16h-17h' WHERE hour = '16:00-17:00';
UPDATE production_data SET hour = '17h-18h' WHERE hour = '17:00-18:00'; -- Pause Équipe 2
UPDATE production_data SET hour = '18h-19h' WHERE hour = '18:00-19:00';
UPDATE production_data SET hour = '19h-20h' WHERE hour = '19:00-20:00';
UPDATE production_data SET hour = '20h-21h' WHERE hour = '20:00-21:00';

-- Anciennes heures supprimées (ne devraient plus exister, mais par sécurité)
UPDATE production_data SET hour = '21h-22h' WHERE hour = '21:00-22:00';
UPDATE production_data SET hour = '04h-05h' WHERE hour = '04:00-05:00';

-- ===================================================================
-- MIGRATION TABLE : downtime_justifications
-- ===================================================================

-- Équipe 1 : 05h-13h
UPDATE downtime_justifications SET hour = '05h-06h' WHERE hour = '05:00-06:00';
UPDATE downtime_justifications SET hour = '06h-07h' WHERE hour = '06:00-07:00';
UPDATE downtime_justifications SET hour = '07h-08h' WHERE hour = '07:00-08:00';
UPDATE downtime_justifications SET hour = '08h-09h' WHERE hour = '08:00-09:00';
UPDATE downtime_justifications SET hour = '09h-10h' WHERE hour = '09:00-10:00';
UPDATE downtime_justifications SET hour = '10h-11h' WHERE hour = '10:00-11:00';
UPDATE downtime_justifications SET hour = '11h-12h' WHERE hour = '11:00-12:00';
UPDATE downtime_justifications SET hour = '12h-13h' WHERE hour = '12:00-13:00';
UPDATE downtime_justifications SET hour = '13h-14h' WHERE hour = '13:00-14:00';

-- Équipe 2 : 13h-20h
UPDATE downtime_justifications SET hour = '14h-15h' WHERE hour = '14:00-15:00';
UPDATE downtime_justifications SET hour = '15h-16h' WHERE hour = '15:00-16:00';
UPDATE downtime_justifications SET hour = '16h-17h' WHERE hour = '16:00-17:00';
UPDATE downtime_justifications SET hour = '17h-18h' WHERE hour = '17:00-18:00';
UPDATE downtime_justifications SET hour = '18h-19h' WHERE hour = '18:00-19:00';
UPDATE downtime_justifications SET hour = '19h-20h' WHERE hour = '19:00-20:00';
UPDATE downtime_justifications SET hour = '20h-21h' WHERE hour = '20:00-21:00';

-- Anciennes heures
UPDATE downtime_justifications SET hour = '21h-22h' WHERE hour = '21:00-22:00';
UPDATE downtime_justifications SET hour = '04h-05h' WHERE hour = '04:00-05:00';

-- ===================================================================
-- VÉRIFICATION POST-MIGRATION
-- ===================================================================

-- Afficher la distribution des formats horaires dans production_data
SELECT 
  hour,
  COUNT(*) as nb_lignes,
  MIN(production_date) as premiere_date,
  MAX(production_date) as derniere_date
FROM production_data
GROUP BY hour
ORDER BY hour;

-- Afficher la distribution des formats horaires dans downtime_justifications
SELECT 
  hour,
  COUNT(*) as nb_justifications,
  MIN(production_date) as premiere_date,
  MAX(production_date) as derniere_date
FROM downtime_justifications
GROUP BY hour
ORDER BY hour;

-- Vérifier qu'il ne reste plus de données avec ancien format
SELECT 
  'production_data' as table_name,
  COUNT(*) as nb_ancien_format
FROM production_data
WHERE hour LIKE '%:00%'

UNION ALL

SELECT 
  'downtime_justifications' as table_name,
  COUNT(*) as nb_ancien_format
FROM downtime_justifications
WHERE hour LIKE '%:00%';

-- ===================================================================
-- RÉSULTAT ATTENDU
-- ===================================================================
-- Après cette migration, vous devriez voir :
-- - Tous les horaires au format HHh-HHh (ex: "15h-16h")
-- - 0 entrées avec ancien format (HH:00-HH:00)
-- - Les horaires actuels : 05h-06h jusqu'à 20h-21h
-- - Équipe 1 : 9 lignes (05h à 13h)
-- - Équipe 2 : 8 lignes (13h à 20h)
-- - Total : 17 heures de production par jour
