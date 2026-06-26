CREATE TABLE relevance_scores (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id text NOT NULL REFERENCES interview_sessions(id),
  segment_id text NOT NULL,
  scores jsonb NOT NULL DEFAULT '[]',
  scoring_mode text NOT NULL DEFAULT 'chat_fallback',
  word_count integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(session_id, segment_id)
);

ALTER TABLE relevance_scores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_own_relevance" ON relevance_scores FOR SELECT
  TO authenticated USING (auth.uid()::text = session_id);
CREATE POLICY "insert_own_relevance" ON relevance_scores FOR INSERT
  TO authenticated WITH CHECK (auth.uid()::text = session_id);
CREATE POLICY "update_own_relevance" ON relevance_scores FOR UPDATE
  TO authenticated USING (auth.uid()::text = session_id) WITH CHECK (auth.uid()::text = session_id);
CREATE POLICY "delete_own_relevance" ON relevance_scores FOR DELETE
  TO authenticated USING (auth.uid()::text = session_id);

-- Add scoring_mode column to answer_embeddings if it doesn't exist
ALTER TABLE answer_embeddings ADD COLUMN IF NOT EXISTS scoring_mode text DEFAULT 'embedding';
