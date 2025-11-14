-- ===============================================================================
-- seed-dev-complete.sql - Données complètes de développement
-- ===============================================================================

-- Données de test pour aujourd'hui (format 06h-07h attendu par le frontend)
INSERT OR IGNORE INTO production_data (
  production_date, hour, team_number, 
  quantity_produced, quantity_compliant, downtime_minutes, downtime_justified,
  fabrication_order, batch_number, operator_comment, hourly_objective
) VALUES 
  -- Équipe 1 (06h-14h)
  (date('now'), '06h-07h', 1, 2100, 2050, 5, 0, 'OF-2024-001', 'LOT-001', 'Démarrage OK', 2400),
  (date('now'), '07h-08h', 1, 2300, 2280, 2, 0, 'OF-2024-001', 'LOT-001', 'Cadence normale', 2400),
  (date('now'), '08h-09h', 1, 2450, 2430, 0, 0, 'OF-2024-001', 'LOT-001', NULL, 2400),
  (date('now'), '09h-10h', 1, 2500, 2495, 0, 0, 'OF-2024-001', 'LOT-001', NULL, 2400),
  (date('now'), '10h-11h', 1, 2400, 2380, 3, 0, 'OF-2024-001', 'LOT-001', 'Petit réglage', 2400),
  (date('now'), '11h-12h', 1, 2450, 2440, 0, 0, 'OF-2024-001', 'LOT-001', NULL, 2400),
  (date('now'), '12h-13h', 1, 1200, 1190, 30, 1, 'OF-2024-001', 'LOT-001', 'Pause déjeuner', 2400),
  (date('now'), '13h-14h', 1, 2350, 2330, 1, 0, 'OF-2024-001', 'LOT-001', NULL, 2400),
  
  -- Équipe 2 (14h-22h)
  (date('now'), '14h-15h', 2, 2200, 2180, 35, 0, 'OF-2024-002', 'LOT-002', 'Arrêt non justifié', 2400),
  (date('now'), '15h-16h', 2, 2400, 2390, 0, 0, 'OF-2024-002', 'LOT-002', NULL, 2400),
  (date('now'), '16h-17h', 2, 2450, 2440, 0, 0, 'OF-2024-002', 'LOT-002', NULL, 2400),
  (date('now'), '17h-18h', 2, 2380, 2360, 5, 0, 'OF-2024-002', 'LOT-002', NULL, 2400),
  (date('now'), '18h-19h', 2, 1200, 1190, 30, 1, 'OF-2024-002', 'LOT-002', 'Pause dîner', 2400),
  (date('now'), '19h-20h', 2, 2300, 2285, 8, 0, 'OF-2024-002', 'LOT-002', 'Petit incident', 2400),
  (date('now'), '20h-21h', 2, 2400, 2390, 0, 0, 'OF-2024-002', 'LOT-002', NULL, 2400),
  (date('now'), '21h-22h', 2, 2350, 2340, 2, 0, 'OF-2024-002', 'LOT-002', NULL, 2400);

-- Message de succès
SELECT 'Données de seed complètes chargées: 16 lignes' as message;
