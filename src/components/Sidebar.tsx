import { NavLink } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import {
  LayoutDashboard,
  PlusCircle,
  History,
  Terminal,
  BrainCircuit,
  LogOut,
} from 'lucide-react';
import { useState } from 'react';

export default function Sidebar() {
  const { role, isInterviewer, isHiringManager, isCandidate } = useAuth();
  const [showSignoutConfirm, setShowSignoutConfirm] = useState(false);
  const { signOut } = useAuth();

  // Role-specific links
  const links = [];

  if (isInterviewer) {
    links.push(
      { to: '/dashboard/interviewer', label: 'Interviews', icon: LayoutDashboard },
      { to: '/jd-upload', label: 'New Interview', icon: PlusCircle },
      { to: '/practice/history', label: 'Practice History', icon: History },
      { to: '/dev-states', label: 'Dev States', icon: Terminal }
    );
  } else if (isHiringManager) {
    links.push(
      { to: '/dashboard/hiring-manager', label: 'Reviews', icon: LayoutDashboard },
      { to: '/dev-states', label: 'Dev States', icon: Terminal }
    );
  } else if (isCandidate) {
    links.push(
      { to: '/dashboard/candidate', label: 'Practice Hub', icon: LayoutDashboard },
      { to: '/practice/upload', label: 'Start Practice', icon: PlusCircle },
      { to: '/practice/history', label: 'Practice History', icon: History }
    );
  }

  const handleSignOutClick = () => {
    // Dispatch global signOut trigger to Layout where the modal context resides
    window.dispatchEvent(new CustomEvent('trigger-signout'));
  };

  return (
    <aside className="h-screen shrink-0 border-r border-cockpit-border-subtle bg-cockpit-surface flex flex-col justify-between w-20 lg:w-64 transition-all duration-300">
      <div className="flex flex-col">
        {/* Logo / Header */}
        <div className="h-16 flex items-center gap-3 px-6 border-b border-cockpit-border-subtle overflow-hidden">
          <BrainCircuit className="h-6 w-6 text-primary-400 shrink-0" />
          <span className="font-bold text-sm tracking-wide bg-gradient-to-r from-primary-400 to-secondary-400 bg-clip-text text-transparent hidden lg:block truncate select-none">
            Interview Assistant
          </span>
        </div>

        {/* Navigation Links */}
        <nav className="p-3 space-y-1" aria-label="Main Navigation">
          {links.map((link) => {
            const Icon = link.icon;
            return (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `flex items-center gap-3.5 px-4.5 py-3 rounded-xl text-sm font-semibold transition-all hover:bg-cockpit-surface-hover ${
                    isActive
                      ? 'text-primary-400 bg-primary-500/10 shadow-sm border border-primary-500/15'
                      : 'text-cockpit-text-muted hover:text-cockpit-text border border-transparent'
                  }`
                }
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className="hidden lg:block truncate">{link.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Footer Info / Log Out */}
      <div className="p-3 border-t border-cockpit-border-subtle">
        <button
          onClick={handleSignOutClick}
          className="w-full flex items-center gap-3.5 px-4.5 py-3 rounded-xl text-sm font-semibold text-error/80 hover:text-error hover:bg-error/10 border border-transparent transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-error"
          aria-label="Sign out"
        >
          <LogOut className="h-5 w-5 shrink-0" />
          <span className="hidden lg:block truncate">Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
