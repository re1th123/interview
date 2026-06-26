import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getSupabase } from '../lib/supabase';
import { grantSessionAccess } from '../lib/auth';
import useAuth from '../hooks/useAuth';
import ScoreBand from '../components/ScoreBand';
import Chip from '../components/Chip';
import Button from '../components/Button';
import Input from '../components/Input';
import AlertBanner from '../components/AlertBanner';
import {
  Plus,
  Clock,
  ChevronRight,
  ChevronLeft,
  Calendar,
  FileText,
  MoreVertical,
  Share2,
  Trash2,
  ExternalLink,
  SlidersHorizontal,
  X,
  Check,
  Users,
} from 'lucide-react';
import { MOCK_PAST_SESSIONS } from '../utils/mockData';

const ITEMS_PER_PAGE = 10;

type StatusFilter = 'all' | 'completed' | 'in_progress' | 'cancelled';
type SortKey = 'date_desc' | 'name_asc' | 'score_desc';

interface Session {
  id: string;
  candidateName: string;
  role: string;
  date: string;
  duration: number;
  overallFitScore: number | null;
  status: string;
}

interface HiringManager {
  id: string;
  full_name: string;
  email: string;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  return `${mins}m`;
}

function getScoreNumeric(score: number | null): number {
  return score ?? -1;
}

// ── Overflow menu (three-dot) per session row ────────────────────────────────
function OverflowMenu({
  sessionId,
  onShare,
  onDelete,
  onView,
}: {
  sessionId: string;
  onShare: (id: string) => void;
  onDelete: (id: string) => void;
  onView: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  return (
    <div ref={ref} className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
      <button
        aria-label="Session options"
        onClick={() => setOpen((v) => !v)}
        className="flex h-8 w-8 items-center justify-center rounded-lg border border-cockpit-border-subtle bg-cockpit-surface-raised text-cockpit-dim transition-colors hover:border-cockpit-border hover:text-cockpit-text focus-visible:outline-2 focus-visible:outline-primary-500 cursor-pointer"
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {open && (
        <div className="absolute right-0 top-10 z-30 min-w-[180px] rounded-xl border border-cockpit-border bg-cockpit-surface shadow-2xl shadow-black/40">
          <div className="p-1 space-y-0.5">
            <MenuButton
              icon={<ExternalLink className="h-3.5 w-3.5" />}
              label="View Report"
              onClick={() => { setOpen(false); onView(sessionId); }}
            />
            <MenuButton
              icon={<Share2 className="h-3.5 w-3.5" />}
              label="Share with Hiring Manager"
              onClick={() => { setOpen(false); onShare(sessionId); }}
            />
            <div className="my-1 border-t border-cockpit-border-subtle" />
            <MenuButton
              icon={<Trash2 className="h-3.5 w-3.5" />}
              label="Delete"
              danger
              onClick={() => { setOpen(false); onDelete(sessionId); }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function MenuButton({
  icon,
  label,
  onClick,
  danger = false,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
        danger
          ? 'text-error hover:bg-error/10'
          : 'text-cockpit-text-muted hover:bg-cockpit-surface-raised hover:text-cockpit-text'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

// ── Share with Hiring Manager modal ─────────────────────────────────────────
function ShareModal({
  sessionId,
  onClose,
}: {
  sessionId: string;
  onClose: () => void;
}) {
  const [managers, setManagers] = useState<HiringManager[]>([]);
  const [loading, setLoading] = useState(true);
  const [sharing, setSharing] = useState<string | null>(null);
  const [sharedIds, setSharedIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      try {
        const { data, error: err } = await getSupabase()
          .from('profiles')
          .select('id, full_name, email')
          .eq('role', 'hiring_manager');
        if (err) throw err;
        setManagers((data as HiringManager[]) || []);
      } catch (e) {
        setError('Failed to load hiring managers.');
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, []);

  const handleShare = async (hmId: string, hmName: string) => {
    setSharing(hmId);
    setError(null);
    setSuccess(null);
    const { error: shareErr } = await grantSessionAccess(sessionId, hmId);
    setSharing(null);
    if (shareErr) {
      setError(`Failed to share: ${shareErr}`);
    } else {
      setSharedIds((prev) => new Set([...prev, hmId]));
      setSuccess(`Session shared with ${hmName}.`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-cockpit-border bg-cockpit-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-cockpit-border-subtle px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-500/10">
              <Users className="h-4 w-4 text-primary-400" />
            </div>
            <h2 className="text-sm font-bold text-cockpit-text">Share with Hiring Manager</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-cockpit-dim hover:bg-cockpit-surface-raised hover:text-cockpit-text transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-4 space-y-3 max-h-80 overflow-y-auto">
          {error && (
            <AlertBanner message={error} severity="danger" onDismiss={() => setError(null)} />
          )}
          {success && (
            <AlertBanner message={success} severity="info" onDismiss={() => setSuccess(null)} />
          )}

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />
            </div>
          ) : managers.length === 0 ? (
            <p className="py-6 text-center text-xs text-cockpit-dim">No hiring managers found.</p>
          ) : (
            managers.map((hm) => {
              const shared = sharedIds.has(hm.id);
              return (
                <div
                  key={hm.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-cockpit-border-subtle bg-cockpit-surface-raised px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-cockpit-text">{hm.full_name}</p>
                    <p className="truncate text-xs text-cockpit-dim">{hm.email}</p>
                  </div>
                  <button
                    onClick={() => !shared && handleShare(hm.id, hm.full_name)}
                    disabled={shared || sharing === hm.id}
                    className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed ${
                      shared
                        ? 'border border-success/30 bg-success/10 text-success'
                        : 'border border-primary-500/30 bg-primary-500/10 text-primary-300 hover:bg-primary-500/20'
                    }`}
                  >
                    {sharing === hm.id ? (
                      <div className="h-3 w-3 animate-spin rounded-full border border-current border-t-transparent" />
                    ) : shared ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Share2 className="h-3 w-3" />
                    )}
                    {shared ? 'Shared' : 'Share'}
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-cockpit-border-subtle px-6 py-4 flex justify-end">
          <Button variant="ghost" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Main page component ──────────────────────────────────────────────────────
export default function InterviewerDashboard() {
  const navigate = useNavigate();
  const { userId } = useAuth();

  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);

  // Search + filter
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('date_desc');

  // Share modal
  const [shareSessionId, setShareSessionId] = useState<string | null>(null);

  // ── Data fetching ───────────────────────────────────────────────────────────
  useEffect(() => {
    const loadSessions = async () => {
      setLoading(true);
      try {
        const { data, error } = await getSupabase()
          .from('interview_sessions')
          .select('*')
          .eq('interviewer_id', userId)
          .order('created_at', { ascending: false });

        if (error) throw error;

        if (data && data.length > 0) {
          const formatted: Session[] = data.map((s: any) => ({
            id: s.id,
            candidateName: s.candidate_name || 'Candidate',
            role: s.role_applying_for || 'Software Engineer',
            date: new Date(s.created_at).toLocaleDateString(),
            duration: s.session_data?.sessionTimer || 2400,
            overallFitScore: s.overall_fit_score ?? null,
            status: s.status || 'completed',
          }));
          setSessions(formatted);
        } else {
          setSessions(MOCK_PAST_SESSIONS as Session[]);
        }
      } catch (err) {
        console.warn('[interviewerDashboard] database fetch error, using mock data:', err);
        setSessions(MOCK_PAST_SESSIONS as Session[]);
      } finally {
        setLoading(false);
      }
    };

    if (userId) loadSessions();
  }, [userId]);

  // ── Filtering + sorting ─────────────────────────────────────────────────────
  const filtered = sessions
    .filter((s) => {
      const q = searchQuery.toLowerCase();
      const matchesQuery =
        !q || s.candidateName.toLowerCase().includes(q) || s.role.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === 'all' || s.status === statusFilter;
      return matchesQuery && matchesStatus;
    })
    .sort((a, b) => {
      if (sortKey === 'name_asc') return a.candidateName.localeCompare(b.candidateName);
      if (sortKey === 'score_desc') return getScoreNumeric(b.overallFitScore) - getScoreNumeric(a.overallFitScore);
      // date_desc — keep original order (already sorted desc from API)
      return 0;
    });

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const paginated = filtered.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  // Reset to page 1 when filters change
  const handleFilterChange = useCallback((fn: () => void) => {
    fn();
    setCurrentPage(1);
  }, []);

  const statusOptions: { key: StatusFilter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'completed', label: 'Completed' },
    { key: 'in_progress', label: 'In Progress' },
    { key: 'cancelled', label: 'Cancelled' },
  ];

  const statusChipVariant = (status: string) => {
    if (status === 'completed') return 'success' as const;
    if (status === 'in_progress') return 'warning' as const;
    return 'neutral' as const;
  };

  const statusLabel = (status: string) => {
    if (status === 'completed') return 'Completed';
    if (status === 'in_progress') return 'In Progress';
    if (status === 'cancelled') return 'Cancelled';
    return status;
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 space-y-6">
      {/* Share Modal */}
      {shareSessionId && (
        <ShareModal
          sessionId={shareSessionId}
          onClose={() => setShareSessionId(null)}
        />
      )}

      {/* ── Page header ─────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-cockpit-text">Interviewer Dashboard</h1>
          <p className="mt-1 text-xs text-cockpit-text-muted">
            Launch live candidate evaluation sessions and audit completed reports
          </p>
        </div>
        <Button onClick={() => navigate('/jd-upload')}>
          <Plus className="h-4 w-4" />
          Start New Interview
        </Button>
      </div>

      {/* ── Search + Filter bar ──────────────────────────────────────────────── */}
      <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search */}
          <div className="flex-1 min-w-[200px]">
            <Input
              placeholder="Search candidate or role…"
              value={searchQuery}
              onChange={(e) => handleFilterChange(() => setSearchQuery(e.target.value))}
              id="dashboard-search"
            />
          </div>

          {/* Sort */}
          <select
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as SortKey)}
            className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg px-3 py-2.5 text-sm text-cockpit-text transition-colors focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 cursor-pointer"
            aria-label="Sort sessions"
          >
            <option value="date_desc">Date (newest first)</option>
            <option value="name_asc">Candidate Name (A–Z)</option>
            <option value="score_desc">Score Band (high–low)</option>
          </select>

          {/* Filters toggle */}
          <button
            onClick={() => setFiltersOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
              filtersOpen || statusFilter !== 'all'
                ? 'border-primary-500/40 bg-primary-500/10 text-primary-300'
                : 'border-cockpit-border-subtle bg-cockpit-surface-raised text-cockpit-text-muted hover:text-cockpit-text'
            }`}
            aria-expanded={filtersOpen}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
            {statusFilter !== 'all' && (
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary-600 text-[10px] font-bold text-white">
                1
              </span>
            )}
          </button>
        </div>

        {/* Collapsible filter panel */}
        <div
          className={`overflow-hidden transition-all duration-200 ${filtersOpen ? 'max-h-24 opacity-100' : 'max-h-0 opacity-0'}`}
        >
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-cockpit-label select-none">
              Status
            </span>
            {statusOptions.map(({ key, label }) => (
              <Chip
                key={key}
                label={label}
                variant="interactive"
                active={statusFilter === key}
                onClick={() => handleFilterChange(() => setStatusFilter(key))}
              />
            ))}
            {statusFilter !== 'all' && (
              <button
                onClick={() => handleFilterChange(() => setStatusFilter('all'))}
                className="ml-1 inline-flex items-center gap-1 text-xs text-cockpit-dim hover:text-cockpit-text-muted transition-colors cursor-pointer"
              >
                <X className="h-3 w-3" /> Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Content ──────────────────────────────────────────────────────────── */}
      {loading ? (
        /* Spinner */
        <div className="flex items-center justify-center py-24">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-500 border-t-transparent" />
        </div>
      ) : sessions.length === 0 ? (
        /* Empty state — no sessions at all */
        <div className="mx-auto max-w-md rounded-2xl border border-dashed border-cockpit-border-subtle bg-cockpit-surface p-12 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-cockpit-border-subtle bg-cockpit-surface-raised">
            <FileText className="h-6 w-6 text-cockpit-dim" />
          </div>
          <h3 className="text-base font-bold text-cockpit-text">No interviews yet</h3>
          <p className="mt-2 text-xs leading-relaxed text-cockpit-dim">
            You haven't conducted any interview sessions. Upload a Job Description to kick off your
            first live candidate evaluation.
          </p>
          <div className="mt-6">
            <Button onClick={() => navigate('/jd-upload')}>
              <Plus className="h-4 w-4" />
              Start New Interview
            </Button>
          </div>
        </div>
      ) : (
        /* Sessions list */
        <div className="space-y-4">
          {/* List header */}
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-cockpit-label">
              {statusFilter === 'all' ? 'All Sessions' : statusLabel(statusFilter)} ({filtered.length})
            </h2>
            {filtered.length !== sessions.length && (
              <span className="text-xs text-cockpit-dim">
                Showing {filtered.length} of {sessions.length} total
              </span>
            )}
          </div>

          {/* No results after filter */}
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-cockpit-border-subtle bg-cockpit-surface p-8 text-center">
              <p className="text-sm text-cockpit-dim">No sessions match your current filters.</p>
              <button
                onClick={() => { setSearchQuery(''); setStatusFilter('all'); }}
                className="mt-3 text-xs text-primary-400 hover:text-primary-300 transition-colors cursor-pointer underline underline-offset-2"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {paginated.map((session) => (
                <div
                  key={session.id}
                  onClick={() => navigate(`/summary/${session.id}`)}
                  className={`group relative flex items-center gap-4 rounded-xl border bg-cockpit-surface p-4 transition-all hover:border-cockpit-border hover:bg-cockpit-surface-raised cursor-pointer ${
                    session.status === 'in_progress'
                      ? 'border-l-2 border-l-warning border-cockpit-border-subtle'
                      : 'border-cockpit-border-subtle'
                  }`}
                >
                  {/* Score band */}
                  <div className="shrink-0">
                    <ScoreBand value={session.overallFitScore} />
                  </div>

                  {/* Center info */}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-cockpit-text">
                      {session.candidateName}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-cockpit-dim">{session.role}</p>
                    <div className="mt-1 flex items-center gap-3 font-mono text-[11px] text-cockpit-dim">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {session.date}
                      </span>
                      {session.duration > 0 && (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDuration(session.duration)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right: status chip + overflow */}
                  <div className="shrink-0 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    <Chip
                      label={statusLabel(session.status)}
                      variant={statusChipVariant(session.status)}
                    />
                    <OverflowMenu
                      sessionId={session.id}
                      onView={(id) => navigate(`/summary/${id}`)}
                      onShare={(id) => setShareSessionId(id)}
                      onDelete={(id) => {
                        // Soft delete from local state (real delete would call Supabase)
                        setSessions((prev) => prev.filter((s) => s.id !== id));
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-cockpit-border-subtle pt-4 text-xs">
              <span className="text-cockpit-dim">
                Page <strong className="text-cockpit-text-muted">{currentPage}</strong> of{' '}
                <strong className="text-cockpit-text-muted">{totalPages}</strong>
                {' '}· {filtered.length} sessions
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-cockpit-border-subtle bg-cockpit-surface px-3 py-1.5 font-semibold text-cockpit-text-muted hover:bg-cockpit-surface-raised disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" /> Previous
                </button>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="inline-flex items-center gap-1 rounded-lg border border-cockpit-border-subtle bg-cockpit-surface px-3 py-1.5 font-semibold text-cockpit-text-muted hover:bg-cockpit-surface-raised disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
