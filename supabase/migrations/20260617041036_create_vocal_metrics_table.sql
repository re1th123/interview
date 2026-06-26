CREATE TABLE vocal_metrics (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id text NOT NULL REFERENCES interview_sessions(id),
  segment_id text NOT NULL,
  answer_number integer NOT NULL DEFAULT 0,
  
  -- Pitch features
  pitch_mean real,
  pitch_variance real,
  pitch_std real,
  
  -- Voice quality
  jitter real,
  shimmer real,
  
  -- Energy/volume
  rms_energy_mean real,
  rms_energy_std real,
  
  -- Speech rate (from ASR)
  speech_rate_wpm real,
  speech_rate_wpm_std real,
  
  -- Pause features
  pause_count integer,
  pause_duration_mean real,
  
  -- Response latency
  response_latency real,
  
  -- Derived indicator
  vocal_stress text DEFAULT 'unknown',
  baseline_established boolean DEFAULT false,
  audio_quality_flag text,
  
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(session_id, segment_id)
);

CREATE INDEX idx_vocal_metrics_session ON vocal_metrics(session_id);

ALTER TABLE vocal_metrics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_own_vocal" ON vocal_metrics FOR SELECT
  TO authenticated USING (auth.uid()::text = session_id);
CREATE POLICY "insert_own_vocal" ON vocal_metrics FOR INSERT
  TO authenticated WITH CHECK (auth.uid()::text = session_id);
CREATE POLICY "update_own_vocal" ON vocal_metrics FOR UPDATE
  TO authenticated USING (auth.uid()::text = session_id) WITH CHECK (auth.uid()::text = session_id);
CREATE POLICY "delete_own_vocal" ON vocal_metrics FOR DELETE
  TO authenticated USING (auth.uid()::text = session_id);
