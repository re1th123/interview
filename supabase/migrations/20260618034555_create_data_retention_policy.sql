CREATE TABLE IF NOT EXISTS data_retention_policy (
  id INTEGER PRIMARY KEY DEFAULT 1,
  
  -- Retention days per data category
  raw_video_days INTEGER DEFAULT 7,
  raw_audio_days INTEGER DEFAULT 30,
  transcripts_days INTEGER DEFAULT 365,
  computed_metrics_days INTEGER DEFAULT 365,
  audit_logs_days INTEGER DEFAULT 2555, -- 7 years for compliance
  alerts_days INTEGER DEFAULT 365,
  
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  updated_by TEXT
);

INSERT INTO data_retention_policy (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

ALTER TABLE data_retention_policy ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_retention_policy" ON data_retention_policy FOR SELECT
  TO authenticated USING (true);

CREATE POLICY "update_retention_policy" ON data_retention_policy FOR UPDATE
  TO authenticated USING (true);