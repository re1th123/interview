# Phase 17: Authentication & RBAC

This document describes the auth backend added in Phase 17. **No login UI ships until Phase 19** — the existing application continues to work via transitional anon policies and edge functions using the service role.

## Supabase Setup

1. Create a project on the [Supabase free tier](https://supabase.com/dashboard).
2. Copy **Project URL** and **anon public key** into `.env`:

   ```env
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```

3. Set **Edge Function secrets** in the Supabase dashboard (already required from prior phases):

   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `GROQ_API_KEY`, `DEEPGRAM_API_KEY`, etc.

4. For the Python audio service (server-side only):

   ```env
   SUPABASE_URL=https://xxxx.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=eyJ...
   ```

### Key safety rules

| Key | Where | Notes |
|-----|-------|-------|
| `VITE_SUPABASE_ANON_KEY` | Frontend only | Safe to embed; RLS enforces access |
| `SUPABASE_SERVICE_ROLE_KEY` | Edge functions, audio-service | **Never** in frontend; bypasses RLS |

## Schema

### `profiles`

Extends `auth.users` with role and display fields. Role is enforced by a `CHECK` constraint — invalid roles are rejected at the database level.

| Column | Description |
|--------|-------------|
| `role` | `interviewer`, `hiring_manager`, or `candidate` |
| `full_name` | Optional display name |
| `organization` | Nullable — candidates may not belong to an org |

**Triggers**

- `on_auth_user_created` — auto-inserts a profile when a user signs up (role from `raw_user_meta_data.role`, default `candidate`).
- `profiles_set_updated_at` — maintains `updated_at`.

### Employer sessions → `interview_sessions`

Prior phases used `interview_sessions` (TEXT primary key). Phase 17 adds:

- `interviewer_id uuid` — owner for RLS
- Legacy rows with `interviewer_id IS NULL` remain readable by any authenticated **interviewer** until backfilled

### `session_access`

Grants hiring managers read access to specific employer sessions:

```sql
(session_id, user_id) PRIMARY KEY
```

Hiring managers can read a session when a row exists for `(session_id, auth.uid())`.

Use RPC `grant_session_access(session_id, user_id)` from an interviewer account.

### `practice_sessions`

**Separate table** from `interview_sessions` — practice data is never joinable to employer interview identity at the schema level.

| Access | Rule |
|--------|------|
| Candidate | CRUD on rows where `candidate_id = auth.uid()` |
| Interviewer / hiring manager | No access (no policies) |

## Row-Level Security

RLS is enabled on all candidate/session tables. Application checks alone are insufficient — policies run in PostgreSQL.

### Profiles

- SELECT / UPDATE own row only (`auth.uid() = id`)
- No cross-user profile reads

### Employer interview pipeline

Helper functions (security definer):

- `current_user_role()` — role from `profiles`
- `can_access_interview_session(session_id)` — owner, legacy interviewer, or `session_access`
- `can_write_interview_session(session_id)` — interviewer owner only

Child tables (`transcript_segments`, `linguistic_metrics`, `vocal_metrics`, etc.) inherit access via `session_id`.

### Service role bypass

Supabase edge functions and the audio-service admin client use `SUPABASE_SERVICE_ROLE_KEY`. **Service role bypasses RLS by default** — this is platform behavior, not a custom exemption. Use only for trusted server-side writes (transcript relay, metrics compute, etc.).

## Frontend Auth Module (no UI yet)

| File | Purpose |
|------|---------|
| `src/lib/supabase.ts` | Singleton client, `getAuthHeaders()` |
| `src/stores/authStore.ts` | Session + profile state |
| `src/hooks/useAuth.ts` | React hook |
| `src/lib/auth.ts` | `grantSessionAccess`, ownership helpers |

`main.tsx` calls `initAuth()` on startup to subscribe to auth state — no login gate.

## Phase 17 → Phase 19 Transition

Migration `20260624100000_phase17_auth_rbac.sql` includes **`transition_*` policies** on the `anon` role so existing REST polling (anon JWT) keeps working until Phase 19 login screens ship.

**Remove all `transition_*` policies in Phase 19** when every client request uses an authenticated user JWT.

## Applying the Migration

```bash
# With Supabase CLI linked to your project:
supabase db push

# Or paste supabase/migrations/20260624100000_phase17_auth_rbac.sql
# into the Supabase SQL editor.
```

## Manual Verification

1. Sign up three test users with roles in metadata (Supabase dashboard or `authStore.signUp`).
2. As **interviewer**, create a session with `interviewer_id` set to your user id.
3. As **hiring manager**, confirm SELECT on that session fails until `grant_session_access` is called.
4. As **candidate**, insert into `practice_sessions` — confirm other roles cannot read it.
5. Confirm edge functions still write metrics (service role bypasses RLS).

## Auth Test Harness

Append `?testMode=true&authTests=true` to any route after configuring Supabase. Assertions run in the browser console (see `src/tests/authTests.ts`).
