import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getSupabase } from '../lib/supabase';
import useAuth from '../hooks/useAuth';
import GaugeCircle from '../components/GaugeCircle';
import {
  ArrowLeftRight,
  ShieldAlert,
  ChevronRight,
  MessageSquare,
  User,
  Calendar,
  Share2,
} from 'lucide-react';
import { MOCK_PAST_SESSIONS } from '../utils/mockData';

// reviewNotes helper map or fallback notes preview
const reviewNotesMap: Record<string, string> = {
  'session-1': 'Candidate demonstrated excellent systems thinking and React architecture knowledge. Communication is clear with minimal filler usage.',
  'session-2': 'Strong technical skills but has moderate hedging. STAR structure Action and Result portions need more quantitative specificity.',
  'session-3': 'Good coding speed and correctness. Articulation is somewhat low and could benefit from further explanation of trade-offs.',
};

export default function HiringManagerDashboard() {
  const navigate = useNavigate();
  const { userId } = useAuth();

  const [sharedSessions, setSharedSessions] = useState<any[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadSharedSessions = async () => {
      setLoading(true);
      try {
        const supabase = getSupabase();

        // Query session_access joining interview_sessions details
        const { data, error } = await supabase
          .from('session_access')
          .select(`
            session_id,
            granted_at,
            granted_by,
            interview_sessions (
              id,
              candidate_name,
              role_applying_for,
              overall_fit_score,
              created_at
            )
          `)
          .eq('user_id', userId);

        if (error) throw error;

        if (data && data.length > 0) {
          // Format records
          const formatted = data.map((item: any) => {
            const s = item.interview_sessions;
            return {
              id: item.session_id,
              candidateName: s?.candidate_name || 'Candidate',
              role: s?.role_applying_for || 'Developer',
              date: new Date(s?.created_at || item.granted_at).toLocaleDateString(),
              overallFitScore: s?.overall_fit_score || 0,
              sharedBy: 'Interviewer',
              notes: reviewNotesMap[item.session_id] || 'Reviewer notes not yet entered.',
            };
          });
          setSharedSessions(formatted);
        } else {
          // Seeding with subset of mock sessions as fallback
          const formatted = MOCK_PAST_SESSIONS.filter((s) => s.status === 'completed').map((s) => ({
            id: s.id,
            candidateName: s.candidateName,
            role: s.role,
            date: s.date,
            overallFitScore: s.overallFitScore,
            sharedBy: 'Lead Recruiter',
            notes: reviewNotesMap[s.id] || 'Candidate matches JD criteria. Specificity metrics are high.',
          }));
          setSharedSessions(formatted);
        }
      } catch (err) {
        console.warn('[hiringManagerDashboard] query failed, using mock reports:', err);
        const formatted = MOCK_PAST_SESSIONS.filter((s) => s.status === 'completed').map((s) => ({
          id: s.id,
          candidateName: s.candidateName,
          role: s.role,
          date: s.date,
          overallFitScore: s.overallFitScore,
          sharedBy: 'Lead Recruiter',
          notes: reviewNotesMap[s.id] || 'Candidate matches JD criteria. Specificity metrics are high.',
        }));
        setSharedSessions(formatted);
      } finally {
        setLoading(false);
      }
    };

    if (userId) loadSharedSessions();
  }, [userId]);

  const handleCheckboxToggle = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCompareClick = () => {
    if (selectedIds.length < 2) return;
    navigate(`/compare?ids=${selectedIds.join(',')}`);
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 space-y-6 text-cockpit-text">
      {/* Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Hiring Manager Dashboard</h1>
          <p className="mt-1 text-xs text-cockpit-text-muted">
            Asynchronously review shared candidate profiles, audit ratings, and compare fit quotients
          </p>
        </div>

        <button
          onClick={handleCompareClick}
          disabled={selectedIds.length < 2}
          className="inline-flex items-center gap-2 rounded-xl bg-secondary-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-secondary-600/25 transition-all hover:bg-secondary-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-secondary-600 active:scale-[0.98]"
        >
          <ArrowLeftRight className="h-4 w-4" />
          Compare Candidates ({selectedIds.length})
        </button>
      </div>

      <div className="rounded-xl border border-primary-500/20 bg-primary-500/5 px-4 py-3 text-xs text-primary-300 flex items-center gap-2">
        <ShieldAlert className="h-4 w-4 shrink-0 text-primary-400" />
        <span>
          <strong>Review Mode Active:</strong> You have read-only access to evaluation reports explicitly shared with you by interviewers.
        </span>
      </div>

      {loading ? (
        <div className="flex justify-center items-center py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-500 border-t-transparent" />
        </div>
      ) : sharedSessions.length === 0 ? (
        /* Empty State */
        <div className="rounded-2xl border border-dashed border-cockpit-border-subtle bg-cockpit-surface p-12 text-center max-w-lg mx-auto">
          <Share2 className="h-10 w-10 text-cockpit-dim mx-auto mb-3" />
          <h3 className="text-sm font-bold text-cockpit-text">No Shared Sessions</h3>
          <p className="text-xs text-cockpit-dim mt-2 leading-relaxed">
            No interview evaluations have been shared with your account yet. Please ask an interviewer or admin to share completed reports.
          </p>
        </div>
      ) : (
        /* Shared Session list */
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-cockpit-label uppercase tracking-wider">
              Shared Candidate Reports ({sharedSessions.length})
            </h2>
            {sharedSessions.length >= 2 && (
              <span className="text-[10px] text-cockpit-dim">
                Select 2+ candidates to enable the Comparison matrix
              </span>
            )}
          </div>

          <div className="space-y-3">
            {sharedSessions.map((session) => {
              const isSelected = selectedIds.includes(session.id);
              return (
                <div
                  key={session.id}
                  className={`flex flex-col gap-3 rounded-xl border p-4 transition-all hover:bg-cockpit-surface-raised ${
                    isSelected
                      ? 'border-secondary-500 bg-cockpit-surface-raised shadow-md'
                      : 'border-cockpit-border-subtle bg-cockpit-surface hover:border-cockpit-border'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    {/* Checkbox selector */}
                    <div className="shrink-0 flex items-center justify-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleCheckboxToggle(session.id)}
                        className="h-4 w-4 rounded border-cockpit-border-subtle bg-cockpit-bg text-secondary-600 focus:ring-secondary-500"
                        aria-label={`Select ${session.candidateName} for comparison`}
                      />
                    </div>

                    <div
                      className="shrink-0 cursor-pointer"
                      onClick={() => navigate(`/review/${session.id}`)}
                    >
                      <GaugeCircle value={session.overallFitScore} size={48} strokeWidth={4} />
                    </div>

                    <div
                      className="min-w-0 flex-1 cursor-pointer"
                      onClick={() => navigate(`/review/${session.id}`)}
                    >
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-bold text-cockpit-text">
                          {session.candidateName}
                        </span>
                        <span className="text-[10px] text-cockpit-dim">
                          ({session.role})
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-cockpit-dim flex items-center gap-1.5 font-mono">
                        <Calendar className="h-3.5 w-3.5" /> {session.date}
                        <span className="text-cockpit-border">•</span>
                        <User className="h-3.5 w-3.5 text-primary-400" /> Shared by: {session.sharedBy}
                      </p>
                    </div>

                    <button
                      onClick={() => navigate(`/review/${session.id}`)}
                      className="shrink-0 rounded-lg p-2 text-cockpit-dim hover:bg-cockpit-surface-raised hover:text-cockpit-text-muted font-semibold text-xs flex items-center gap-1 cursor-pointer"
                    >
                      <span>Review Report</span>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Notes Preview Block */}
                  {session.notes && (
                    <div className="bg-cockpit-bg/50 border border-cockpit-border-subtle rounded-lg p-2.5 text-xs flex items-start gap-2 text-cockpit-text-muted">
                      <MessageSquare className="h-4 w-4 text-primary-400 shrink-0 mt-0.5" />
                      <p className="line-clamp-2 leading-relaxed">
                        <strong className="text-cockpit-dim">Reviewer Notes:</strong> {session.notes}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
