-- Migration: Phase 11 JD-Fit Enhancements
ALTER TABLE jd_coverage_scores 
ADD COLUMN IF NOT EXISTS substantiating_segment_id TEXT;

ALTER TABLE linguistic_metrics 
ADD COLUMN IF NOT EXISTS domain_depth_score REAL;
