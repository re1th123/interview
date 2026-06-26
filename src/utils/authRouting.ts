import type { UserRole } from '../types/auth';

/**
 * Returns the landing dashboard route for the given user role.
 */
export function getDashboardRoute(role: UserRole): string {
  switch (role) {
    case 'interviewer':
      return '/dashboard/interviewer';
    case 'hiring_manager':
      return '/dashboard/hiring-manager';
    case 'candidate':
      return '/dashboard/candidate';
    default:
      return '/login';
  }
}
