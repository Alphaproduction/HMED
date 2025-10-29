-- Données de test pour la production
INSERT OR IGNORE INTO production_data (
  id, production_date, hour, team_number,
  quantity_produced, quantity_compliant,
  fabrication_order, batch_number,
  operator_comment
) VALUES 
  (1, '2025-10-29', '06h-07h', 1, 2350, 2300, 'OF-2025-001', 'LOT-251029-A', 'Production normale'),
  (2, '2025-10-29', '07h-08h', 1, 2400, 2380, 'OF-2025-001', 'LOT-251029-A', 'Excellent rendement'),
  (3, '2025-10-29', '08h-09h', 1, 2200, 2150, 'OF-2025-001', 'LOT-251029-A', 'Ralentissement technique'),
  (4, '2025-10-29', '09h-10h', 1, 2500, 2480, 'OF-2025-001', 'LOT-251029-A', 'Retour à la normale'),
  (5, '2025-10-29', '10h-11h', 1, 2400, 2390, 'OF-2025-001', 'LOT-251029-A', 'Performance stable');

-- Quelques arrêts de production
INSERT OR IGNORE INTO downtime_justifications (
  production_date, hour, team_number,
  duration_minutes, category, reason
) VALUES
  ('2025-10-29', '08h-09h', 1, 15, 'Problème technique', 'Ajustement vitesse convoyeur'),
  ('2025-10-29', '09h-10h', 1, 8, 'Changement format', 'Passage format 50ml à 100ml');
