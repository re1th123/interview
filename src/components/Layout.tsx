import { useState, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import ErrorBoundary from './ErrorBoundary';
import DemoModeBanner from './DemoModeBanner';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import SessionExpiredModal from './SessionExpiredModal';
import useAuth from '../hooks/useAuth';
import { useSessionStore } from '../stores/sessionStore';
import { AlertTriangle, LogOut } from 'lucide-react';

export default function Layout() {
  const { isAuthenticated, initialized, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const interviewActive = useSessionStore((s) => s.interviewActive);

  const [toast, setToast] = useState<string | null>(null);
  const [showSignoutConfirm, setShowSignoutConfirm] = useState(false);

  // 1. Setup global fetch interceptor to catch 401 Unauthorized responses
  useEffect(() => {
    const originalFetch = window.fetch;
    window.fetch = async (...args) => {
      try {
        const response = await originalFetch(...args);
        if (response.status === 401) {
          // Dispatch session expired event
          window.dispatchEvent(new CustomEvent('session-expired'));
        }
        return response;
      } catch (error) {
        return Promise.reject(error);
      }
    };

    return () => {
      window.fetch = originalFetch;
    };
  }, []);

  // 2. Setup access-revoked toast listener
  useEffect(() => {
    const handleToast = (e: Event) => {
      const msg = (e as CustomEvent).detail;
      setToast(msg);
      setTimeout(() => setToast(null), 4000);
    };
    window.addEventListener('auth-toast', handleToast);
    return () => window.removeEventListener('auth-toast', handleToast);
  }, []);

  // 3. Setup signout trigger listener
  useEffect(() => {
    const handleSignoutTrigger = () => {
      setShowSignoutConfirm(true);
    };
    window.addEventListener('trigger-signout', handleSignoutTrigger);
    return () => window.removeEventListener('trigger-signout', handleSignoutTrigger);
  }, []);

  const handleConfirmSignOut = async () => {
    setShowSignoutConfirm(false);
    await signOut();
    // Using replace to prevent back-button navigation back to authenticated state
    navigate('/login', { replace: true });
  };

  const isLiveInterview = location.pathname.startsWith('/interview/');

  if (!initialized) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-cockpit-bg p-8">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-500 border-t-transparent" />
          <div className="text-xs font-semibold text-cockpit-dim uppercase tracking-wider animate-pulse">
            Loading Interview Assistant...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cockpit-bg text-cockpit-text flex flex-col relative overflow-hidden">
      <DemoModeBanner />

      {/* Global Toast Alert */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 rounded-lg bg-warning/95 border border-warning/20 px-4 py-3 text-xs text-white shadow-2xl animate-fade-in flex items-center gap-2" role="status">
          <AlertTriangle className="h-4 w-4" />
          <span>{toast}</span>
        </div>
      )}

      {/* Sign Out Confirmation Modal */}
      {showSignoutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs animate-fade-in">
          <div className="mx-4 w-full max-w-sm rounded-xl bg-cockpit-surface border border-cockpit-border p-6 shadow-2xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-error/10 text-error">
              <LogOut className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-semibold text-cockpit-text text-center">
              {isLiveInterview && interviewActive ? 'End Session & Sign Out?' : 'Sign Out?'}
            </h3>
            <p className="mt-2 text-sm text-cockpit-text-muted text-center leading-relaxed">
              {isLiveInterview && interviewActive
                ? 'You have an active interview session in progress. Signing out will end the session and clean up active connections.'
                : 'Are you sure you want to sign out of Interview Assistant?'}
            </p>
            <div className="mt-6 flex flex-col gap-2">
              <button
                onClick={handleConfirmSignOut}
                className="w-full rounded-lg bg-error py-2.5 text-sm font-semibold text-white hover:bg-error/90 transition-colors focus-visible:outline-2 focus-visible:outline-error cursor-pointer"
              >
                {isLiveInterview && interviewActive ? 'End Interview and Sign Out' : 'Sign Out'}
              </button>
              <button
                onClick={() => setShowSignoutConfirm(false)}
                className="w-full rounded-lg bg-cockpit-surface-raised border border-cockpit-border py-2.5 text-sm font-semibold text-cockpit-text-muted hover:bg-cockpit-surface-hover transition-colors focus-visible:outline-2 focus-visible:outline-primary-500 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <ErrorBoundary>
        {!isAuthenticated ? (
          <div className="flex-1 flex flex-col justify-center overflow-y-auto">
            <Outlet />
          </div>
        ) : (
          <div className="flex flex-1 overflow-hidden h-screen">
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
              <TopBar />
              <main className="flex-1 overflow-y-auto bg-cockpit-bg relative">
                <Outlet />
              </main>
            </div>
          </div>
        )}
      </ErrorBoundary>

      <SessionExpiredModal />
    </div>
  );
}
