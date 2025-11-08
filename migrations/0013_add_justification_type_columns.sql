-- Migration 0013: Add type classification columns for planned vs unplanned stops
-- Created: 2025-01-08
-- Purpose: Support v4.0.117 TRS/TRG differentiation based on stop type
-- Impact: Enables correct calculation of TRS (excludes unplanned) vs TRG (excludes all justified)

-- Add type column to distinguish planned/unplanned/legacy stops
ALTER TABLE downtime_justifications ADD COLUMN type TEXT DEFAULT 'legacy';

-- Add TRS impact flag (1 = impacts TRS, 0 = excluded from TRS)
ALTER TABLE downtime_justifications ADD COLUMN impactTRS INTEGER DEFAULT 1;

-- Add TRG impact flag (1 = impacts TRG, 0 = excluded from TRG)
ALTER TABLE downtime_justifications ADD COLUMN impactTRG INTEGER DEFAULT 1;

-- Create index for performance on type-based queries
CREATE INDEX IF NOT EXISTS idx_justifications_type ON downtime_justifications(type);

-- Update existing records to have consistent default values
UPDATE downtime_justifications 
SET 
  type = 'legacy',
  impactTRS = 1,
  impactTRG = 1
WHERE type IS NULL;
