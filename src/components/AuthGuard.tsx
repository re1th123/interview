import { Navigate, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import SkeletonLoader from './SkeletonLoader';
import { getDashboardRoute } from '../utils/authRouting';
import type { UserRole } from '../types/auth';
import { AlertCircle } from 'lucide-react';

interface AuthGuardProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export default function AuthGuard({ children, allowedRoles }: AuthGuardProps) {
  const { isAuthenticated, isLoading, initialized, role, initError } = useAuth();
  const location = useLocation();

  if (initError) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-cockpit-bg p-4 text-center">
        <div className="w-full max-w-md rounded-xl bg-cockpit-surface border border-error/20 p-6 shadow-2xl">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-error/10 text-error">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold text-error mb-2">
            Authentication Service Unavailable
          </h2>
          <p className="text-sm text-cockpit-text-muted mb-6">
            Please try again shortly. {initError}
          </p>
          <button
            onClick={() => window.location.reload()}
            className="w-full rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-700 transition-colors focus-visible:outline-2 focus-visible:outline-primary-500 cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (!initialized || isLoading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-cockpit-bg p-8">
        <div className="w-full max-w-4xl space-y-6">
          <SkeletonLoader className="h-12 w-1/3 rounded-lg" />
          <SkeletonLoader className="h-48 w-full rounded-xl" />
          <div className="grid grid-cols-3 gap-4">
            <SkeletonLoader className="h-24 w-full rounded-xl" />
            <SkeletonLoader className="h-24 w-full rounded-xl" />
            <SkeletonLoader className="h-24 w-full rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !role) {
    // Save current pathname and search query for post-login redirect
    const fromPath = location.pathname + location.search;
    return <Navigate to="/login" state={{ from: fromPath }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    const dashboardRoute = getDashboardRoute(role);

    // Dispatches a toast event to let Layout know they were redirected
    setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent('auth-toast', { detail: "You don't have access to that page" })
      );
    }, 50);

    return <Navigate to={dashboardRoute} replace />;
  }

  return <>{children}</>;
}
