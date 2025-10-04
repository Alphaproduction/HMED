-- Base de données initialisée sans données de test
-- Le tableau sera vierge pour permettre la saisie par les opérateurs

-- Optionnel : Créer des lignes vierges pour la date du jour si nécessaire
-- Cette section peut être décommentée si vous souhaitez pré-créer les lignes horaires vides

/*
-- Créer des entrées vides pour la journée courante
INSERT OR IGNORE INTO production_data 
  (production_date, hour, team_number, quantity_produced, quantity_compliant, operator_comment) 
VALUES 
  -- Équipe 1 (05:00 - 12:00)
  (date('now'), '05:00', 1, 0, 0, ''),
  (date('now'), '06:00', 1, 0, 0, ''),
  (date('now'), '07:00', 1, 0, 0, ''),
  (date('now'), '08:00', 1, 0, 0, ''),
  (date('now'), '09:00', 1, 0, 0, ''),
  (date('now'), '10:00', 1, 0, 0, ''),
  (date('now'), '11:00', 1, 0, 0, ''),
  (date('now'), '12:00', 1, 0, 0, ''),
  
  -- Équipe 2 (13:00 - 20:00)
  (date('now'), '13:00', 2, 0, 0, ''),
  (date('now'), '14:00', 2, 0, 0, ''),
  (date('now'), '15:00', 2, 0, 0, ''),
  (date('now'), '16:00', 2, 0, 0, ''),
  (date('now'), '17:00', 2, 0, 0, ''),
  (date('now'), '17:30', 2, 0, 0, ''),
  (date('now'), '18:00', 2, 0, 0, ''),
  (date('now'), '19:00', 2, 0, 0, ''),
  (date('now'), '20:00', 2, 0, 0, '');
*/