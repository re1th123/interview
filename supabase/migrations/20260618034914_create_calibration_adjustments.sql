CREATE TABLE IF NOT EXISTS calibration_adjustments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  parameter TEXT NOT NULL,
  previous_value TEXT,
  new_value TEXT,
  rationale TEXT,
  adjusted_by TEXT DEFAULT 'engineering',
  scenario TEXT,
  observed_behavior TEXT
);

CREATE INDEX IF NOT EXISTS idx_calibration_timestamp ON calibration_adjustments(timestamp DESC);

ALTER TABLE calibration_adjustments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_calibration" ON calibration_adjustments FOR SELECT
  TO authenticated USING (true);

CREATE POLICY "insert_calibration" ON calibration_adjustments FOR INSERT
  TO authenticated WITH CHECK (true);