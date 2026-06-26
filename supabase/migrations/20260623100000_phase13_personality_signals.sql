-- Phase 13: Add columns to support Language Personality Signals
-- Adding to linguistic_metrics:
--   - is_probing (BOOLEAN): Whether the question was skill-probing
--   - duration_ms (INTEGER): Duration of the segment
--   - word_count (INTEGER): Word count of the segment
--   - elaboration_depth_score (REAL): Length relative to question length
--   - collaborative_framing_score (REAL): Phrasing showing team collaboration
-- Adding to transcript_segments:
--   - is_probing (BOOLEAN): Question type at segment time

ALTER TABLE linguistic_metrics
ADD COLUMN IF NOT EXISTS is_probing BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS duration_ms INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS word_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS elaboration_depth_score REAL,
ADD COLUMN IF NOT EXISTS collaborative_framing_score REAL;

ALTER TABLE transcript_segments
ADD COLUMN IF NOT EXISTS is_probing BOOLEAN DEFAULT false;

COMMENT ON COLUMN linguistic_metrics.is_probing IS 'Whether the answer corresponds to a skill-probing question vs conversational.';
COMMENT ON COLUMN linguistic_metrics.elaboration_depth_score IS 'Local text calculation of answer length relative to expected question length (0-100).';
COMMENT ON COLUMN linguistic_metrics.collaborative_framing_score IS 'Local pattern score reflecting team references alongside personal ownership (0-100).';
