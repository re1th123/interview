-- Migration: Phase 12 Work Quotient
ALTER TABLE linguistic_metrics 
ADD COLUMN IF NOT EXISTS ownership_score REAL,
ADD COLUMN IF NOT EXISTS follow_through_score REAL,
ADD COLUMN IF NOT EXISTS star_result_quantified BOOLEAN DEFAULT false;
