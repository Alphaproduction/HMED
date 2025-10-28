-- Données de test pour v2.6.5 - Test du fix isJustified
-- Créer des lignes avec différents scénarios pour tester l'affichage

-- SCÉNARIO 1 : Production saisie avec arrêt justifié
INSERT OR REPLACE INTO production_data 
  (production_date, hour, team_number, quantity_produced, quantity_compliant, operator_comment, downtime_justified, downtime_minutes) 
VALUES 
  ('2025-10-28', '05:00-06:00', 1, 1800, 1750, 'Arrêt machine 30min (justifié)', 1, 30);

-- SCÉNARIO 2 : Production saisie avec arrêt NON justifié
INSERT OR REPLACE INTO production_data 
  (production_date, hour, team_number, quantity_produced, quantity_compliant, operator_comment, downtime_justified, downtime_minutes) 
VALUES 
  ('2025-10-28', '06:00-07:00', 1, 2000, 1950, 'Production normale', 0, 20);

-- SCÉNARIO 3 : Production NULL avec arrêt JUSTIFIÉ (BUG À TESTER)
INSERT OR REPLACE INTO production_data 
  (production_date, hour, team_number, quantity_produced, quantity_compliant, operator_comment, downtime_justified, downtime_minutes) 
VALUES 
  ('2025-10-28', '07:00-08:00', 1, NULL, NULL, '', 1, 60);

-- SCÉNARIO 4 : Production NULL avec arrêt NON justifié (doit afficher "-")
INSERT OR REPLACE INTO production_data 
  (production_date, hour, team_number, quantity_produced, quantity_compliant, operator_comment, downtime_justified, downtime_minutes) 
VALUES 
  ('2025-10-28', '08:00-09:00', 1, NULL, NULL, '', 0, NULL);

-- SCÉNARIO 5 : Production normale
INSERT OR REPLACE INTO production_data 
  (production_date, hour, team_number, quantity_produced, quantity_compliant, operator_comment, downtime_justified, downtime_minutes) 
VALUES 
  ('2025-10-28', '09:00-10:00', 1, 2300, 2280, 'RAS', 0, 5);

-- SCÉNARIO 6 : Équipe 2 - Production avec justification
INSERT OR REPLACE INTO production_data 
  (production_date, hour, team_number, quantity_produced, quantity_compliant, operator_comment, downtime_justified, downtime_minutes) 
VALUES 
  ('2025-10-28', '13:00-14:00', 2, 1500, 1480, 'Changement format prolongé', 1, 45);

-- Vérification
SELECT 
  hour, 
  team_number, 
  quantity_produced, 
  downtime_justified,
  downtime_minutes,
  operator_comment
FROM production_data 
WHERE production_date = '2025-10-28'
ORDER BY hour, team_number;
