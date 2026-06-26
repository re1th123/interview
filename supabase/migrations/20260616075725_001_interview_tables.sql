CREATE TABLE interview_sessions (
  id TEXT PRIMARY KEY,
  room_name TEXT NOT NULL,
  room_url TEXT,
  candidate_name TEXT NOT NULL,
  candidate_email TEXT,
  role TEXT,
  jd_json JSONB,
  consent_settings JSONB NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','cancelled')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  connection_events JSONB DEFAULT '[]'
);

CREATE TABLE transcript_segments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES interview_sessions(id),
  segment_id TEXT NOT NULL,
  speaker TEXT NOT NULL CHECK (speaker IN ('interviewer','candidate')),
  text TEXT NOT NULL,
  is_final BOOLEAN NOT NULL DEFAULT false,
  confidence REAL,
  word_count INTEGER DEFAULT 0,
  duration_ms INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(session_id, segment_id)
);

CREATE TABLE linguistic_metrics (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES interview_sessions(id),
  segment_id TEXT NOT NULL,
  speaker TEXT NOT NULL CHECK (speaker IN ('interviewer','candidate')),
  speech_rate_wpm REAL,
  filler_word_count INTEGER DEFAULT 0,
  filler_word_rate REAL,
  sentiment_score REAL,
  sentiment_label TEXT,
  lexical_diversity REAL,
  logical_coherence REAL,
  specificity_index REAL,
  hedging_count INTEGER DEFAULT 0,
  assertive_count INTEGER DEFAULT 0,
  hedging_assertive_ratio REAL,
  is_answer BOOLEAN DEFAULT true,
  is_scorable BOOLEAN DEFAULT true,
  is_stale BOOLEAN DEFAULT false,
  computed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE interview_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE transcript_segments ENABLE ROW LEVEL SECURITY;
ALTER TABLE linguistic_metrics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_sessions" ON interview_sessions FOR SELECT TO authenticated USING (true);
CREATE POLICY "insert_sessions" ON interview_sessions FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "update_sessions" ON interview_sessions FOR UPDATE TO authenticated USING (true);

CREATE POLICY "select_transcript" ON transcript_segments FOR SELECT TO authenticated USING (true);
CREATE POLICY "insert_transcript" ON transcript_segments FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "select_metrics" ON linguistic_metrics FOR SELECT TO authenticated USING (true);
CREATE POLICY "insert_metrics" ON linguistic_metrics FOR INSERT TO authenticated WITH CHECK (true);
