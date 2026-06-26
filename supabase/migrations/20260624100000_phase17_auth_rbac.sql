-- Phase 17: Authentication & Role-Based Access Control
-- Extends auth.users with profiles, session sharing, practice isolation, and RLS.

-- ---------------------------------------------------------------------------
-- PART 1 — PROFILES TABLE & TRIGGERS
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  role text NOT NULL CHECK (role IN ('interviewer', 'hiring_manager', 'candidate')),
  full_name text,
  organization text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  requested_role text;
BEGIN
  requested_role := COALESCE(NEW.raw_user_meta_data->>'role', 'candidate');
  IF requested_role NOT IN ('interviewer', 'hiring_manager', 'candidate') THEN
    requested_role := 'candidate';
  END IF;

  INSERT INTO public.profiles (id, role, full_name, organization)
  VALUES (
    NEW.id,
    requested_role,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'organization'
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

DROP TRIGGER IF EXISTS profiles_set_updated_at ON public.profiles;
CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- SESSION OWNERSHIP & SHARING (employer-administered sessions)
-- Maps spec "sessions" → existing interview_sessions table (TEXT id).
-- ---------------------------------------------------------------------------

ALTER TABLE public.interview_sessions
  ADD COLUMN IF NOT EXISTS interviewer_id uuid REFERENCES auth.users(id);

CREATE INDEX IF NOT EXISTS idx_interview_sessions_interviewer
  ON public.interview_sessions(interviewer_id);

CREATE TABLE IF NOT EXISTS public.session_access (
  session_id text NOT NULL REFERENCES public.interview_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  granted_by uuid REFERENCES auth.users(id),
  granted_at timestamptz DEFAULT now(),
  PRIMARY KEY (session_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_session_access_user ON public.session_access(user_id);

-- ---------------------------------------------------------------------------
-- PRACTICE SESSION ISOLATION (separate table — never joins interview_sessions)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.practice_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role_applied_for text,
  jd_json jsonb,
  consent_settings jsonb NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'completed'
    CHECK (status IN ('active', 'completed', 'cancelled')),
  overall_fit_score real,
  questions_count integer NOT NULL DEFAULT 0,
  completed_count integer NOT NULL DEFAULT 0,
  skipped_count integer NOT NULL DEFAULT 0,
  session_data jsonb NOT NULL DEFAULT '{}',
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_practice_sessions_candidate
  ON public.practice_sessions(candidate_id);

DROP TRIGGER IF EXISTS practice_sessions_set_updated_at ON public.practice_sessions;
CREATE TRIGGER practice_sessions_set_updated_at
  BEFORE UPDATE ON public.practice_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- RLS HELPER FUNCTIONS
-- Service role bypasses RLS by default (Supabase platform behavior).
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.can_access_interview_session(p_session_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.interview_sessions s
    WHERE s.id = p_session_id
      AND (
        s.interviewer_id = auth.uid()
        OR (
          s.interviewer_id IS NULL
          AND public.current_user_role() = 'interviewer'
        )
        OR EXISTS (
          SELECT 1
          FROM public.session_access sa
          WHERE sa.session_id = p_session_id
            AND sa.user_id = auth.uid()
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.can_write_interview_session(p_session_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.interview_sessions s
    WHERE s.id = p_session_id
      AND public.current_user_role() = 'interviewer'
      AND (
        s.interviewer_id = auth.uid()
        OR s.interviewer_id IS NULL
      )
  );
$$;

-- Interviewer grants a hiring manager read access to a session they own.
CREATE OR REPLACE FUNCTION public.grant_session_access(p_session_id text, p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.current_user_role() <> 'interviewer' THEN
    RAISE EXCEPTION 'Only interviewers can grant session access';
  END IF;

  IF NOT public.can_write_interview_session(p_session_id) THEN
    RAISE EXCEPTION 'Not authorized to share this session';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = p_user_id AND role = 'hiring_manager'
  ) THEN
    RAISE EXCEPTION 'Target user must be a hiring manager';
  END IF;

  INSERT INTO public.session_access (session_id, user_id, granted_by)
  VALUES (p_session_id, p_user_id, auth.uid())
  ON CONFLICT (session_id, user_id) DO NOTHING;
END;
$$;

-- ---------------------------------------------------------------------------
-- DROP LEGACY PERMISSIVE / PLACEHOLDER POLICIES
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS "select_sessions" ON public.interview_sessions;
DROP POLICY IF EXISTS "insert_sessions" ON public.interview_sessions;
DROP POLICY IF EXISTS "update_sessions" ON public.interview_sessions;

DROP POLICY IF EXISTS "select_transcript" ON public.transcript_segments;
DROP POLICY IF EXISTS "insert_transcript" ON public.transcript_segments;

DROP POLICY IF EXISTS "select_metrics" ON public.linguistic_metrics;
DROP POLICY IF EXISTS "insert_metrics" ON public.linguistic_metrics;

DROP POLICY IF EXISTS "select_own_vocal" ON public.vocal_metrics;
DROP POLICY IF EXISTS "insert_own_vocal" ON public.vocal_metrics;
DROP POLICY IF EXISTS "update_own_vocal" ON public.vocal_metrics;
DROP POLICY IF EXISTS "delete_own_vocal" ON public.vocal_metrics;

DROP POLICY IF EXISTS "select_own_visual" ON public.visual_metrics;
DROP POLICY IF EXISTS "insert_own_visual" ON public.visual_metrics;
DROP POLICY IF EXISTS "update_own_visual" ON public.visual_metrics;
DROP POLICY IF EXISTS "delete_own_visual" ON public.visual_metrics;

DROP POLICY IF EXISTS "select_own_embeddings" ON public.answer_embeddings;
DROP POLICY IF EXISTS "insert_own_embeddings" ON public.answer_embeddings;
DROP POLICY IF EXISTS "update_own_embeddings" ON public.answer_embeddings;
DROP POLICY IF EXISTS "delete_own_embeddings" ON public.answer_embeddings;

DROP POLICY IF EXISTS "select_own_relevance" ON public.relevance_scores;
DROP POLICY IF EXISTS "insert_own_relevance" ON public.relevance_scores;
DROP POLICY IF EXISTS "update_own_relevance" ON public.relevance_scores;
DROP POLICY IF EXISTS "delete_own_relevance" ON public.relevance_scores;

DROP POLICY IF EXISTS "select_own_jd_req" ON public.jd_requirements_embeddings;
DROP POLICY IF EXISTS "insert_own_jd_req" ON public.jd_requirements_embeddings;
DROP POLICY IF EXISTS "delete_own_jd_req" ON public.jd_requirements_embeddings;

DROP POLICY IF EXISTS "select_own_jd_cov" ON public.jd_coverage_scores;
DROP POLICY IF EXISTS "insert_own_jd_cov" ON public.jd_coverage_scores;
DROP POLICY IF EXISTS "update_own_jd_cov" ON public.jd_coverage_scores;
DROP POLICY IF EXISTS "delete_own_jd_cov" ON public.jd_coverage_scores;

DROP POLICY IF EXISTS "select_scoring_audit" ON public.scoring_audit_log;
DROP POLICY IF EXISTS "insert_scoring_audit" ON public.scoring_audit_log;

DROP POLICY IF EXISTS "select_retention_policy" ON public.data_retention_policy;
DROP POLICY IF EXISTS "update_retention_policy" ON public.data_retention_policy;

DROP POLICY IF EXISTS "select_calibration" ON public.calibration_adjustments;
DROP POLICY IF EXISTS "insert_calibration" ON public.calibration_adjustments;

-- ---------------------------------------------------------------------------
-- PART 2 — ROW-LEVEL SECURITY (authenticated role)
-- ---------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- interview_sessions (employer sessions)
CREATE POLICY "interview_sessions_select"
  ON public.interview_sessions FOR SELECT TO authenticated
  USING (public.can_access_interview_session(id));

CREATE POLICY "interview_sessions_insert"
  ON public.interview_sessions FOR INSERT TO authenticated
  WITH CHECK (
    public.current_user_role() = 'interviewer'
    AND (interviewer_id IS NULL OR interviewer_id = auth.uid())
  );

CREATE POLICY "interview_sessions_update"
  ON public.interview_sessions FOR UPDATE TO authenticated
  USING (public.can_write_interview_session(id))
  WITH CHECK (public.can_write_interview_session(id));

-- session_access
ALTER TABLE public.session_access ENABLE ROW LEVEL SECURITY;

CREATE POLICY "session_access_select"
  ON public.session_access FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.can_write_interview_session(session_id)
  );

CREATE POLICY "session_access_insert"
  ON public.session_access FOR INSERT TO authenticated
  WITH CHECK (public.can_write_interview_session(session_id));

CREATE POLICY "session_access_delete"
  ON public.session_access FOR DELETE TO authenticated
  USING (public.can_write_interview_session(session_id));

-- practice_sessions (candidate-only, isolated from interview_sessions)
ALTER TABLE public.practice_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "practice_sessions_select_own"
  ON public.practice_sessions FOR SELECT TO authenticated
  USING (
    candidate_id = auth.uid()
    AND public.current_user_role() = 'candidate'
  );

CREATE POLICY "practice_sessions_insert_own"
  ON public.practice_sessions FOR INSERT TO authenticated
  WITH CHECK (
    candidate_id = auth.uid()
    AND public.current_user_role() = 'candidate'
  );

CREATE POLICY "practice_sessions_update_own"
  ON public.practice_sessions FOR UPDATE TO authenticated
  USING (
    candidate_id = auth.uid()
    AND public.current_user_role() = 'candidate'
  )
  WITH CHECK (
    candidate_id = auth.uid()
    AND public.current_user_role() = 'candidate'
  );

CREATE POLICY "practice_sessions_delete_own"
  ON public.practice_sessions FOR DELETE TO authenticated
  USING (
    candidate_id = auth.uid()
    AND public.current_user_role() = 'candidate'
  );

-- Session-scoped child tables (employer interview pipeline)
CREATE POLICY "transcript_segments_select"
  ON public.transcript_segments FOR SELECT TO authenticated
  USING (public.can_access_interview_session(session_id));

CREATE POLICY "transcript_segments_insert"
  ON public.transcript_segments FOR INSERT TO authenticated
  WITH CHECK (public.can_write_interview_session(session_id));

CREATE POLICY "linguistic_metrics_select"
  ON public.linguistic_metrics FOR SELECT TO authenticated
  USING (public.can_access_interview_session(session_id));

CREATE POLICY "linguistic_metrics_insert"
  ON public.linguistic_metrics FOR INSERT TO authenticated
  WITH CHECK (public.can_write_interview_session(session_id));

CREATE POLICY "vocal_metrics_select"
  ON public.vocal_metrics FOR SELECT TO authenticated
  USING (public.can_access_interview_session(session_id));

CREATE POLICY "vocal_metrics_insert"
  ON public.vocal_metrics FOR INSERT TO authenticated
  WITH CHECK (public.can_write_interview_session(session_id));

CREATE POLICY "vocal_metrics_update"
  ON public.vocal_metrics FOR UPDATE TO authenticated
  USING (public.can_write_interview_session(session_id))
  WITH CHECK (public.can_write_interview_session(session_id));

CREATE POLICY "visual_metrics_select"
  ON public.visual_metrics FOR SELECT TO authenticated
  USING (public.can_access_interview_session(session_id));

CREATE POLICY "visual_metrics_insert"
  ON public.visual_metrics FOR INSERT TO authenticated
  WITH CHECK (public.can_write_interview_session(session_id));

CREATE POLICY "answer_embeddings_select"
  ON public.answer_embeddings FOR SELECT TO authenticated
  USING (public.can_access_interview_session(session_id));

CREATE POLICY "answer_embeddings_insert"
  ON public.answer_embeddings FOR INSERT TO authenticated
  WITH CHECK (public.can_write_interview_session(session_id));

CREATE POLICY "relevance_scores_select"
  ON public.relevance_scores FOR SELECT TO authenticated
  USING (public.can_access_interview_session(session_id));

CREATE POLICY "relevance_scores_insert"
  ON public.relevance_scores FOR INSERT TO authenticated
  WITH CHECK (public.can_write_interview_session(session_id));

CREATE POLICY "relevance_scores_update"
  ON public.relevance_scores FOR UPDATE TO authenticated
  USING (public.can_write_interview_session(session_id))
  WITH CHECK (public.can_write_interview_session(session_id));

CREATE POLICY "jd_requirements_embeddings_select"
  ON public.jd_requirements_embeddings FOR SELECT TO authenticated
  USING (public.can_access_interview_session(session_id));

CREATE POLICY "jd_requirements_embeddings_insert"
  ON public.jd_requirements_embeddings FOR INSERT TO authenticated
  WITH CHECK (public.can_write_interview_session(session_id));

CREATE POLICY "jd_coverage_scores_select"
  ON public.jd_coverage_scores FOR SELECT TO authenticated
  USING (public.can_access_interview_session(session_id));

CREATE POLICY "jd_coverage_scores_insert"
  ON public.jd_coverage_scores FOR INSERT TO authenticated
  WITH CHECK (public.can_write_interview_session(session_id));

CREATE POLICY "jd_coverage_scores_update"
  ON public.jd_coverage_scores FOR UPDATE TO authenticated
  USING (public.can_write_interview_session(session_id))
  WITH CHECK (public.can_write_interview_session(session_id));

CREATE POLICY "scoring_audit_log_select"
  ON public.scoring_audit_log FOR SELECT TO authenticated
  USING (public.can_access_interview_session(session_id));

CREATE POLICY "scoring_audit_log_insert"
  ON public.scoring_audit_log FOR INSERT TO authenticated
  WITH CHECK (public.can_write_interview_session(session_id));

-- Engineering / org config tables — interviewer role only
CREATE POLICY "data_retention_policy_select"
  ON public.data_retention_policy FOR SELECT TO authenticated
  USING (public.current_user_role() = 'interviewer');

CREATE POLICY "data_retention_policy_update"
  ON public.data_retention_policy FOR UPDATE TO authenticated
  USING (public.current_user_role() = 'interviewer')
  WITH CHECK (public.current_user_role() = 'interviewer');

CREATE POLICY "calibration_adjustments_select"
  ON public.calibration_adjustments FOR SELECT TO authenticated
  USING (public.current_user_role() = 'interviewer');

CREATE POLICY "calibration_adjustments_insert"
  ON public.calibration_adjustments FOR INSERT TO authenticated
  WITH CHECK (public.current_user_role() = 'interviewer');

-- ---------------------------------------------------------------------------
-- PHASE 17 TRANSITION POLICIES (remove in Phase 19 when login is required)
-- Preserves pre-auth anon-key REST reads/writes until login UI ships.
-- Edge functions continue using service role (bypasses RLS).
-- ---------------------------------------------------------------------------

CREATE POLICY "transition_interview_sessions_select"
  ON public.interview_sessions FOR SELECT TO anon USING (true);

CREATE POLICY "transition_transcript_segments_select"
  ON public.transcript_segments FOR SELECT TO anon USING (true);

CREATE POLICY "transition_linguistic_metrics_select"
  ON public.linguistic_metrics FOR SELECT TO anon USING (true);

CREATE POLICY "transition_vocal_metrics_select"
  ON public.vocal_metrics FOR SELECT TO anon USING (true);

CREATE POLICY "transition_visual_metrics_select"
  ON public.visual_metrics FOR SELECT TO anon USING (true);

CREATE POLICY "transition_answer_embeddings_select"
  ON public.answer_embeddings FOR SELECT TO anon USING (true);

CREATE POLICY "transition_relevance_scores_select"
  ON public.relevance_scores FOR SELECT TO anon USING (true);

CREATE POLICY "transition_jd_requirements_embeddings_select"
  ON public.jd_requirements_embeddings FOR SELECT TO anon USING (true);

CREATE POLICY "transition_jd_coverage_scores_select"
  ON public.jd_coverage_scores FOR SELECT TO anon USING (true);

CREATE POLICY "transition_scoring_audit_log_select"
  ON public.scoring_audit_log FOR SELECT TO anon USING (true);

CREATE POLICY "transition_scoring_audit_log_insert"
  ON public.scoring_audit_log FOR INSERT TO anon WITH CHECK (true);

CREATE POLICY "transition_calibration_adjustments_select"
  ON public.calibration_adjustments FOR SELECT TO anon USING (true);

CREATE POLICY "transition_calibration_adjustments_insert"
  ON public.calibration_adjustments FOR INSERT TO anon WITH CHECK (true);
