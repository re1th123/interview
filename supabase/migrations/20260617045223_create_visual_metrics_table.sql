CREATE TABLE visual_metrics (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id text NOT NULL REFERENCES interview_sessions(id),
  segment_id text NOT NULL,
  
  -- Metrics
  eye_contact_percentage real,
  blink_rate real,
  blink_rate_context text,
  smile_frequency real,
  engagement_score real,
  
  -- Confidence tracking
  confidence_ratio real,
  usable boolean DEFAULT true,
  
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(session_id, segment_id)
);

CREATE INDEX idx_visual_metrics_session ON visual_metrics(session_id);

ALTER TABLE visual_metrics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_own_visual" ON visual_metrics FOR SELECT
  TO authenticated USING (auth.uid()::text = session_id);
CREATE POLICY "insert_own_visual" ON visual_metrics FOR INSERT
  TO authenticated WITH CHECK (auth.uid()::text = session_id);
CREATE POLICY "update_own_visual" ON visual_metrics FOR UPDATE
  TO authenticated USING (auth.uid()::text = session_id) WITH CHECK (auth.uid()::text = session_id);
CREATE POLICY "delete_own_visual" ON visual_metrics FOR DELETE
  TO authenticated USING (auth.uid()::text = session_id);
