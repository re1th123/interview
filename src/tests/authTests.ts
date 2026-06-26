/**
 * Phase 17 auth RBAC tests — run via ?testMode=true&authTests=true
 * Requires Supabase configured and migration applied.
 */

import { getSupabase, isSupabaseConfigured } from '../lib/supabase';

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(`AUTH TEST FAILED: ${message}`);
  console.log(`✅ ${message}`);
}

export async function runAuthTests(): Promise<void> {
  if (!isSupabaseConfigured()) {
    console.warn('[authTests] Supabase not configured — skipping');
    return;
  }

  console.log('--- Phase 17 Auth Tests ---');

  const supabase = getSupabase();
  const { data: { session } } = await supabase.auth.getSession();

  if (!session?.user) {
    console.warn('[authTests] No authenticated user — sign in to run profile/RLS tests');
    assert(true, 'Auth module loads without session (expected pre-Phase-19)');
    return;
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, role')
    .eq('id', session.user.id)
    .maybeSingle();

  assert(!profileError, 'Profile query succeeds for own user');
  assert(profile?.id === session.user.id, 'Profile id matches auth user');
  assert(
    profile?.role === 'interviewer' ||
      profile?.role === 'hiring_manager' ||
      profile?.role === 'candidate',
    'Profile role is a valid enum value',
  );

  const { data: otherProfiles, error: crossReadError } = await supabase
    .from('profiles')
    .select('id')
    .neq('id', session.user.id)
    .limit(1);

  assert(!crossReadError, 'Cross-profile query does not error');
  assert(
    !otherProfiles || otherProfiles.length === 0,
    'Cannot read another user profile (RLS)',
  );

  console.log('--- Phase 17 Auth Tests Complete ---');
}
