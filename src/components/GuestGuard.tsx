import { Navigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { getDashboardRoute } from '../utils/authRouting';
import SkeletonLoader from './SkeletonLoader';

export default function GuestGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, initialized, role, isLoading } = useAuth();

  if (!initialized || isLoading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-cockpit-bg p-8">
        <div className="w-full max-w-md space-y-4">
          <SkeletonLoader className="h-8 w-1/2 rounded-lg" />
          <SkeletonLoader className="h-64 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (isAuthenticated && role) {
    const dashboardRoute = getDashboardRoute(role);
    return <Navigate to={dashboardRoute} replace />;
  }

  return <>{children}</>;
}
