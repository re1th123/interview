import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Clock, CheckCircle, XCircle, ChevronRight, User, ShieldAlert, ArrowLeftRight } from 'lucide-react';
import { MOCK_PAST_SESSIONS } from '../utils/mockData';
import GaugeCircle from '../components/GaugeCircle';
import { getUserRole, setUserRole, isSessionShared } from '../utils/completedSessionsData';

const statusIcon = (status: string) => {
  if (status === 'completed') return <CheckCircle className="h-4 w-4 text-success" />;
  if (status === 'in_progress') return <Clock className="h-4 w-4 text-warning" />;
  return <XCircle className="h-4 w-4 text-cockpit-dim" />;
};

const statusLabel = (status: string) => {
  const labels: Record<string, string> = { completed: 'Completed', in_progress: 'In Progress', cancelled: 'Cancelled' };
  return labels[status] ?? status;
};

export default function Home() {
  const navigate = useNavigate();
  const [role, setRoleState] = useState<'interviewer' | 'hiring_manager'>(getUserRole());
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const handleRoleChange = (newRole: 'interviewer' | 'hiring_manager') => {
    setUserRole(newRole);
    setRoleState(newRole);
    setSelectedIds([]); // clear selection
  };

  // Filter sessions based on role
  const sessions = MOCK_PAST_SESSIONS.filter((session) => {
    if (role === 'hiring_manager') {
      // Hiring Managers only see completed sessions explicitly shared with them
      return session.status === 'completed' && isSessionShared(session.id);
    }
    // Interviewers see all sessions
    return true;
  });

  const handleCheckboxToggle = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCompareClick = () => {
    if (selectedIds.length < 2) return;
    navigate(`/compare?ids=${selectedIds.join(',')}`);
  };

  const handleSessionClick = (sessionId: string) => {
    if (role === 'hiring_manager') {
      navigate(`/review/${sessionId}`);
    } else {
      navigate(`/summary/${sessionId}`);
    }
  };

  // Find unique roles among the visible completed sessions to help users understand they can compare
  const completedSessions = sessions.filter(s => s.status === 'completed');

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      {/* Role Selector Header */}
      <div className="mb-6 flex items-center justify-between rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-4">
        <div className="flex items-center gap-3">
          <User className="h-5 w-5 text-primary-400" />
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-cockpit-label">Current Role Profile</span>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-sm font-bold text-cockpit-text">
                {role === 'interviewer' ? 'Interviewer (Full Access)' : 'Hiring Manager (Read-Only)'}
              </span>
            </div>
          </div>
        </div>
        <div className="flex rounded-lg bg-cockpit-bg p-1 border border-cockpit-border-subtle">
          <button
            onClick={() => handleRoleChange('interviewer')}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-all ${
              role === 'interviewer'
                ? 'bg-primary-600 text-white shadow'
                : 'text-cockpit-text-muted hover:text-cockpit-text'
            }`}
          >
            Interviewer
          </button>
          <button
            onClick={() => handleRoleChange('hiring_manager')}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-all ${
              role === 'hiring_manager'
                ? 'bg-primary-600 text-white shadow'
                : 'text-cockpit-text-muted hover:text-cockpit-text'
            }`}
          >
            Hiring Manager
          </button>
        </div>
      </div>

      {role === 'hiring_manager' && (
        <div className="mb-6 rounded-lg bg-primary-500/10 border border-primary-500/20 px-4 py-3 text-xs text-primary-300">
          <div className="flex gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-primary-400 mt-0.5" />
            <div>
              <span className="font-semibold block mb-0.5">Hiring Manager Mode Active</span>
              You have read-only access to completed session reports explicitly shared with your role. You cannot initiate new interviews, modify ratings, or access live feeds.
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-cockpit-text">Interview Sessions</h1>
          <p className="mt-1 text-sm text-cockpit-text-muted">
            {role === 'interviewer'
              ? 'Conduct, manage, and review AI-powered interview sessions'
              : 'Asynchronously review shared candidate profiles and compare fit details'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {completedSessions.length >= 2 && (
            <button
              onClick={handleCompareClick}
              disabled={selectedIds.length < 2}
              className={`inline-flex items-center gap-2 rounded-xl border border-cockpit-border-subtle bg-cockpit-surface px-5 py-2.5 text-sm font-semibold text-cockpit-text shadow transition-all hover:bg-cockpit-surface-raised active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed`}
            >
              <ArrowLeftRight className="h-4 w-4 text-primary-400" />
              Compare ({selectedIds.length})
            </button>
          )}

          {role === 'interviewer' && (
            <>
              <button
                onClick={() => navigate('/practice/history')}
                className="inline-flex items-center gap-2 rounded-xl border border-secondary-500/30 bg-secondary-500/10 px-5 py-2.5 text-sm font-semibold text-secondary-400 hover:bg-secondary-500/20 active:scale-[0.98] transition-all cursor-pointer"
              >
                Practice History
              </button>
              <button
                onClick={() => navigate('/practice/upload')}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-secondary-600 to-success px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-secondary-600/25 transition-all hover:from-secondary-700 hover:to-success hover:shadow-secondary-700/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-600 active:scale-[0.98] cursor-pointer"
              >
                <Plus className="h-5 w-5" />
                Practice Interview (Solo)
              </button>
            </>
          )}
        </div>
      </div>

      <section className="mt-8">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold text-cockpit-text">
            {role === 'hiring_manager' ? 'Shared Session Reports' : 'All Sessions'}
          </h2>
          {completedSessions.length >= 2 && (
            <span className="text-xs text-cockpit-dim">
              Select 2+ candidates to enable the Compare button
            </span>
          )}
        </div>
        
        {sessions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-cockpit-border-subtle bg-cockpit-surface p-8 text-center text-cockpit-dim">
            No sessions available in this view.
            {role === 'hiring_manager' && ' Please ask an interviewer to share completed sessions.'}
          </div>
        ) : (
          <div className="space-y-2">
            {sessions.map((session) => {
              const isSelected = selectedIds.includes(session.id);
              const isCompleted = session.status === 'completed';
              
              return (
                <div
                  key={session.id}
                  className={`flex items-center gap-4 rounded-xl border p-4 transition-colors ${
                    isSelected
                      ? 'border-primary-500 bg-cockpit-surface-raised shadow shadow-primary-500/5'
                      : 'border-cockpit-border-subtle bg-cockpit-surface hover:border-cockpit-border hover:bg-cockpit-surface-raised'
                  }`}
                >
                  {isCompleted && (
                    <div className="shrink-0 flex items-center justify-center">
                      <input
                        type="checkbox"
                        id={`check-${session.id}`}
                        checked={isSelected}
                        onChange={() => handleCheckboxToggle(session.id)}
                        className="h-4 w-4 rounded border-cockpit-border-subtle bg-cockpit-bg text-primary-600 focus:ring-primary-500 focus:ring-offset-cockpit-bg"
                        aria-label={`Select ${session.candidateName} for comparison`}
                      />
                    </div>
                  )}

                  <div className="shrink-0" onClick={() => handleSessionClick(session.id)}>
                    {session.overallFitScore != null ? (
                      <GaugeCircle value={session.overallFitScore} size={48} strokeWidth={4} />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-cockpit-surface-raised text-xs text-cockpit-dim">
                        N/A
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 cursor-pointer" onClick={() => handleSessionClick(session.id)}>
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-cockpit-text">{session.candidateName}</span>
                      <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-cockpit-surface-raised border border-cockpit-border-subtle px-2 py-0.5 text-xs text-cockpit-text-muted">
                        {statusIcon(session.status)}
                        {statusLabel(session.status)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-cockpit-dim">{session.role}</p>
                  </div>

                  <span className="shrink-0 text-xs tabular-nums text-cockpit-dim font-mono">{session.date}</span>
                  
                  {isCompleted && (
                    <button
                      onClick={() => handleSessionClick(session.id)}
                      className="shrink-0 rounded-lg p-2 text-cockpit-dim hover:bg-cockpit-surface-raised hover:text-cockpit-text-muted focus-visible:outline-2 focus-visible:outline-primary-500 font-semibold text-xs flex items-center gap-1"
                      aria-label={`View summary for ${session.candidateName}`}
                    >
                      <span>View</span>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

