-- Migration: Add downtime_justifications table
-- Date: 2025-10-25
-- Purpose: Store multiple justifications per downtime event (hour + team)

CREATE TABLE IF NOT EXISTS downtime_justifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  production_date DATE NOT NULL,
  hour TEXT NOT NULL,
  team_number INTEGER NOT NULL,
  
  -- Justification details
  category TEXT NOT NULL,
  reason TEXT NOT NULL,
  duration_minutes REAL NOT NULL DEFAULT 0,
  
  -- Additional metadata
  priority TEXT DEFAULT 'medium',
  status TEXT DEFAULT 'pending',
  
  -- Timestamps
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  -- Foreign key to production_data (optional, can help with integrity)
  production_id INTEGER,
  
  FOREIGN KEY (production_id) REFERENCES production_data(id) ON DELETE CASCADE
);

-- Index for fast lookups by date + hour + team
CREATE INDEX IF NOT EXISTS idx_justifications_date_hour_team 
ON downtime_justifications(production_date, hour, team_number);

-- Index for fast lookups by production_id
CREATE INDEX IF NOT EXISTS idx_justifications_production_id 
ON downtime_justifications(production_id);
