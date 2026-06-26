import { getSupabase } from './supabase';
import type { UserRole } from '../types/auth';

/** Grant a hiring manager read access to an employer interview session. */
export async function grantSessionAccess(
  sessionId: string,
  hiringManagerUserId: string,
): Promise<{ error: string | null }> {
  const { error } = await getSupabase().rpc('grant_session_access', {
    p_session_id: sessionId,
    p_user_id: hiringManagerUserId,
  });

  return { error: error?.message ?? null };
}

/** Attach the current authenticated user as session owner on create. */
export function withInterviewerOwnership<T extends Record<string, unknown>>(
  payload: T,
  userId: string | null,
): T & { interviewer_id?: string } {
  if (!userId) return payload;
  return { ...payload, interviewer_id: userId };
}

export function isRole(value: string | null | undefined): value is UserRole {
  return value === 'interviewer' || value === 'hiring_manager' || value === 'candidate';
}
