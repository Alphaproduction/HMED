-- Migration: Ajouter table palettisation pour persistance D1
-- Version: v9.5.40
-- Date: 2025-12-01
-- Description: Stocke les données de palettisation par date/équipe
-- Ces données survivent au rechargement de page et sont partagées entre navigateurs

-- Table pour stocker les configurations et compteurs de palettisation
CREATE TABLE IF NOT EXISTS palettisation (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    production_date TEXT NOT NULL,           -- Date de production (YYYY-MM-DD)
    team_number INTEGER NOT NULL DEFAULT 1,  -- Numéro d'équipe
    
    -- Configuration palette
    numero_palette_base INTEGER DEFAULT 1,   -- Numéro de palette de départ
    produits_par_carton INTEGER DEFAULT 24,  -- Produits par carton
    cartons_par_palette INTEGER DEFAULT 48,  -- Cartons par palette
    
    -- Compteurs
    cartons_initial_palette INTEGER DEFAULT 0,  -- Cartons déjà sur palette (prise de poste)
    cartons_produits_jour INTEGER DEFAULT 0,    -- Cartons produits ce jour
    
    -- Métadonnées
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    
    -- Contrainte unique: une seule entrée par date et équipe
    UNIQUE(production_date, team_number)
);

-- Index pour recherche rapide par date
CREATE INDEX IF NOT EXISTS idx_palettisation_date ON palettisation(production_date);

-- Table pour l'historique des saisies (optionnel, pour traçabilité)
CREATE TABLE IF NOT EXISTS palettisation_historique (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    production_date TEXT NOT NULL,
    team_number INTEGER NOT NULL DEFAULT 1,
    heure TEXT NOT NULL,                     -- Heure de saisie (ex: "14h-15h")
    cartons_ajoutes INTEGER NOT NULL,        -- Nombre de cartons ajoutés
    cartons_total INTEGER NOT NULL,          -- Total après ajout
    numero_palette INTEGER NOT NULL,         -- Numéro de palette au moment de l'ajout
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Index pour recherche historique
CREATE INDEX IF NOT EXISTS idx_palettisation_hist_date ON palettisation_historique(production_date, team_number);
