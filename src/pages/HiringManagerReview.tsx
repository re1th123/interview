import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, Calendar, Clock, User, AlertTriangle, ShieldCheck, 
  Volume2, Eye, EyeOff, Lock, MessageSquare, AlertCircle, Play, 
  Pause, ChevronDown, ChevronUp, Check, Minus, Circle, Info, HelpCircle, Loader2
} from 'lucide-react';
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts';
import GaugeCircle from '../components/GaugeCircle';
import ProgressBar from '../components/ProgressBar';
import RadarChart from '../components/RadarChart';
import { getSessionData, getReviewerNotes, saveReviewerNotes, isSessionShared, getUserRole } from '../utils/completedSessionsData';

function scoreColor(value: number | null): string {
  if (value == null) return 'text-cockpit-dim';
  if (value < 45) return 'text-error';
  if (value < 75) return 'text-warning';
  return 'text-success';
}

function getCardColor(value: number | null): 'green' | 'amber' | 'red' | 'neutral' {
  if (value === null) return 'neutral';
  if (value < 45) return 'red';
  if (value < 75) return 'amber';
  return 'green';
}

function scoreBand(value: number | null): string {
  if (value == null) return '—';
  if (value < 25) return 'Very Low';
  if (value < 45) return 'Low';
  if (value < 60) return 'Moderate';
  if (value < 75) return 'Moderate-High';
  if (value < 90) return 'High';
  return 'Very High';
}

function scoreToRange(value: number | null): string {
  if (value === null) return '—';
  if (value < 25) return '0-25';
  if (value < 45) return '25-45';
  if (value < 60) return '45-60';
  if (value < 75) return '60-75';
  if (value < 90) return '75-90';
  return '90-100';
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function HiringManagerReview() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  // Load session data
  const originalData = sessionId ? getSessionData(sessionId) : null;
  const [data, setData] = useState(originalData);

  // States
  const [activeTab, setActiveTab] = useState<'jd_fit' | 'linguistic' | 'vocal' | 'visual' | 'composite' | 'language_signals'>('jd_fit');
  const [notes, setNotes] = useState('');
  const [hasAccess, setHasAccess] = useState(true);
  const [summaryGenerating, setSummaryGenerating] = useState(false);
  const [generatingProgress, setGeneratingProgress] = useState(0);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioProgress, setAudioProgress] = useState(35); // mock percent progress
  const [expandedSegments, setExpandedSegments] = useState<Record<string, boolean>>({});

  // Initialize
  useEffect(() => {
    if (sessionId) {
      const sessionData = getSessionData(sessionId);
      setData(sessionData);
      setNotes(getReviewerNotes(sessionId));

      // Access Gate: Check if session is shared and user has role permissions
      const shared = isSessionShared(sessionId);
      setHasAccess(shared);

      // Simulate Summary Polling if summary is missing (e.g. accessed immediately after end)
      // For Elena's session, let's mock it being incomplete or loading if requested.
      // We'll trigger summary generating state for demonstration if a special query param is passed
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('simulate_generating') === 'true') {
        setSummaryGenerating(true);
        setGeneratingProgress(0);
      }
    }
  }, [sessionId]);

  // Simulate summary generation polling
  useEffect(() => {
    if (!summaryGenerating) return;
    const interval = setInterval(() => {
      setGeneratingProgress((prev) => {
        if (prev >= 100) {
          setSummaryGenerating(false);
          clearInterval(interval);
          return 100;
        }
        return prev + 25;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [summaryGenerating]);

  if (!data) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <AlertTriangle className="mx-auto h-12 w-12 text-error" />
        <h1 className="mt-4 text-xl font-bold text-cockpit-text">Session Not Found</h1>
        <p className="mt-2 text-sm text-cockpit-text-muted">The session ID does not match any records in our system.</p>
        <button onClick={() => navigate('/')} className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700">
          <ArrowLeft className="h-4 w-4" /> Back to Dashboard
        </button>
      </div>
    );
  }

  // Check access settings
  if (!hasAccess) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-error-500/10 border border-error-500/20">
          <Lock className="h-8 w-8 text-error" />
        </div>
        <h1 className="mt-6 text-xl font-bold text-cockpit-text">Access Denied</h1>
        <p className="mt-3 text-sm text-cockpit-text-muted">
          This session report has not been shared with the Hiring Manager role. Please contact the interviewer to obtain access permissions.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <button 
            onClick={() => navigate('/')} 
            className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface px-4 py-2 text-sm font-medium text-cockpit-text hover:bg-cockpit-surface-raised"
          >
            Back to Dashboard
          </button>
          <button 
            onClick={() => {
              // Simulate admin login to bypass for debugging
              setHasAccess(true);
            }} 
            className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700"
          >
            Bypass Gating (Demo Only)
          </button>
        </div>
      </div>
    );
  }

  const handleNotesChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (!sessionId) return;
    const value = e.target.value;
    setNotes(value);
    saveReviewerNotes(sessionId, value);
  };

  const toggleSegment = (segmentTitle: string) => {
    setExpandedSegments(prev => ({
      ...prev,
      [segmentTitle]: !prev[segmentTitle]
    }));
  };

  // Group transcript entries by question segment or mock default groupings
  const transcriptGrouped: Record<string, typeof data.transcript> = {};
  data.transcript.forEach((entry) => {
    const key = (entry as any).questionSegment || 'General Conversation';
    if (!transcriptGrouped[key]) {
      transcriptGrouped[key] = [];
    }
    transcriptGrouped[key].push(entry);
  });

  // Competency Categories Calculation (from Phase 11 / JDFitTab)
  const competencyCategories = data.parsedJD.competencyCategories || {};
  const categoryEntries = Object.entries(competencyCategories);
  const skillStatusMap = new Map(data.jdFit.skillCoverage.map((s) => [s.skill.toLowerCase(), s.status]));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      {/* Top Navigation */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-cockpit-border-subtle pb-4">
        <button
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 rounded-lg border border-cockpit-border-subtle bg-cockpit-surface px-4 py-2 text-sm font-medium text-cockpit-text hover:bg-cockpit-surface-raised transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Dashboard
        </button>
        
        {/* Simulation Controls Panel (Dev helper, print hidden) */}
        <div className="flex flex-wrap gap-2 print:hidden rounded-lg bg-cockpit-surface border border-cockpit-border-subtle p-1.5 text-xs">
          <span className="self-center px-2 text-cockpit-dim font-medium uppercase text-[10px]">Review Controls:</span>
          <button
            onClick={() => setHasAccess(false)}
            className="rounded border border-error-500/20 bg-error-500/5 px-2.5 py-1 font-semibold text-error hover:bg-error-500/10"
          >
            Simulate Access Loss
          </button>
          <button
            onClick={() => {
              setSummaryGenerating(true);
              setGeneratingProgress(0);
            }}
            className="rounded border border-primary-500/20 bg-primary-500/5 px-2.5 py-1 font-semibold text-primary-400 hover:bg-primary-500/10"
          >
            Simulate Summary Polling
          </button>
        </div>
      </div>

      {/* Audit Banner for Incomplete Sessions (Elena Rodriguez / completeness < 100) */}
      {data.completeness < 100 && (
        <div className="mb-6 rounded-xl border border-warning-500/20 bg-warning-500/10 p-4 text-xs text-warning-400">
          <div className="flex gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-warning-400" />
            <div>
              <span className="font-bold text-sm block mb-1">Session Data Incomplete (Completeness Audit: {data.completeness}%)</span>
              <p className="leading-relaxed">
                {data.completenessNote || 'This session contains data gaps. Metrics calculations may be partially disabled or restricted to available audio/video segments.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TOP SECTION — CANDIDATE SNAPSHOT */}
      <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-6 shadow-md">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex-1 min-w-[280px] space-y-2">
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-cockpit-text">{data.candidateInfo.name}</h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-primary-500/10 border border-primary-500/20 px-2.5 py-0.5 text-xs font-semibold text-primary-400 uppercase tracking-wider">
                Completed Report
              </span>
            </div>
            <p className="text-sm font-medium text-primary-400">{data.candidateInfo.roleApplyingFor}</p>
            
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs text-cockpit-text-muted mt-4">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-cockpit-dim" />
                <span>Interviewed on <strong className="text-cockpit-text">{data.overview.lastUpdated ? data.overview.lastUpdated.split(' ')[0] : '—'}</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-cockpit-dim" />
                <span>Interviewer: <strong className="text-cockpit-text">{data.interviewerName}</strong></span>
              </div>
              <div className="flex items-center gap-2 col-span-2">
                <Clock className="h-4 w-4 text-cockpit-dim" />
                <span>Duration: <strong className="text-cockpit-text">{formatTimer(data.sessionDuration)}</strong></span>
              </div>
            </div>
          </div>

          {/* Overall Fit Score Band Display */}
          <div className="flex flex-col items-center justify-center shrink-0 border border-cockpit-border-subtle rounded-xl bg-cockpit-bg p-4 w-36 text-center select-none shadow">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-cockpit-label">Overall Fit Band</span>
            <span className={`text-xl font-bold mt-1.5 ${scoreColor(data.overview.overallFitScore)}`}>
              {scoreBand(data.overview.overallFitScore)}
            </span>
            <span className="text-[10px] text-cockpit-dim mt-1 font-mono tracking-wide">
              {scoreToRange(data.overview.overallFitScore)} (AI Heuristic)
            </span>
          </div>
        </div>

        {/* Narrative AI Summary (Phase 7 - Stored) */}
        <div className="mt-6 rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-cockpit-label">AI Summary (Stored Report)</span>
          {summaryGenerating ? (
            <div className="mt-3 flex flex-col gap-2 text-xs text-primary-400 font-medium">
              <div className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Generating narrative summary ({generatingProgress}%)...</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-cockpit-surface-raised overflow-hidden">
                <div className="h-full bg-primary-600 transition-all duration-300" style={{ width: `${generatingProgress}%` }} />
              </div>
            </div>
          ) : (
            <p className="mt-2 text-xs leading-relaxed text-cockpit-text-muted">
              {data.aiSummary}
            </p>
          )}
        </div>

        {/* Quick-Scan Competency Rollup Bar Grid */}
        <div className="mt-6 border-t border-cockpit-border-subtle pt-6">
          <span className="text-[10px] font-bold uppercase tracking-wider text-cockpit-label">Competency Rollover Matrix</span>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
            {categoryEntries.map(([cat, catSkills]) => {
              if (catSkills.length < 2) {
                return (
                  <div key={cat} className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-3 flex justify-between items-center text-xs">
                    <span className="font-semibold text-cockpit-text-muted truncate max-w-[120px]">{cat}</span>
                    <span className="text-cockpit-dim italic">Insuf. Data</span>
                  </div>
                );
              }
              const covered = catSkills.filter((sk) => skillStatusMap.get(sk.toLowerCase()) === 'covered').length;
              const partial = catSkills.filter((sk) => skillStatusMap.get(sk.toLowerCase()) === 'partial').length;
              const pct = Math.round(((covered + partial * 0.5) / catSkills.length) * 100);
              const barColor = pct >= 75 ? 'bg-success' : pct >= 45 ? 'bg-warning' : 'bg-error';
              return (
                <div key={cat} className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-3 space-y-1">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-cockpit-text-muted truncate max-w-[140px]" title={cat}>{cat}</span>
                    <span className="font-bold text-cockpit-text">{pct}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-cockpit-border-subtle overflow-hidden">
                    <div className={`h-full rounded-full transition-all duration-500 ${barColor}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* MIDDLE SECTION — METRIC DEEP-DIVE TABS */}
      <div className="mt-8 rounded-xl border border-cockpit-border-subtle bg-cockpit-surface overflow-hidden">
        {/* Tab Headers */}
        <div className="flex flex-wrap border-b border-cockpit-border-subtle bg-cockpit-bg/50 select-none">
          {[
            { id: 'jd_fit', label: 'JD-Fit' },
            { id: 'linguistic', label: 'Linguistic' },
            { id: 'vocal', label: 'Vocal Analysis' },
            { id: 'visual', label: 'Visual Analysis' },
            { id: 'composite', label: 'Composites' },
            { id: 'language_signals', label: 'OCEAN Signals' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-5 py-3 text-xs font-semibold tracking-wide border-b-2 transition-all ${
                activeTab === tab.id
                  ? 'border-primary-500 text-primary-400 bg-cockpit-surface'
                  : 'border-transparent text-cockpit-text-muted hover:text-cockpit-text hover:bg-cockpit-bg/25'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Contents */}
        <div className="p-6">
          {/* TAB 1: JD-FIT */}
          {activeTab === 'jd_fit' && (
            <div className="space-y-6">
              <div className="flex flex-wrap gap-8 items-center border-b border-cockpit-border-subtle pb-4">
                <GaugeCircle value={data.jdFit.skillMatchPercentage} label="Skill Match" size={76} />
                <GaugeCircle value={data.jdFit.jdRelevanceCurrent} label="Final JD Relevance" size={76} />
                <GaugeCircle value={data.jdFit.jdRelevanceAverage} label="Average Relevance" size={76} />
                <div className="ml-auto flex items-center gap-2 text-[10px] text-cockpit-dim">
                  <span className="inline-flex items-center gap-1.5 rounded bg-secondary-500/10 px-2.5 py-1 text-secondary-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-secondary-500 animate-pulse" />
                    Embedding Match Mode
                  </span>
                </div>
              </div>

              {/* Skill Checklist */}
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-cockpit-label">Skill Coverage Checklist</span>
                <div className="mt-3 flex flex-wrap gap-2">
                  {data.jdFit.skillCoverage.map((sk) => (
                    <span
                      key={sk.skill}
                      className={`inline-flex items-center gap-1.5 rounded border px-3 py-1 text-xs font-medium ${
                        sk.status === 'covered'
                          ? 'border-success/20 bg-success/10 text-success'
                          : sk.status === 'partial'
                          ? 'border-warning/20 bg-warning/10 text-warning'
                          : 'border-cockpit-border-subtle bg-cockpit-bg text-cockpit-dim'
                      }`}
                    >
                      {sk.status === 'covered' ? <Check className="h-3 w-3" /> : sk.status === 'partial' ? <Minus className="h-3 w-3" /> : <Circle className="h-2 w-2" />}
                      {sk.skill}
                    </span>
                  ))}
                </div>
              </div>

              {/* Responsibilities & Domain Knowledge */}
              <div className="grid gap-6 sm:grid-cols-2">
                <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-4 space-y-4">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-cockpit-label block">Responsibilities Coverage</span>
                  <ProgressBar value={data.jdFit.responsibilityCoverage.addressed} max={data.jdFit.responsibilityCoverage.total} label="Key Duties Substantiated" />
                  <p className="text-[10px] text-cockpit-dim leading-relaxed">
                    Evaluated how many core responsibilities from the job description were addressed in candidate responses with specific supporting evidence.
                  </p>
                </div>
                
                <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-4 space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-cockpit-label block">Domain Knowledge Depth</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold font-mono text-cockpit-text">{data.jdFit.domainKnowledgeDepthAverage ?? '—'}</span>
                    <span className="text-xs text-cockpit-dim">/ 100</span>
                  </div>
                  <p className="text-[10px] text-cockpit-dim leading-relaxed">
                    Measures deep technical domain mastery based on terminology density and analytical depth of answers relative to seniority levels.
                  </p>
                </div>
              </div>

              {/* Values Alignment */}
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-cockpit-label">Culture Values Alignment</span>
                <div className="mt-3 space-y-2">
                  {data.jdFit.cultureValuesCoverage?.map((val) => (
                    <div key={val.phrase} className="flex items-center justify-between rounded-lg border border-cockpit-border-subtle bg-cockpit-bg px-3 py-2 text-xs">
                      <span className="text-cockpit-text-muted font-medium capitalize">{val.phrase}</span>
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold text-[10px] ${
                        val.status === 'covered'
                          ? 'bg-success/10 text-success'
                          : val.status === 'partial'
                          ? 'bg-warning/10 text-warning'
                          : 'bg-cockpit-surface-raised text-cockpit-dim'
                      }`}>
                        {val.status === 'covered' ? 'Substantiated' : val.status === 'partial' ? 'Partial Evidence' : 'No Evidence'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: LINGUISTIC */}
          {activeTab === 'linguistic' && (
            <div className="space-y-6">
              {/* Check incomplete state */}
              {data.linguistic.logicalCoherence === null ? (
                <div className="py-8 text-center text-xs text-cockpit-dim italic">
                  Data unavailable for this session segment
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-3">
                      <span className="text-[10px] font-medium tracking-wide uppercase text-cockpit-label">Logical Coherence</span>
                      <p className="text-2xl font-bold font-mono text-cockpit-text mt-1">{data.linguistic.logicalCoherence}</p>
                    </div>
                    <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-3">
                      <span className="text-[10px] font-medium tracking-wide uppercase text-cockpit-label">Specificity Index</span>
                      <p className="text-2xl font-bold font-mono text-cockpit-text mt-1">{data.linguistic.specificityIndex}</p>
                    </div>
                    <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-3">
                      <span className="text-[10px] font-medium tracking-wide uppercase text-cockpit-label">Grammar Score</span>
                      <p className="text-2xl font-bold font-mono text-cockpit-text mt-1">{data.linguistic.grammarScore}</p>
                    </div>
                    <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-3">
                      <span className="text-[10px] font-medium tracking-wide uppercase text-cockpit-label">Lexical Diversity</span>
                      <p className="text-2xl font-bold font-mono text-cockpit-text mt-1">{Math.round((data.linguistic.lexicalDiversity ?? 0) * 100)}%</p>
                      <p className="text-[9px] text-cockpit-dim mt-0.5">{data.linguistic.lexicalDiversityLabel}</p>
                    </div>
                    <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-3">
                      <span className="text-[10px] font-medium tracking-wide uppercase text-cockpit-label">On-Topic Relevance</span>
                      <p className="text-2xl font-bold font-mono text-cockpit-text mt-1">{Math.round((data.linguistic.onTopicRatio ?? 0) * 100)}%</p>
                    </div>
                    <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-3">
                      <span className="text-[10px] font-medium tracking-wide uppercase text-cockpit-label">Jargon Appropriateness</span>
                      <p className="text-2xl font-bold font-mono text-cockpit-text mt-1">{data.linguistic.jargonScore}</p>
                    </div>
                  </div>

                  {/* Work Quotient Sub-metrics */}
                  <div className="border-t border-cockpit-border-subtle pt-6">
                    <span className="text-xs font-semibold uppercase tracking-wider text-cockpit-label">Work Style Quotients</span>
                    <div className="mt-3 grid grid-cols-3 gap-3">
                      <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-3 text-center">
                        <span className="text-[10px] text-cockpit-dim uppercase tracking-wider">Ownership Mindset</span>
                        <p className="text-lg font-bold font-mono text-cockpit-text mt-1">{data.linguistic.ownershipScore}%</p>
                      </div>
                      <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-3 text-center">
                        <span className="text-[10px] text-cockpit-dim uppercase tracking-wider">Follow-Through</span>
                        <p className="text-lg font-bold font-mono text-cockpit-text mt-1">{data.linguistic.followThroughScore}%</p>
                      </div>
                      <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-3 text-center">
                        <span className="text-[10px] text-cockpit-dim uppercase tracking-wider">STAR Result</span>
                        <p className="text-lg font-bold font-mono text-cockpit-text mt-1">
                          {data.linguistic.starResultQuantified ? 'Quantified' : 'Unquantified'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Hedging vs Assertive Bar */}
                  {data.linguistic.hedgingAssertiveRatio && (
                    <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-4">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-cockpit-label block mb-2">Hedging vs Assertive Language Density</span>
                      <div className="flex items-center gap-2">
                        <span className="w-12 text-right text-[11px] font-mono text-warning">{data.linguistic.hedgingAssertiveRatio.hedging}%</span>
                        <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-cockpit-border-subtle">
                          <div className="absolute left-0 top-0 h-full rounded-full bg-warning" style={{ width: `${data.linguistic.hedgingAssertiveRatio.hedging}%` }} />
                          <div className="absolute right-0 top-0 h-full rounded-full bg-primary-500" style={{ width: `${data.linguistic.hedgingAssertiveRatio.assertive}%` }} />
                        </div>
                        <span className="w-12 text-left text-[11px] font-mono text-primary-400">{data.linguistic.hedgingAssertiveRatio.assertive}%</span>
                      </div>
                      <div className="mt-1.5 flex justify-between text-[9px] text-cockpit-dim">
                        <span>Hedging Phrases (e.g. "I think", "maybe", "usually")</span>
                        <span>Assertive Statements (e.g. "I led", "we built", "we resolved")</span>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB 3: VOCAL ANALYSIS */}
          {activeTab === 'vocal' && (
            <div className="space-y-6">
              {/* Check completeness / mock data availability */}
              {data.vocal.speechRateWPM === null ? (
                <div className="py-8 text-center text-xs text-cockpit-dim italic">
                  Data unavailable for this session segment
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-3">
                      <span className="text-[10px] font-medium tracking-wide uppercase text-cockpit-label">Speech Rate</span>
                      <p className="text-2xl font-bold font-mono text-cockpit-text mt-1">{data.vocal.speechRateWPM} WPM</p>
                    </div>
                    <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-3">
                      <span className="text-[10px] font-medium tracking-wide uppercase text-cockpit-label">Filler Words</span>
                      <p className="text-2xl font-bold font-mono text-cockpit-text mt-1">{data.vocal.fillerWordCount}</p>
                      <p className="text-[9px] text-cockpit-dim mt-0.5">({data.vocal.fillerWordRate?.toFixed(1)}/min)</p>
                    </div>
                    <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-3">
                      <span className="text-[10px] font-medium tracking-wide uppercase text-cockpit-label">Vocal Stress</span>
                      <p className="text-2xl font-bold font-mono text-cockpit-text mt-1 uppercase text-warning">{data.vocal.vocalStress}</p>
                    </div>
                    <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-3">
                      <span className="text-[10px] font-medium tracking-wide uppercase text-cockpit-label">Response Latency</span>
                      <p className="text-2xl font-bold font-mono text-cockpit-text mt-1">{data.vocal.responseLatency?.toFixed(1)}s</p>
                    </div>
                  </div>

                  {/* Speech rate static sparkline chart */}
                  {data.vocal.speechRateHistory.length > 0 && (
                    <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-4">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-cockpit-label block mb-3">Speech Rate History (Static Sparkline)</span>
                      <div className="h-16 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={data.vocal.speechRateHistory}>
                            <XAxis dataKey="time" hide />
                            <YAxis hide domain={['dataMin - 10', 'dataMax + 10']} />
                            <Tooltip 
                              contentStyle={{ background: '#192233', border: '1px solid #243049', borderRadius: 4, fontSize: 10, color: '#e8edf3' }}
                              labelFormatter={(label) => `Time: ${label}`}
                            />
                            <Line type="monotone" dataKey="wpm" stroke="var(--color-primary-500)" strokeWidth={1.5} dot={false} activeDot={{ r: 4 }} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  {/* Mock Audio Playback Controls */}
                  <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => setIsPlayingAudio(!isPlayingAudio)}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-600 text-white hover:bg-primary-700 active:scale-95 transition-all"
                        aria-label={isPlayingAudio ? 'Pause session audio' : 'Play session audio'}
                      >
                        {isPlayingAudio ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 ml-0.5" />}
                      </button>
                      <div>
                        <p className="text-xs font-semibold text-cockpit-text">Candidate Audio Playback</p>
                        <p className="text-[10px] text-cockpit-dim mt-0.5">Session recorded under candidates active consent terms.</p>
                      </div>
                    </div>

                    {/* Progress slider bar */}
                    <div className="flex-1 max-w-sm hidden sm:flex items-center gap-3">
                      <span className="text-[10px] font-mono text-cockpit-dim">12:35</span>
                      <div className="relative h-1 flex-1 rounded-full bg-cockpit-border-subtle cursor-pointer">
                        <div className="absolute left-0 top-0 h-full rounded-full bg-primary-500" style={{ width: `${audioProgress}%` }} />
                        <div className="absolute top-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full bg-primary-400 border border-cockpit-surface shadow" style={{ left: `${audioProgress}%` }} />
                      </div>
                      <span className="text-[10px] font-mono text-cockpit-dim">45:00</span>
                    </div>

                    <Volume2 className="h-4 w-4 text-cockpit-dim hidden sm:block" />
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 4: VISUAL ANALYSIS */}
          {activeTab === 'visual' && (
            <div className="space-y-6">
              {/* Consent Gate check */}
              {!data.consentSettings.visualAnalysis ? (
                <div className="flex flex-col items-center justify-center py-12 text-center border border-dashed border-cockpit-border-subtle rounded-lg bg-cockpit-bg p-6">
                  <EyeOff className="h-10 w-10 text-error/60 mb-3" />
                  <p className="text-sm font-semibold text-cockpit-text">Visual analysis disabled — not consented</p>
                  <p className="mt-1 text-xs text-cockpit-dim max-w-md">
                    Candidate Sarah explicitly opted out of visual and facial analysis settings during the setup phase. No video track telemetry has been processed or saved.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap gap-8 items-center border-b border-cockpit-border-subtle pb-4">
                    <GaugeCircle value={data.visual.engagementScore} label="Engagement Score" size={76} />
                    <GaugeCircle value={data.visual.eyeContactPercentage} label="Eye Contact Ratio" size={76} />
                    <div className="ml-auto text-[10px] text-cockpit-dim font-mono">
                      MediaPipe Telemetry (Local Client Run)
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-3.5 space-y-1">
                      <span className="text-[10px] text-cockpit-dim uppercase tracking-wider block">Blink Rate</span>
                      <p className="text-xl font-bold font-mono text-cockpit-text">{data.visual.blinkRate} / min</p>
                      <p className="text-[10px] text-cockpit-dim">{data.visual.blinkRateContext}</p>
                    </div>

                    <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-3.5 space-y-1">
                      <span className="text-[10px] text-cockpit-dim uppercase tracking-wider block">Smile Frequency</span>
                      <p className="text-xl font-bold font-mono text-cockpit-text">{data.visual.smileFrequency}%</p>
                      <p className="text-[10px] text-cockpit-dim">Vocal articulation positive framing cues</p>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 5: COMPOSITES */}
          {activeTab === 'composite' && (
            <div className="space-y-6">
              {/* Check completeness / mock data availability */}
              {data.composite.indices.length === 0 || data.composite.indices.every(i => i.value === null) ? (
                <div className="py-8 text-center text-xs text-cockpit-dim italic">
                  Data unavailable for this session segment
                </div>
              ) : (
                <>
                  {/* Radar chart visual */}
                  <div className="flex justify-center p-3 border-b border-cockpit-border-subtle pb-4">
                    <RadarChart 
                      values={data.composite.indices.map(i => i.value ?? 0)} 
                      labels={data.composite.indices.map(i => {
                        const shortMap: Record<string, string> = { comm: 'Comm', eq: 'EQ', aq: 'AQ', cq: 'CQ', conf: 'Conf', iq_proxy: 'IQ Proxy' };
                        return shortMap[i.key] ?? i.key.slice(0, 4);
                      })} 
                      size={180} 
                    />
                  </div>

                  {/* Composite Cards list */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    {data.composite.indices.map((idx) => {
                      const range = scoreToRange(idx.value);
                      const colorClass = scoreColor(idx.value);
                      
                      return (
                        <div key={idx.key} className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-4 hover:border-cockpit-border transition-colors">
                          <div className="flex justify-between items-center text-xs">
                            <span className="font-semibold text-cockpit-label uppercase tracking-wider">{idx.label}</span>
                            <div className="group relative">
                              <Info className="h-3.5 w-3.5 text-cockpit-dim cursor-help" />
                              <div className="absolute bottom-full right-0 mb-2 hidden w-48 rounded-lg bg-cockpit-surface-raised border border-cockpit-border px-2 py-1.5 text-[9px] text-cockpit-text shadow-xl group-hover:block z-10">
                                Heuristic composite indices aggregated from primary speech/face logs. Not psychometrically certified.
                              </div>
                            </div>
                          </div>
                          
                          <div className="flex items-baseline gap-2 mt-2">
                            <span className={`text-2xl font-bold font-mono ${colorClass}`}>{range}</span>
                            <span className="text-[10px] text-cockpit-dim uppercase font-semibold">Band Score</span>
                          </div>

                          <p className="text-[10px] text-cockpit-text-muted leading-relaxed mt-2">{idx.interpretation}</p>
                          
                          {idx.contributingInputs && (
                            <p className="text-[9px] text-cockpit-dim italic mt-1.5">
                              Contributing metrics: {idx.contributingInputs.join(', ')}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 6: LANGUAGE SIGNALS (OCEAN-ADJACENT) */}
          {activeTab === 'language_signals' && (
            <div className="space-y-6">
              {/* Persistent explicit framing disclaimer banner */}
              <div className="rounded bg-warning-500/10 border border-warning-500/20 px-3 py-2 text-[10px] leading-relaxed text-warning-400">
                <div className="flex gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-warning-400 mt-0.5" />
                  <div>
                    <span className="font-semibold uppercase text-[9px] tracking-wider block mb-0.5">Ethical Compliance Banner</span>
                    These metrics reflect communication pattern observations in this specific interview only. 
                    This is <strong>NOT</strong> a stable personality assessment or validated psychometric OCEAN profile. 
                    These signals are excluded from the Overall Fit Score and should not be used as hiring decision scorecards.
                  </div>
                </div>
              </div>

              {/* Trait progress bars */}
              {data.personalitySignals.signals.length === 0 ? (
                <div className="py-8 text-center text-xs text-cockpit-dim italic">
                  Data unavailable for this session segment
                </div>
              ) : (
                <div className="space-y-4">
                  {data.personalitySignals.signals.map((signal) => {
                    const isAvailable = signal.value !== null;
                    const barPercent = isAvailable ? signal.value : 0;
                    
                    return (
                      <div key={signal.key} className="space-y-1.5 bg-cockpit-bg border border-cockpit-border-subtle rounded-lg p-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-cockpit-text">{signal.label}</span>
                          <span className={`px-1.5 py-0.2 rounded text-[9px] font-medium uppercase tracking-wider ${
                            !isAvailable 
                              ? 'bg-cockpit-surface-raised text-cockpit-dim' 
                              : signal.color === 'green' 
                                ? 'bg-success/10 text-success' 
                                : signal.color === 'amber' 
                                  ? 'bg-warning-500/10 text-warning-400' 
                                  : 'bg-cockpit-surface-raised text-cockpit-dim'
                          }`}>
                            {isAvailable ? signal.band : 'No Data'}
                          </span>
                        </div>

                        <div className="h-2 w-full rounded-full bg-cockpit-surface-raised overflow-hidden">
                          <div 
                            className={`h-full transition-all duration-500 ${
                              !isAvailable 
                                ? 'bg-cockpit-dim' 
                                : signal.color === 'green' 
                                  ? 'bg-success' 
                                  : signal.color === 'amber' 
                                    ? 'bg-warning-400' 
                                    : 'bg-cockpit-dim'
                            }`}
                            style={{ width: `${barPercent}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[9px] text-cockpit-dim">
                          <span>{signal.description}</span>
                          <span className="italic">
                            *Interview-only patterns
                          </span>
                        </div>
                      </div>
                    );
                  })}

                  {/* Summary paragraph */}
                  {data.personalitySignals.interpretation && (
                    <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-3.5">
                      <h4 className="text-[10px] font-semibold uppercase tracking-wider text-cockpit-label mb-1">
                        Communication Style Summary
                      </h4>
                      <p className="text-[10px] leading-relaxed text-cockpit-text-muted italic">
                        "{data.personalitySignals.interpretation}"
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM SECTION — SUPPORTING DETAILS */}
      <div className="mt-8 grid gap-8 md:grid-cols-2">
        {/* Alerts Log & Reviewer Notes */}
        <div className="space-y-6">
          {/* Alerts Log */}
          <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-6 shadow-sm">
            <span className="text-xs font-bold uppercase tracking-wider text-cockpit-label block mb-3">Session Alerts Log</span>
            {data.alerts.length === 0 ? (
              <p className="text-xs text-cockpit-dim italic">No anomalies triggered during the interview.</p>
            ) : (
              <div className="space-y-2">
                {data.alerts.map((alert) => (
                  <div 
                    key={alert.id} 
                    className={`flex items-start gap-2.5 rounded-lg border border-cockpit-border-subtle p-3 text-xs leading-relaxed ${
                      alert.acknowledged ? 'bg-cockpit-bg/50 opacity-60' : 'bg-cockpit-bg'
                    }`}
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 text-warning" />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] text-cockpit-dim">{alert.timestamp}</span>
                        {alert.acknowledged && (
                          <span className="text-[9px] font-semibold uppercase tracking-wider text-success">
                            Dismissed
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-cockpit-text-muted">{alert.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Reviewer Notes Field */}
          <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-6 shadow-sm space-y-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-cockpit-label block">Reviewer Notes</span>
              <p className="text-[10px] text-cockpit-dim mt-0.5 leading-relaxed">
                Add observations below. These are stored on this session and are visible to others with access to this report.
              </p>
            </div>

            {/* Compliance Note */}
            <div className="rounded bg-primary-500/10 border border-primary-500/20 px-3 py-2 text-[9px] leading-relaxed text-primary-300">
              ⚠️ Note Compliance Policy: Please ensure your notes focus solely on interview performance, competencies, and role-relevant observations. Avoid recording sensitive personal characteristics or non-job-related information. Notes are saved to the shared session record.
            </div>

            <textarea
              value={notes}
              onChange={handleNotesChange}
              placeholder="Enter your observations here..."
              rows={5}
              className="w-full rounded-lg border border-cockpit-border-subtle bg-cockpit-bg px-3 py-2 text-xs text-cockpit-text placeholder-cockpit-dim focus:border-primary-500 focus:outline-none"
            />
            <div className="flex justify-between items-center text-[10px] text-cockpit-dim">
              <span>Auto-saved to localStorage</span>
              <span>Not AI-analyzed or moderated</span>
            </div>
          </div>
        </div>

        {/* Collapsible Transcript */}
        <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-6 shadow-sm">
          <span className="text-xs font-bold uppercase tracking-wider text-cockpit-label block mb-3">Collapsible Session Transcript</span>
          
          <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
            {Object.entries(transcriptGrouped).map(([segment, entries]) => {
              const isExpanded = expandedSegments[segment] !== false; // default expanded
              
              return (
                <div key={segment} className="rounded-lg border border-cockpit-border-subtle overflow-hidden">
                  {/* Segment Header Toggle */}
                  <button
                    onClick={() => toggleSegment(segment)}
                    className="w-full flex items-center justify-between bg-cockpit-bg/50 px-3 py-2.5 text-xs font-bold text-cockpit-text hover:bg-cockpit-bg select-none transition-colors border-b border-cockpit-border-subtle"
                  >
                    <span>{segment} ({entries.length})</span>
                    {isExpanded ? <ChevronUp className="h-4 w-4 text-cockpit-dim" /> : <ChevronDown className="h-4 w-4 text-cockpit-dim" />}
                  </button>

                  {/* Segment Entries */}
                  {isExpanded && (
                    <div className="p-3 space-y-2 bg-cockpit-bg/15 text-xs">
                      {entries.map((entry) => (
                        <div key={entry.id} className="space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[9px] text-cockpit-dim">[{entry.timestamp}]</span>
                            <span className={`font-semibold ${entry.speaker === 'candidate' ? 'text-primary-400' : 'text-cockpit-label'}`}>
                              {entry.speaker === 'candidate' ? data.candidateInfo.name : 'Interviewer'}
                            </span>
                          </div>
                          <p className="text-cockpit-text-muted leading-relaxed pl-1">{entry.text}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      
      {/* Disclaimer Footer */}
      <div className="mt-8 rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-4 text-center">
        <p className="text-[10px] text-cockpit-text-muted">
          <strong>Decision Support Disclaimer:</strong> This review dashboard displays AI-assisted heuristic telemetry extracted during a mock interview session. It is designed to assist evaluation workflows. Hiring decisions must be formed on the basis of human interviews and structured developer assessments.
        </p>
      </div>
    </div>
  );
}

