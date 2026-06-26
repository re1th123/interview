CREATE TABLE answer_embeddings (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id text NOT NULL REFERENCES interview_sessions(id),
  segment_id text NOT NULL,
  embedding real[] NOT NULL,
  model text NOT NULL,
  word_count integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(session_id, segment_id)
);

ALTER TABLE answer_embeddings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_own_embeddings" ON answer_embeddings FOR SELECT
  TO authenticated USING (auth.uid()::text = session_id);
CREATE POLICY "insert_own_embeddings" ON answer_embeddings FOR INSERT
  TO authenticated WITH CHECK (auth.uid()::text = session_id);
CREATE POLICY "update_own_embeddings" ON answer_embeddings FOR UPDATE
  TO authenticated USING (auth.uid()::text = session_id) WITH CHECK (auth.uid()::text = session_id);
CREATE POLICY "delete_own_embeddings" ON answer_embeddings FOR DELETE
  TO authenticated USING (auth.uid()::text = session_id);
