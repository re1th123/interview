import { create } from 'zustand';
import type { User } from '@supabase/supabase-js';
import { getSupabase, isSupabaseConfigured } from '../lib/supabase';
import type { AuthState, SignInParams, SignUpParams, UserProfile } from '../types/auth';
import { useSessionStore } from './sessionStore';
import { useMetricsStore } from './metricsStore';
import { useCodingStore } from './codingStore';
import { usePracticeStore } from './practiceStore';

interface AuthStore extends AuthState {
  initialized: boolean;
  initAuth: () => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
  signUp: (params: SignUpParams) => Promise<{ user: User | null; error: string | null }>;
  signIn: (params: SignInParams) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

async function fetchProfile(userId: string): Promise<UserProfile | null> {
  const { data, error } = await getSupabase()
    .from('profiles')
    .select('id, role, full_name, organization, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    console.error('[auth] profile fetch failed:', error.message);
    return null;
  }

  return data as UserProfile | null;
}

export const useAuthStore = create<AuthStore>((set, get) => ({
  userId: null,
  email: null,
  profile: null,
  isLoading: true,
  isAuthenticated: false,
  initialized: false,
  initError: null,

  initAuth: async () => {
    if (!isSupabaseConfigured()) {
      set({ isLoading: false, initialized: true, initError: null });
      return;
    }

    try {
      const supabase = getSupabase();

      const applySession = async (user: User | null) => {
        if (!user) {
          set({
            userId: null,
            email: null,
            profile: null,
            isAuthenticated: false,
            isLoading: false,
          });
          return;
        }

        const profile = await fetchProfile(user.id);
        set({
          userId: user.id,
          email: user.email ?? null,
          profile,
          isAuthenticated: true,
          isLoading: false,
        });
      };

      const { data: { session } } = await supabase.auth.getSession();
      await applySession(session?.user ?? null);
      set({ initialized: true, initError: null });

      supabase.auth.onAuthStateChange(async (_event, nextSession) => {
        set({ isLoading: true });
        try {
          await applySession(nextSession?.user ?? null);
          set({ initError: null });
        } catch (e: any) {
          console.error('[auth] auth state change handling failed:', e);
          set({ initError: e.message || 'Auth state change error' });
        }
      });
    } catch (e: any) {
      console.error('[auth] auth initialization failed:', e);
      set({
        initialized: true,
        initError: e.message || 'Authentication service unavailable',
        isLoading: false,
        isAuthenticated: false,
      });
    }
  },

  refreshProfile: async () => {
    const userId = get().userId;
    if (!userId) return null;

    const profile = await fetchProfile(userId);
    set({ profile });
    return profile;
  },

  signUp: async ({ email, password, role, fullName, organization }) => {
    set({ isLoading: true });
    const { data, error } = await getSupabase().auth.signUp({
      email,
      password,
      options: {
        data: {
          role,
          full_name: fullName ?? null,
          organization: organization ?? null,
        },
      },
    });

    if (error) {
      set({ isLoading: false });
      return { user: null, error: error.message };
    }

    if (data.user) {
      const profile = await fetchProfile(data.user.id);
      set({
        userId: data.user.id,
        email: data.user.email ?? null,
        profile,
        isAuthenticated: true,
        isLoading: false,
        initError: null,
      });
    }

    return { user: data.user, error: null };
  },

  signIn: async ({ email, password }) => {
    set({ isLoading: true });
    const { data, error } = await getSupabase().auth.signInWithPassword({ email, password });
    if (error) {
      set({ isLoading: false });
      return { error: error.message };
    }

    if (data.user) {
      const profile = await fetchProfile(data.user.id);
      set({
        userId: data.user.id,
        email: data.user.email ?? null,
        profile,
        isAuthenticated: true,
        isLoading: false,
        initError: null,
      });
    }

    return { error: null };
  },

  signOut: async () => {
    try {
      await getSupabase().auth.signOut();
    } catch (e) {
      console.error('[auth] Supabase signOut failed:', e);
    }

    // Reset all local stores
    try { useSessionStore.getState().reset(); } catch (e) { console.error(e); }
    try { useMetricsStore.getState().reset(); } catch (e) { console.error(e); }
    try { useCodingStore.getState().reset(); } catch (e) { console.error(e); }
    try { usePracticeStore.getState().resetActivePractice(); } catch (e) { console.error(e); }

    set({
      userId: null,
      email: null,
      profile: null,
      isAuthenticated: false,
      isLoading: false,
      initError: null,
    });
  },
}));
