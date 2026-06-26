import { useAuthStore } from '../stores/authStore';

/** Read auth state and actions. No UI — Phase 19 adds login screens. */
export default function useAuth() {
  const userId = useAuthStore((s) => s.userId);
  const email = useAuthStore((s) => s.email);
  const profile = useAuthStore((s) => s.profile);
  const role = profile?.role ?? null;
  const isLoading = useAuthStore((s) => s.isLoading);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const initialized = useAuthStore((s) => s.initialized);
  const initError = useAuthStore((s) => s.initError);
  const signUp = useAuthStore((s) => s.signUp);
  const signIn = useAuthStore((s) => s.signIn);
  const signOut = useAuthStore((s) => s.signOut);
  const refreshProfile = useAuthStore((s) => s.refreshProfile);

  return {
    userId,
    email,
    profile,
    role,
    isLoading,
    isAuthenticated,
    initialized,
    initError,
    signUp,
    signIn,
    signOut,
    refreshProfile,
    isInterviewer: role === 'interviewer',
    isHiringManager: role === 'hiring_manager',
    isCandidate: role === 'candidate',
  };
}
