-- Migration: Ajout colonne supervisor_comment
-- Date: 2024-11-26
-- Version: v9.4.6
-- Description: Ajoute la colonne supervisor_comment pour permettre aux superviseurs d'ajouter des commentaires

-- Ajouter la colonne supervisor_comment à la table production_data
ALTER TABLE production_data ADD COLUMN supervisor_comment TEXT DEFAULT '';

-- Vérification: Lister toutes les colonnes de production_data
-- SELECT name FROM pragma_table_info('production_data');
