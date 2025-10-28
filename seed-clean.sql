-- Nettoyage et réinitialisation des données pour test TRS/TRG correct

-- Supprimer TOUTES les données existantes
DELETE FROM production_data WHERE production_date = '2025-10-28';

-- Insérer seulement les lignes de test avec données réelles (format correct: XXh-YYh)
INSERT INTO production_data 
  (production_date, hour, team_number, quantity_produced, quantity_compliant, operator_comment, downtime_justified, downtime_minutes) 
VALUES 
  -- Équipe 1 - Heures avec production
  ('2025-10-28', '05h-06h', 1, 1800, 1750, 'Arrêt machine 30min (justifié)', 1, 30),
  ('2025-10-28', '06h-07h', 1, 2000, 1950, 'Production normale', 0, 20),
  ('2025-10-28', '07h-08h', 1, NULL, NULL, '', 1, 60),
  ('2025-10-28', '08h-09h', 1, NULL, NULL, '', 0, NULL),
  ('2025-10-28', '09h-10h', 1, 2300, 2280, 'RAS', 0, 5),
  ('2025-10-28', '10h-11h', 1, 1200, 1180, 'Pause', 0, 0),
  ('2025-10-28', '11h-12h', 1, 2400, 2350, 'Production normale', 0, 0),
  ('2025-10-28', '12h-13h', 1, 2200, 2150, 'Fin équipe 1', 0, 10),
  
  -- Équipe 2 - Heures avec production
  ('2025-10-28', '13h-14h', 2, 1500, 1480, 'Changement format prolongé', 1, 45),
  ('2025-10-28', '14h-15h', 2, 2300, 2250, 'Production normale', 0, 5),
  ('2025-10-28', '15h-16h', 2, 2400, 2380, 'Production excellente', 0, 0),
  ('2025-10-28', '16h-17h', 2, 2350, 2300, 'Production normale', 0, 2),
  ('2025-10-28', '17h-18h', 2, 1200, 1180, 'Pause', 0, 0),
  ('2025-10-28', '18h-19h', 2, 2300, 2250, 'Reprise production', 0, 5),
  ('2025-10-28', '19h-20h', 2, 2400, 2390, 'Production excellente', 0, 0),
  ('2025-10-28', '20h-21h', 2, 2100, 2050, 'Fin équipe 2', 0, 15);

-- Vérification: Afficher les données insérées
SELECT 
  hour,
  team_number, 
  quantity_produced,
  quantity_compliant,
  downtime_justified,
  downtime_minutes,
  operator_comment
FROM production_data 
WHERE production_date = '2025-10-28'
ORDER BY hour, team_number;
