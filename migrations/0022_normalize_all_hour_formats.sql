-- ============================================================
-- MIGRATION 0022: NORMALISATION DÉFINITIVE FORMAT HEURE
-- ============================================================
-- 
-- CAUSE RACINE IDENTIFIÉE:
-- Le code initial (4 Oct 2025) utilisait le format HH:00 (05:00, 06:00...)
-- Plus tard, le format a été changé en HHh-HHh (05h-06h, 06h-07h...)
-- Résultat: doublons avec les deux formats dans la base
--
-- CETTE MIGRATION CONVERTIT TOUTES LES ENTRÉES AU BON FORMAT
-- ============================================================

-- ÉTAPE 1: Mettre à jour les entrées production_data avec format HH:00
UPDATE production_data SET hour = '05h-06h' WHERE hour = '05:00';
UPDATE production_data SET hour = '06h-07h' WHERE hour = '06:00';
UPDATE production_data SET hour = '07h-08h' WHERE hour = '07:00';
UPDATE production_data SET hour = '08h-09h' WHERE hour = '08:00';
UPDATE production_data SET hour = '09h-10h' WHERE hour = '09:00';
UPDATE production_data SET hour = '10h-11h' WHERE hour = '10:00';
UPDATE production_data SET hour = '11h-12h' WHERE hour = '11:00';
UPDATE production_data SET hour = '12h-13h' WHERE hour = '12:00';
UPDATE production_data SET hour = '13h-14h' WHERE hour = '13:00';
UPDATE production_data SET hour = '14h-15h' WHERE hour = '14:00';
UPDATE production_data SET hour = '15h-16h' WHERE hour = '15:00';
UPDATE production_data SET hour = '16h-17h' WHERE hour = '16:00';
UPDATE production_data SET hour = '17h-18h' WHERE hour = '17:00';
UPDATE production_data SET hour = '18h-19h' WHERE hour = '18:00';
UPDATE production_data SET hour = '19h-20h' WHERE hour = '19:00';
UPDATE production_data SET hour = '20h-21h' WHERE hour = '20:00';
UPDATE production_data SET hour = '21h-22h' WHERE hour = '21:00';

-- ÉTAPE 2: Mettre à jour les formats HH:00-HH:00
UPDATE production_data SET hour = '05h-06h' WHERE hour = '05:00-06:00';
UPDATE production_data SET hour = '06h-07h' WHERE hour = '06:00-07:00';
UPDATE production_data SET hour = '07h-08h' WHERE hour = '07:00-08:00';
UPDATE production_data SET hour = '08h-09h' WHERE hour = '08:00-09:00';
UPDATE production_data SET hour = '09h-10h' WHERE hour = '09:00-10:00';
UPDATE production_data SET hour = '10h-11h' WHERE hour = '10:00-11:00';
UPDATE production_data SET hour = '11h-12h' WHERE hour = '11:00-12:00';
UPDATE production_data SET hour = '12h-13h' WHERE hour = '12:00-13:00';
UPDATE production_data SET hour = '13h-14h' WHERE hour = '13:00-14:00';
UPDATE production_data SET hour = '14h-15h' WHERE hour = '14:00-15:00';
UPDATE production_data SET hour = '15h-16h' WHERE hour = '15:00-16:00';
UPDATE production_data SET hour = '16h-17h' WHERE hour = '16:00-17:00';
UPDATE production_data SET hour = '17h-18h' WHERE hour = '17:00-18:00';
UPDATE production_data SET hour = '18h-19h' WHERE hour = '18:00-19:00';
UPDATE production_data SET hour = '19h-20h' WHERE hour = '19:00-20:00';
UPDATE production_data SET hour = '20h-21h' WHERE hour = '20:00-21:00';
UPDATE production_data SET hour = '21h-22h' WHERE hour = '21:00-22:00';

-- ÉTAPE 3: Mettre à jour downtime_justifications avec format HH:00
UPDATE downtime_justifications SET hour = '05h-06h' WHERE hour = '05:00';
UPDATE downtime_justifications SET hour = '06h-07h' WHERE hour = '06:00';
UPDATE downtime_justifications SET hour = '07h-08h' WHERE hour = '07:00';
UPDATE downtime_justifications SET hour = '08h-09h' WHERE hour = '08:00';
UPDATE downtime_justifications SET hour = '09h-10h' WHERE hour = '09:00';
UPDATE downtime_justifications SET hour = '10h-11h' WHERE hour = '10:00';
UPDATE downtime_justifications SET hour = '11h-12h' WHERE hour = '11:00';
UPDATE downtime_justifications SET hour = '12h-13h' WHERE hour = '12:00';
UPDATE downtime_justifications SET hour = '13h-14h' WHERE hour = '13:00';
UPDATE downtime_justifications SET hour = '14h-15h' WHERE hour = '14:00';
UPDATE downtime_justifications SET hour = '15h-16h' WHERE hour = '15:00';
UPDATE downtime_justifications SET hour = '16h-17h' WHERE hour = '16:00';
UPDATE downtime_justifications SET hour = '17h-18h' WHERE hour = '17:00';
UPDATE downtime_justifications SET hour = '18h-19h' WHERE hour = '18:00';
UPDATE downtime_justifications SET hour = '19h-20h' WHERE hour = '19:00';
UPDATE downtime_justifications SET hour = '20h-21h' WHERE hour = '20:00';
UPDATE downtime_justifications SET hour = '21h-22h' WHERE hour = '21:00';

-- ÉTAPE 4: Supprimer les doublons (garder l'entrée avec l'ID le plus élevé = la plus récente)
DELETE FROM production_data 
WHERE id NOT IN (
    SELECT MAX(id) 
    FROM production_data 
    GROUP BY production_date, hour, team_number
);

DELETE FROM downtime_justifications 
WHERE id NOT IN (
    SELECT MAX(id) 
    FROM downtime_justifications 
    GROUP BY production_date, hour, team_number, category, reason
);

-- ÉTAPE 5: Mettre à jour le commentaire du schéma (pour documentation)
-- Note: SQLite ne supporte pas ALTER COLUMN COMMENT, donc c'est juste pour référence
-- Le format correct est maintenant: HHh-HHh (ex: 05h-06h, 06h-07h...)
