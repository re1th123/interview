export type UserRole = 'interviewer' | 'hiring_manager' | 'candidate';

export interface UserProfile {
  id: string;
  role: UserRole;
  full_name: string | null;
  organization: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuthState {
  userId: string | null;
  email: string | null;
  profile: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  initError: string | null;
}

export interface SignUpParams {
  email: string;
  password: string;
  role: UserRole;
  fullName?: string;
  organization?: string;
}

export interface SignInParams {
  email: string;
  password: string;
}
