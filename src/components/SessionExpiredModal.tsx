import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { AlertTriangle } from 'lucide-react';

export default function SessionExpiredModal() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { signOut, isAuthenticated } = useAuth();

  useEffect(() => {
    const handleExpired = () => {
      if (isAuthenticated) {
        setOpen(true);
      }
    };
    window.addEventListener('session-expired', handleExpired);
    return () => window.removeEventListener('session-expired', handleExpired);
  }, [isAuthenticated]);

  const handleSignInAgain = async () => {
    setOpen(false);
    // Preserves page path & search query to return the user exactly where they were
    const currentDest = location.pathname + location.search;
    await signOut();
    navigate('/login', { state: { from: currentDest }, replace: true });
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs animate-fade-in">
      <div className="mx-4 w-full max-w-sm rounded-xl bg-cockpit-surface border border-warning/20 p-6 shadow-2xl">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-warning/10 text-warning">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h3 className="text-lg font-semibold text-warning text-center">Session Expired</h3>
        <p className="mt-2 text-sm text-cockpit-text-muted text-center leading-relaxed">
          Your active session has expired due to inactivity. Please sign in again to continue your work.
        </p>
        <div className="mt-6">
          <button
            onClick={handleSignInAgain}
            className="w-full rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-700 transition-colors focus-visible:outline-2 focus-visible:outline-primary-500 cursor-pointer"
          >
            Sign In Again
          </button>
        </div>
      </div>
    </div>
  );
}
