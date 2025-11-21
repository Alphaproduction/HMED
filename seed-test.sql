-- Seed data de test pour justification d'arrêts
-- Date: 2025-11-21

-- Créer des lignes avec des arrêts importants pour tester la justification
INSERT INTO production_data (
  production_date, hour, team_number, 
  quantity_produced, quantity_compliant, 
  rework_quantity, downtime_minutes, hourly_objective,
  downtime_justified, impactTRS, impactTRG
) VALUES
  -- Équipe 1: Arrêt de 45 minutes (NON justifié)
  ('2025-11-21', '06h-07h', 1, '4500', '4500', 0, 45, 8000, 0, 1, 1),
  
  -- Équipe 1: Arrêt de 30 minutes (NON justifié)
  ('2025-11-21', '07h-08h', 1, '5000', '4800', 200, 30, 8000, 0, 1, 1),
  
  -- Équipe 2: Arrêt de 60 minutes (NON justifié)
  ('2025-11-21', '08h-09h', 2, '0', '0', 0, 60, 8000, 0, 1, 1),
  
  -- Équipe 2: Production normale (pas d'arrêt)
  ('2025-11-21', '09h-10h', 2, '8500', '8400', 100, 0, 8000, 0, 1, 1),
  
  -- Équipe 3: Arrêt de 15 minutes (NON justifié)
  ('2025-11-21', '14h-15h', 3, '7200', '7100', 100, 15, 8000, 0, 1, 1)
ON CONFLICT(production_date, hour, team_number) DO UPDATE SET
  quantity_produced = excluded.quantity_produced,
  quantity_compliant = excluded.quantity_compliant,
  rework_quantity = excluded.rework_quantity,
  downtime_minutes = excluded.downtime_minutes,
  hourly_objective = excluded.hourly_objective,
  downtime_justified = excluded.downtime_justified,
  impactTRS = excluded.impactTRS,
  impactTRG = excluded.impactTRG;
