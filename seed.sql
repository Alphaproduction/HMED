-- Données de test pour aujourd'hui
INSERT OR IGNORE INTO production_data 
  (production_date, hour, team_number, quantity_produced, quantity_compliant, operator_comment) 
VALUES 
  -- Équipe 1 (05:00 - 13:00)
  (date('now'), '05:00', 1, 2400, 2350, 'Démarrage normal'),
  (date('now'), '06:00', 1, 2300, 2280, 'Léger problème machine début d''heure'),
  (date('now'), '07:00', 1, 2450, 2420, 'Production stabilisée'),
  (date('now'), '08:00', 1, 2500, 2480, 'Bon rythme'),
  (date('now'), '09:00', 1, 2200, 2150, 'Changement de lot - arrêt 15min'),
  (date('now'), '10:00', 1, 1200, 1180, 'Pause équipe 30min'),
  (date('now'), '11:00', 1, 2400, 2370, 'Reprise après pause'),
  (date('now'), '12:00', 1, 2350, 2320, 'Préparation fin d''équipe'),
  
  -- Équipe 2 (13:00 - 21:00)
  (date('now'), '13:00', 2, 2100, 2050, 'Prise de poste - vérifications'),
  (date('now'), '14:00', 2, 2450, 2420, 'Montée en cadence'),
  (date('now'), '15:00', 2, 2500, 2485, 'Cadence optimale'),
  (date('now'), '16:00', 2, 2480, 2460, 'Maintien du rythme'),
  (date('now'), '17:00', 2, 1800, 1780, 'Nettoyage machine programmé'),
  (date('now'), '17:30', 2, 1200, 1190, 'Pause équipe 30min'),
  (date('now'), '18:00', 2, 2300, 2270, 'Reprise production'),
  (date('now'), '19:00', 2, 2400, 2380, 'Production stable'),
  (date('now'), '20:00', 2, 2200, 2180, 'Fin de poste - ralentissement');