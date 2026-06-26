import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePracticeStore } from '../stores/practiceStore';
import GaugeCircle from '../components/GaugeCircle';
import {
  Sparkles,
  ChevronRight,
  TrendingUp,
  Award,
  BookOpen,
  Calendar,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from 'recharts';

export default function CandidateDashboard() {
  const navigate = useNavigate();
  const { practiceSessions } = usePracticeStore();

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Small artificial loader to keep style transitions smooth and compile checks aligned
    const t = setTimeout(() => setLoading(false), 200);
    return () => clearTimeout(t);
  }, []);

  const getScoreBand = (score: number | null) => {
    if (score == null) return '—';
    if (score < 40) return 'Needs Practice';
    if (score < 70) return 'Developing';
    return 'Strong Delivery';
  };

  const getScoreBandColor = (score: number | null) => {
    if (score == null) return 'text-cockpit-dim bg-cockpit-surface-raised';
    if (score < 40) return 'text-error bg-error/10 border-error/15';
    if (score < 70) return 'text-warning bg-warning/10 border-warning/15';
    return 'text-secondary-300 bg-secondary-500/10 border-secondary-500/15';
  };

  // Prepare chart data chronologically (reverse the array to go old -> new)
  const chartData = [...practiceSessions]
    .reverse()
    .filter((s) => s.overallFitScore != null)
    .map((s) => ({
      date: s.date.split('/')[0] + '/' + s.date.split('/')[1], // short date MM/DD
      score: s.overallFitScore,
    }));

  const bestScore = practiceSessions.length > 0
    ? Math.max(...practiceSessions.map((s) => s.overallFitScore || 0))
    : 0;

  const totalQuestionsAnswered = practiceSessions.reduce(
    (sum, s) => sum + s.completedCount,
    0
  );

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 space-y-6 text-cockpit-text">
      {/* Header banner */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Candidate Practice Hub</h1>
          <p className="mt-1 text-xs text-cockpit-text-muted">
            Conduct self-directed practice sessions, evaluate verbal pacing, and review AI coaching recommendations
          </p>
        </div>

        <button
          onClick={() => navigate('/practice/upload')}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-secondary-600 to-success px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-secondary-600/25 transition-all hover:from-secondary-700 hover:to-success hover:shadow-secondary-700/30 active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-600"
        >
          Start Practice Session
          <ArrowRight className="h-4.5 w-4.5" />
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center items-center py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-500 border-t-transparent" />
        </div>
      ) : practiceSessions.length === 0 ? (
        /* Empty State */
        <div className="rounded-2xl border border-dashed border-cockpit-border-subtle bg-cockpit-surface p-12 text-center max-w-lg mx-auto space-y-4">
          <Award className="h-10 w-10 text-secondary-400 mx-auto" />
          <div>
            <h3 className="text-sm font-bold text-cockpit-text">Ready to practice?</h3>
            <p className="text-xs text-cockpit-dim mt-2 leading-relaxed">
              Upload a Job Description to get started. Our AI will analyze the requirements and generate custom questions mapping to key skills.
            </p>
          </div>
          <button
            onClick={() => navigate('/practice/upload')}
            className="inline-flex items-center gap-2 rounded-xl bg-secondary-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-secondary-700 cursor-pointer transition-all focus-visible:outline-2 focus-visible:outline-secondary-600"
          >
            Upload Job Description
          </button>
        </div>
      ) : (
        /* Authenticated Dashboard Content */
        <div className="grid gap-6 md:grid-cols-3">
          {/* List of past sessions */}
          <div className="md:col-span-2 space-y-4">
            <h2 className="text-sm font-bold text-cockpit-label uppercase tracking-wider">
              Practice History ({practiceSessions.length})
            </h2>

            <div className="space-y-2">
              {practiceSessions.map((session) => (
                <div
                  key={session.id}
                  onClick={() => navigate(`/practice/report/${session.id}`)}
                  className="flex items-center gap-4 rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-4 transition-all hover:border-cockpit-border hover:bg-cockpit-surface-raised cursor-pointer"
                >
                  <div className="shrink-0">
                    <GaugeCircle value={session.overallFitScore} size={48} strokeWidth={4} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-bold text-cockpit-text">
                        {session.role}
                      </span>
                      <span className={`shrink-0 inline-flex items-center rounded-full border px-2 py-0.2 text-[9px] font-semibold ${getScoreBandColor(session.overallFitScore)}`}>
                        {getScoreBand(session.overallFitScore)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-cockpit-dim">
                      Answered {session.completedCount} of {session.questionsCount} questions
                    </p>
                  </div>

                  <span className="shrink-0 text-xs font-mono text-cockpit-dim flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {session.date}
                  </span>

                  <ChevronRight className="h-4 w-4 text-cockpit-dim shrink-0" />
                </div>
              ))}
            </div>
          </div>

          {/* Sidebar / Progress Summary */}
          <div className="space-y-6">
            {/* Quick Metrics Cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-4 text-center">
                <span className="block text-[10px] uppercase font-bold text-cockpit-dim tracking-wider">
                  Practice Runs
                </span>
                <span className="text-2xl font-black mt-1 block">{practiceSessions.length}</span>
              </div>
              <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-4 text-center">
                <span className="block text-[10px] uppercase font-bold text-cockpit-dim tracking-wider">
                  Best Score
                </span>
                <span className="text-2xl font-black text-secondary-400 mt-1 block">
                  {bestScore ? `${bestScore}%` : '—'}
                </span>
              </div>
            </div>

            {/* Performance Trend chart card */}
            {chartData.length > 0 && (
              <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-5 space-y-4">
                <h3 className="text-xs font-bold text-cockpit-label uppercase tracking-wider flex items-center gap-1.5">
                  <TrendingUp className="h-4 w-4 text-secondary-400" />
                  Score Progress Trend
                </h3>

                <div className="h-36 w-full -ml-6 pr-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient id="scoreColor" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--color-secondary-500)" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="var(--color-secondary-500)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="date" stroke="var(--color-cockpit-label)" fontSize={9} tickLine={false} />
                      <YAxis domain={[0, 100]} stroke="var(--color-cockpit-label)" fontSize={9} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--color-cockpit-surface)',
                          borderColor: 'var(--color-cockpit-border)',
                          borderRadius: '8px',
                          color: 'var(--color-cockpit-text)',
                          fontSize: '11px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="score"
                        stroke="var(--color-secondary-400)"
                        strokeWidth={2}
                        fillOpacity={1}
                        fill="url(#scoreColor)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                <div className="text-[10px] text-cockpit-dim border-t border-cockpit-border-subtle/50 pt-3 flex gap-2">
                  <BookOpen className="h-4 w-4 text-secondary-400 shrink-0" />
                  <span>
                    Focus on maintaining structural logical coherence and minimizing filler rates to push your Delivery band to Strong.
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
