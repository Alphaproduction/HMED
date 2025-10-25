-- 🧹 NETTOYAGE FORMAT HORAIRE - v1.4.30
-- Date : 2025-10-25
-- Objectif : Supprimer les doublons d'ancien format et garder uniquement le nouveau format HHh-HHh
--
-- ⚠️ PROBLÈME IDENTIFIÉ :
-- La base contient des DOUBLONS avec les deux formats :
--   - Ancien : "05:00-06:00", "06:00-07:00", etc.
--   - Nouveau : "05h-06h", "06h-07h", etc.
--
-- SOLUTION : Supprimer toutes les lignes avec ancien format (contenant ":")
--
-- Usage Local (développement) :
--   npx wrangler d1 execute aic-760-production --local --file=nettoyage_format_heures_v1.4.30.sql
--
-- Usage Production (après tests) :
--   npx wrangler d1 execute aic-760-production --file=nettoyage_format_heures_v1.4.30.sql

-- ===================================================================
-- VÉRIFICATION AVANT NETTOYAGE
-- ===================================================================

-- Afficher le nombre total de lignes AVANT nettoyage
SELECT 'AVANT NETTOYAGE' as etape, COUNT(*) as total_lignes FROM production_data;

-- Afficher le nombre de lignes avec ancien format (contenant ":")
SELECT 'ANCIEN FORMAT (a supprimer)' as type, COUNT(*) as nb_lignes 
FROM production_data 
WHERE hour LIKE '%:%';

-- Afficher le nombre de lignes avec nouveau format (contenant "h-")
SELECT 'NOUVEAU FORMAT (a garder)' as type, COUNT(*) as nb_lignes 
FROM production_data 
WHERE hour LIKE '%h-%';

-- ===================================================================
-- NETTOYAGE : SUPPRESSION ANCIEN FORMAT
-- ===================================================================

-- Supprimer TOUTES les lignes contenant l'ancien format ":"
DELETE FROM production_data WHERE hour LIKE '%:%';

-- ===================================================================
-- NETTOYAGE TABLE : downtime_justifications
-- ===================================================================

-- Supprimer les justifications avec ancien format
DELETE FROM downtime_justifications WHERE hour LIKE '%:%';

-- ===================================================================
-- VÉRIFICATION APRÈS NETTOYAGE
-- ===================================================================

-- Afficher le nombre total de lignes APRÈS nettoyage
SELECT 'APRES NETTOYAGE' as etape, COUNT(*) as total_lignes FROM production_data;

-- Afficher toutes les heures distinctes (devrait être seulement nouveau format)
SELECT DISTINCT hour FROM production_data ORDER BY hour;

-- Vérifier qu'il ne reste plus d'ancien format
SELECT 'VERIFICATION FINALE' as etape, 
       COUNT(*) as lignes_ancien_format,
       CASE 
         WHEN COUNT(*) = 0 THEN '✅ NETTOYAGE REUSSI'
         ELSE '❌ ENCORE DES LIGNES A NETTOYER'
       END as statut
FROM production_data 
WHERE hour LIKE '%:%';

-- ===================================================================
-- RÉSULTAT ATTENDU
-- ===================================================================
-- Après ce nettoyage, vous devriez avoir :
-- - 0 lignes avec ancien format (HH:00-HH:00)
-- - Toutes les heures au format HHh-HHh uniquement
-- - Plus de doublons dans la base
-- - Affichage correct dans le tableau : 05h-06h, 06h-07h, etc.
