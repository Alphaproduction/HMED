-- =====================================================
-- MIGRATION HEURES PRODUCTION - Conversion vers HHh-HHh
-- v1.4.31 - Correction Bug 349-364
-- =====================================================

-- ÉTAPE 1: Convertir format "HH:00-HH:00" → "HHh-HHh"
UPDATE production_data 
SET hour = REPLACE(REPLACE(hour, ':00-', 'h-'), ':00', 'h')
WHERE hour LIKE '%:%-%:%';

-- ÉTAPE 2: Convertir format "HH:00" seul → "HHh-(HH+1)h"
-- Ceci convertit "05:00" → "05h-06h", "10:00" → "10h-11h", etc.
UPDATE production_data
SET hour = (
  CASE 
    WHEN hour = '05:00' THEN '05h-06h'
    WHEN hour = '06:00' THEN '06h-07h'
    WHEN hour = '07:00' THEN '07h-08h'
    WHEN hour = '08:00' THEN '08h-09h'
    WHEN hour = '09:00' THEN '09h-10h'
    WHEN hour = '10:00' THEN '10h-11h'
    WHEN hour = '11:00' THEN '11h-12h'
    WHEN hour = '12:00' THEN '12h-13h'
    WHEN hour = '13:00' THEN '13h-14h'
    WHEN hour = '14:00' THEN '14h-15h'
    WHEN hour = '15:00' THEN '15h-16h'
    WHEN hour = '16:00' THEN '16h-17h'
    WHEN hour = '17:00' THEN '17h-18h'
    WHEN hour = '18:00' THEN '18h-19h'
    WHEN hour = '19:00' THEN '19h-20h'
    WHEN hour = '20:00' THEN '20h-21h'
    WHEN hour = '21:00' THEN '21h-22h'
    ELSE hour
  END
)
WHERE hour NOT LIKE '%h-%';

-- ÉTAPE 3: Convertir downtime_justifications aussi
UPDATE downtime_justifications
SET hour = REPLACE(REPLACE(hour, ':00-', 'h-'), ':00', 'h')
WHERE hour LIKE '%:%-%:%';

UPDATE downtime_justifications
SET hour = (
  CASE 
    WHEN hour = '05:00' THEN '05h-06h'
    WHEN hour = '06:00' THEN '06h-07h'
    WHEN hour = '07:00' THEN '07h-08h'
    WHEN hour = '08:00' THEN '08h-09h'
    WHEN hour = '09:00' THEN '09h-10h'
    WHEN hour = '10:00' THEN '10h-11h'
    WHEN hour = '11:00' THEN '11h-12h'
    WHEN hour = '12:00' THEN '12h-13h'
    WHEN hour = '13:00' THEN '13h-14h'
    WHEN hour = '14:00' THEN '14h-15h'
    WHEN hour = '15:00' THEN '15h-16h'
    WHEN hour = '16:00' THEN '16h-17h'
    WHEN hour = '17:00' THEN '17h-18h'
    WHEN hour = '18:00' THEN '18h-19h'
    WHEN hour = '19:00' THEN '19h-20h'
    WHEN hour = '20:00' THEN '20h-21h'
    WHEN hour = '21:00' THEN '21h-22h'
    ELSE hour
  END
)
WHERE hour NOT LIKE '%h-%';

-- ÉTAPE 4: Vérification finale
SELECT 
  'Production Data' as table_name,
  COUNT(*) as total_rows,
  SUM(CASE WHEN hour LIKE '%h-%' THEN 1 ELSE 0 END) as format_ok,
  SUM(CASE WHEN hour NOT LIKE '%h-%' THEN 1 ELSE 0 END) as format_ko
FROM production_data;

SELECT 
  'Justifications' as table_name,
  COUNT(*) as total_rows,
  SUM(CASE WHEN hour LIKE '%h-%' THEN 1 ELSE 0 END) as format_ok,
  SUM(CASE WHEN hour NOT LIKE '%h-%' THEN 1 ELSE 0 END) as format_ko
FROM downtime_justifications;
