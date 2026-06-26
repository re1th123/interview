-- Table for storing JD requirement embeddings
CREATE TABLE jd_requirements_embeddings (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id text NOT NULL REFERENCES interview_sessions(id),
  requirement_type text NOT NULL, -- 'skill' or 'responsibility'
  requirement_text text NOT NULL,
  embedding real[] NOT NULL,
  model text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_jd_req_session ON jd_requirements_embeddings(session_id);

ALTER TABLE jd_requirements_embeddings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_own_jd_req" ON jd_requirements_embeddings FOR SELECT
  TO authenticated USING (auth.uid()::text = session_id);
CREATE POLICY "insert_own_jd_req" ON jd_requirements_embeddings FOR INSERT
  TO authenticated WITH CHECK (auth.uid()::text = session_id);
CREATE POLICY "delete_own_jd_req" ON jd_requirements_embeddings FOR DELETE
  TO authenticated USING (auth.uid()::text = session_id);

-- Table for tracking coverage scores per requirement (max similarity seen)
CREATE TABLE jd_coverage_scores (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id text NOT NULL REFERENCES interview_sessions(id),
  requirement_type text NOT NULL,
  requirement_text text NOT NULL,
  max_similarity real NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'not_covered', -- 'covered', 'partial', 'not_covered'
  word_count integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(session_id, requirement_text)
);

CREATE INDEX idx_jd_cov_session ON jd_coverage_scores(session_id);

ALTER TABLE jd_coverage_scores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_own_jd_cov" ON jd_coverage_scores FOR SELECT
  TO authenticated USING (auth.uid()::text = session_id);
CREATE POLICY "insert_own_jd_cov" ON jd_coverage_scores FOR INSERT
  TO authenticated WITH CHECK (auth.uid()::text = session_id);
CREATE POLICY "update_own_jd_cov" ON jd_coverage_scores FOR UPDATE
  TO authenticated USING (auth.uid()::text = session_id) WITH CHECK (auth.uid()::text = session_id);
CREATE POLICY "delete_own_jd_cov" ON jd_coverage_scores FOR DELETE
  TO authenticated USING (auth.uid()::text = session_id);
