-- Migration: Fix hour format from HH:MM to HHh-HHh
-- Convertir toutes les heures au format HHh-HHh

-- Mise à jour des heures au format HH:MM vers HHh-HHh
UPDATE production_data 
SET hour = CASE hour
  WHEN '05:00' THEN '05h-06h'
  WHEN '06:00' THEN '06h-07h'
  WHEN '07:00' THEN '07h-08h'
  WHEN '08:00' THEN '08h-09h'
  WHEN '09:00' THEN '09h-10h'
  WHEN '10:00' THEN '10h-11h'
  WHEN '11:00' THEN '11h-12h'
  WHEN '12:00' THEN '12h-13h'
  WHEN '13:00' THEN '13h-14h'
  WHEN '14:00' THEN '14h-15h'
  WHEN '15:00' THEN '15h-16h'
  WHEN '16:00' THEN '16h-17h'
  WHEN '17:00' THEN '17h-18h'
  WHEN '18:00' THEN '18h-19h'
  WHEN '19:00' THEN '19h-20h'
  WHEN '20:00' THEN '20h-21h'
  WHEN '21:00' THEN '21h-22h'
  ELSE hour
END
WHERE hour LIKE '%:%' AND hour NOT LIKE '%h-%';

-- Vérifier le résultat
SELECT 'Lignes mises à jour:' as message, changes() as count;
