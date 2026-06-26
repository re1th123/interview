import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { useSessionStore } from '../stores/sessionStore';
import { useMetricsStore } from '../stores/metricsStore';
import {
  User,
  LogOut,
  Clock,
  Wifi,
  WifiOff,
  AlertTriangle,
  ChevronDown,
} from 'lucide-react';
import type { ConnectionStatus } from '../types';

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export default function TopBar() {
  const { email, profile, signOut } = useAuth();
  const location = useLocation();
  const interviewActive = useSessionStore((s) => s.interviewActive);
  const sessionTimer = useMetricsStore((s) => s.overview.sessionTimer);
  const connectionStatus = useMetricsStore((s) => s.connectionStatus);

  const [menuOpen, setMenuOpen] = useState(false);

  const isLiveInterview = location.pathname.startsWith('/interview/');

  // Increment session timer live if interview is active
  useEffect(() => {
    if (!isLiveInterview || !interviewActive) return;

    const interval = setInterval(() => {
      const current = useMetricsStore.getState().overview.sessionTimer;
      useMetricsStore.getState().setOverview({ sessionTimer: current + 1 });
    }, 1000);

    return () => clearInterval(interval);
  }, [isLiveInterview, interviewActive]);

  const handleSignOutClick = () => {
    setMenuOpen(false);
    window.dispatchEvent(new CustomEvent('trigger-signout'));
  };

  // Connection Indicator Configuration
  const connectionConfig: Record<ConnectionStatus, { icon: typeof Wifi; color: string; text: string }> = {
    connected: { icon: Wifi, color: 'text-success', text: 'Connected' },
    reconnecting: { icon: AlertTriangle, color: 'text-warning', text: 'Reconnecting' },
    poor: { icon: WifiOff, color: 'text-error', text: 'Poor Connection' },
  };
  const conn = connectionConfig[connectionStatus || 'connected'];
  const ConnIcon = conn.icon;

  const roleLabel = () => {
    switch (profile?.role) {
      case 'interviewer':
        return 'Interviewer';
      case 'hiring_manager':
        return 'Hiring Manager';
      case 'candidate':
        return 'Candidate (Practice)';
      default:
        return '';
    }
  };

  return (
    <header className="h-16 border-b border-cockpit-border-subtle bg-cockpit-surface px-6 flex items-center justify-between z-10 shrink-0">
      {/* Left side: Live session status or context info */}
      <div className="flex items-center gap-4">
        {isLiveInterview && interviewActive ? (
          <div className="flex items-center gap-3 bg-cockpit-bg border border-cockpit-border-subtle px-3 py-1.5 rounded-lg text-xs">
            <span className="flex items-center gap-1.5 text-cockpit-text font-semibold">
              <Clock className="h-4 w-4 text-primary-400 animate-pulse" />
              <span>Session Time: {formatTimer(sessionTimer)}</span>
            </span>
            <div className="h-3 w-px bg-cockpit-border-subtle" />
            <span className={`flex items-center gap-1 font-semibold ${conn.color}`} role="status">
              <ConnIcon className="h-4 w-4" />
              {conn.text}
            </span>
          </div>
        ) : (
          <div className="text-xs font-semibold text-cockpit-dim uppercase tracking-wider">
            {isLiveInterview ? 'Interview Session' : 'Workspace'}
          </div>
        )}
      </div>

      {/* Right side: User menu */}
      <div className="relative">
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="flex items-center gap-2 rounded-lg bg-cockpit-bg hover:bg-cockpit-surface-hover px-3 py-2 text-xs font-semibold text-cockpit-text border border-cockpit-border-subtle transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-primary-500"
          aria-expanded={menuOpen}
          aria-haspopup="menu"
        >
          <User className="h-4 w-4 text-primary-400" />
          <span className="max-w-[120px] truncate hidden sm:inline">
            {profile?.full_name || email || 'User'}
          </span>
          <ChevronDown className={`h-3 w-3 text-cockpit-dim transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
        </button>

        {menuOpen && (
          <>
            <div
              className="fixed inset-0 z-10"
              onClick={() => setMenuOpen(false)}
            />
            <div
              className="absolute right-0 mt-2 w-56 rounded-xl border border-cockpit-border bg-cockpit-surface p-2 shadow-2xl z-20 animate-fade-in"
              role="menu"
            >
              <div className="px-3 py-2 border-b border-cockpit-border-subtle mb-1">
                <p className="text-xs font-bold truncate text-cockpit-text">
                  {profile?.full_name || 'My Profile'}
                </p>
                <p className="text-[10px] text-cockpit-dim truncate mt-0.5">
                  {email}
                </p>
                <span className="inline-block mt-1.5 rounded-full bg-primary-500/10 border border-primary-500/20 px-2 py-0.5 text-[9px] font-bold text-primary-400">
                  {roleLabel()}
                </span>
              </div>
              <button
                onClick={handleSignOutClick}
                className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-error/80 hover:text-error hover:bg-error/10 transition-colors cursor-pointer"
                role="menuitem"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </>
        )}
      </div>
    </header>
  );
}
