-- ===============================================================================
-- seed-dev.sql - Données de développement pour tests locaux
-- ===============================================================================
--
-- Ce fichier sert à peupler la base D1 locale avec des données de test
-- Il est exécuté automatiquement au démarrage via start-dev.sh
--
-- USAGE: npx wrangler d1 execute aic-760-production --local --file=seed-dev.sql
--
-- ===============================================================================

-- Données de test pour aujourd'hui
INSERT OR IGNORE INTO production_data (
  production_date, hour, team_number, 
  quantity_produced, quantity_compliant, downtime_minutes,
  fabrication_order, batch_number, operator_comment
) VALUES 
  (date('now'), '06:00', 1, 2100, 2050, 5.2, 'OF-2024-001', 'LOT241026-001', 'Démarrage OK'),
  (date('now'), '07:00', 1, 2300, 2280, 2.1, 'OF-2024-001', 'LOT241026-001', 'Cadence normale'),
  (date('now'), '08:00', 1, 2450, 2430, 0, 'OF-2024-001', 'LOT241026-001', NULL),
  (date('now'), '09:00', 1, 2500, 2495, 0, 'OF-2024-001', 'LOT241026-001', NULL);

-- Message de succès
SELECT 'Données de seed chargées avec succès' as message;
