CREATE TABLE IF NOT EXISTS scoring_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id TEXT NOT NULL REFERENCES interview_sessions(id) ON DELETE CASCADE,
  computed_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Score values
  overall_fit_score INTEGER,
  composite_scores JSONB DEFAULT '{}',
  
  -- Input breakdown (what went into the scores)
  linguistic_inputs JSONB DEFAULT '{}',
  vocal_inputs JSONB DEFAULT '{}',
  visual_inputs JSONB DEFAULT '{}',
  jd_fit_inputs JSONB DEFAULT '{}',
  
  -- Available vs degraded indicators
  inputs_available JSONB DEFAULT '[]',
  inputs_degraded JSONB DEFAULT '[]',
  inputs_excluded JSONB DEFAULT '[]',
  
  -- Scoring paths used
  jd_fit_scoring_mode TEXT DEFAULT 'embedding',
  used_chat_fallback BOOLEAN DEFAULT FALSE,
  
  -- Model/provider tracking
  groq_model TEXT,
  embedding_model TEXT,
  embedding_provider TEXT,
  weights_version TEXT,
  config_hash TEXT,
  
  -- Metadata
  answer_count INTEGER DEFAULT 0,
  session_duration_seconds INTEGER,
  
  -- Index for querying
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scoring_audit_session ON scoring_audit_log(session_id);
CREATE INDEX IF NOT EXISTS idx_scoring_audit_computed ON scoring_audit_log(computed_at DESC);
CREATE INDEX IF NOT EXISTS idx_scoring_audit_model ON scoring_audit_log(groq_model, embedding_model);

ALTER TABLE scoring_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_scoring_audit" ON scoring_audit_log FOR SELECT
  TO authenticated USING (true);

CREATE POLICY "insert_scoring_audit" ON scoring_audit_log FOR INSERT
  TO authenticated WITH CHECK (true);