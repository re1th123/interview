import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Download, Check, Minus, Circle, Loader2,
  ChevronDown, ChevronUp, Share2, Copy, Code2, Search,
} from 'lucide-react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { useSessionStore } from '../stores/sessionStore';
import { useMetricsStore } from '../stores/metricsStore';
import { useCodingStore } from '../stores/codingStore';
import { MOCK_PARSED_JD } from '../utils/mockData';
import {
  isSessionShared,
  setSessionShared,
  getReviewerNotes,
  getSessionData,
} from '../utils/completedSessionsData';
import useAuth from '../hooks/useAuth';
import { getDashboardRoute } from '../utils/authRouting';

import Button from '../components/Button';
import ScoreGauge from '../components/ScoreGauge';
import ScoreBand from '../components/ScoreBand';
import ScoreBar from '../components/ScoreBar';
import Chip from '../components/Chip';
import AlertBanner from '../components/AlertBanner';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function scoreColor(value: number | null): string {
  if (value == null) return 'text-cockpit-dim';
  if (value < 40) return 'text-error';
  if (value < 70) return 'text-warning';
  return 'text-success';
}

const statusIcon = (status: string) => {
  if (status === 'covered') return <Check className="h-3.5 w-3.5 text-success" aria-label="Covered" />;
  if (status === 'partial') return <Minus className="h-3.5 w-3.5 text-warning" aria-label="Partially covered" />;
  return <Circle className="h-3.5 w-3.5 text-cockpit-dim" aria-label="Not yet covered" />;
};

function highlightText(text: string, query: string): React.ReactNode {
  if (!query.trim()) return text;
  const parts = text.split(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
  return parts.map((part, i) =>
    part.toLowerCase() === query.toLowerCase()
      ? <mark key={i} style={{ background: 'rgba(79,70,229,0.3)', borderRadius: '2px', padding: '0 1px' }}>{part}</mark>
      : part
  );
}

// ─── SectionCard ─────────────────────────────────────────────────────────────

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-cockpit-border-subtle bg-cockpit-surface p-6">
      <h2 className="border-b border-cockpit-border-subtle pb-2 mb-6 text-sm font-bold uppercase tracking-widest text-cockpit-text-muted">
        {title}
      </h2>
      {children}
    </section>
  );
}

// ─── MetricRow (for vocal/visual) ────────────────────────────────────────────

function MetricRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-cockpit-border-subtle last:border-0">
      <span className="text-xs font-semibold uppercase tracking-wider text-cockpit-label">{label}</span>
      <span className="text-sm font-semibold font-mono tabular-nums text-cockpit-text">{value}</span>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function Summary() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { role } = useAuth();
  const session = useSessionStore();
  const m = useMetricsStore();
  const jd = session.parsedJD ?? MOCK_PARSED_JD;
  const candidate = session.candidateInfo;
  const coding = useCodingStore();
  const hasCoding = coding.submissions.length > 0 || coding.problem !== null;

  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [isPdfExport, setIsPdfExport] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [transcriptSearch, setTranscriptSearch] = useState('');
  const reportRef = useRef<HTMLDivElement>(null);

  // Sharing & feedback states
  const [shared, setShared] = useState(false);
  const [copied, setCopied] = useState(false);
  const [reviewerNotes, setReviewerNotes] = useState('');

  const compSession = sessionId ? getSessionData(sessionId) : null;

  // Dashboard route for "Back" button
  const dashboardRoute = role ? getDashboardRoute(role) : '/';

  // Load completed session on mount if live store is empty
  useEffect(() => {
    if (sessionId && compSession && !session.sessionId) {
      useSessionStore.setState({
        sessionId,
        parsedJD: compSession.parsedJD,
        candidateInfo: compSession.candidateInfo,
        consentSettings: compSession.consentSettings,
      });
      useMetricsStore.setState({
        overview: compSession.overview,
        jdFit: compSession.jdFit,
        linguistic: compSession.linguistic,
        vocal: compSession.vocal,
        visual: compSession.visual,
        composite: compSession.composite,
        personalitySignals: compSession.personalitySignals,
        alerts: compSession.alerts,
        transcript: compSession.transcript,
        dataLoaded: true,
      });
      setShared(isSessionShared(sessionId));
      setReviewerNotes(getReviewerNotes(sessionId));
    } else if (sessionId) {
      setShared(isSessionShared(sessionId));
      setReviewerNotes(getReviewerNotes(sessionId));
    }
  }, [sessionId, compSession]);

  useEffect(() => {
    if (!sessionId) return;
    if (compSession && compSession.aiSummary) {
      setAiSummary(compSession.aiSummary);
      setSummaryLoading(false);
      return;
    }
    setSummaryLoading(true);
    fetch(`${SUPABASE_URL}/functions/v1/generate-summary`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
      body: JSON.stringify({ sessionId, role: jd.jobTitle, overallScore: m.overview.overallFitScore }),
    })
      .then((res) => res.json())
      .then((data) => { if (data.summary) setAiSummary(data.summary); })
      .catch(() => {})
      .finally(() => setSummaryLoading(false));
  }, [sessionId, jd.jobTitle, m.overview.overallFitScore, compSession]);

  const exportPDF = async () => {
    if (!reportRef.current || exporting) return;
    setExporting(true);
    setIsPdfExport(true);
    // Give React a frame to apply PDF-export render mode
    await new Promise<void>((resolve) => setTimeout(resolve, 100));
    try {
      const canvas = await html2canvas(reportRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#080c14',
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      const ratio = Math.min(pageWidth / imgWidth, pageHeight / imgHeight) * 0.95;
      const scaledWidth = imgWidth * ratio;
      const scaledHeight = imgHeight * ratio;
      const x = (pageWidth - scaledWidth) / 2;
      const y = 10;

      if (scaledHeight > pageHeight - 20) {
        let remainingHeight = scaledHeight;
        let sourceY = 0;
        let pageNum = 1;
        const totalPages = Math.ceil(scaledHeight / (pageHeight - 20));
        const pageUsableHeight = pageHeight - 20;
        while (remainingHeight > 0) {
          if (sourceY > 0) pdf.addPage();
          const chunkHeight = Math.min(remainingHeight, pageUsableHeight);
          pdf.addImage(imgData, 'PNG', x, y, scaledWidth, chunkHeight, undefined, 'FAST', 0);
          // Footer
          pdf.setFontSize(7);
          pdf.setTextColor(100, 116, 139);
          pdf.text(
            `Generated by Interview Assistant — AI-assisted heuristic metrics intended to support, not replace, human interviewer judgment.   Page ${pageNum} of ${totalPages}`,
            pageWidth / 2,
            pageHeight - 4,
            { align: 'center' }
          );
          sourceY += chunkHeight / ratio;
          remainingHeight -= chunkHeight;
          pageNum++;
        }
      } else {
        pdf.addImage(imgData, 'PNG', x, y, scaledWidth, scaledHeight);
        pdf.setFontSize(7);
        pdf.setTextColor(100, 116, 139);
        pdf.text(
          `Generated by Interview Assistant — AI-assisted heuristic metrics intended to support, not replace, human interviewer judgment.   Page 1 of 1`,
          pageWidth / 2,
          pageHeight - 4,
          { align: 'center' }
        );
      }

      const filename = `interview-report-${candidate.name?.replace(/\s+/g, '-').toLowerCase() || sessionId}-${new Date().toISOString().split('T')[0]}.pdf`;
      pdf.save(filename);
    } catch (err) {
      console.error('PDF export failed:', err);
    } finally {
      setIsPdfExport(false);
      setExporting(false);
    }
  };

  // ── Transcript filter ────────────────────────────────────────────────────
  const filteredTranscript = transcriptSearch.trim()
    ? m.transcript.filter((e) =>
        e.text.toLowerCase().includes(transcriptSearch.toLowerCase()) ||
        e.speaker.toLowerCase().includes(transcriptSearch.toLowerCase())
      )
    : m.transcript;

  // ── Session date ─────────────────────────────────────────────────────────
  const sessionDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric',
  });

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">

      {/* ── Page header ─────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6 print:hidden">
        <Button
          variant="ghost"
          onClick={() => navigate(dashboardRoute)}
          className="gap-1.5 text-xs"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Button>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              if (sessionId) {
                const nextShared = !shared;
                setSessionShared(sessionId, nextShared);
                setShared(nextShared);
              }
            }}
            className="gap-1.5 text-xs"
          >
            <Share2 className="h-4 w-4" />
            {shared ? 'Shared' : 'Share'}
          </Button>

          <Button
            variant="secondary"
            onClick={exportPDF}
            disabled={exporting}
            loading={exporting}
            className="gap-1.5 text-xs"
          >
            <Download className="h-4 w-4" />
            {exporting ? 'Exporting…' : 'Export PDF'}
          </Button>
        </div>
      </div>

      <h1 className="text-3xl font-bold text-cockpit-text mb-8 tracking-tight">
        Interview Report
      </h1>

      {/* ── Capturable report ───────────────────────────────────────────── */}
      <div ref={reportRef} className="space-y-8">

        {/* PDF print header — only shown during export */}
        {isPdfExport && (
          <div
            style={{
              background: '#080c14',
              borderBottom: '1px solid #131b2e',
              padding: '12px 16px',
              marginBottom: '8px',
              color: '#94a3b8',
              fontSize: '11px',
              lineHeight: 1.6,
            }}
          >
            <div style={{ fontWeight: 700, color: '#f8fafc', fontSize: '13px' }}>
              Interview Assistant — Confidential Report
            </div>
            <div>
              Candidate: {candidate.name || 'Unknown'} &nbsp;|&nbsp; Role: {jd.jobTitle || 'N/A'} &nbsp;|&nbsp; Date: {sessionDate}
            </div>
          </div>
        )}

        {/* ── Report hero card ─────────────────────────────────────────── */}
        <div className="rounded-2xl border border-cockpit-border-subtle bg-cockpit-surface p-6 md:p-8">
          <div className="flex flex-wrap items-start gap-6">
            {/* Candidate info */}
            <div className="flex-1 min-w-0">
              <h2 className="text-2xl font-bold text-cockpit-text truncate">
                {candidate.name || 'Candidate'}
              </h2>
              <p className="text-sm text-cockpit-dim mt-0.5">
                {candidate.roleApplyingFor || jd.jobTitle || 'Role not specified'}
              </p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                <span className="text-[11px] text-cockpit-dim font-mono">{sessionDate}</span>
                {sessionId && (
                  <span className="text-[11px] text-cockpit-dim font-mono">ID: {sessionId}</span>
                )}
                {candidate.email && (
                  <span className="text-[11px] text-cockpit-dim">{candidate.email}</span>
                )}
              </div>
            </div>

            {/* Overall score */}
            <div className="flex flex-col items-center gap-2 shrink-0">
              {isPdfExport ? (
                <div className="flex flex-col items-center gap-1">
                  <span className={`text-4xl font-bold font-mono tabular-nums ${scoreColor(m.overview.overallFitScore)}`}>
                    {m.overview.overallFitScore ?? '—'}
                  </span>
                  <span className="text-xs text-cockpit-label uppercase tracking-wider">Overall Fit</span>
                </div>
              ) : (
                <ScoreGauge
                  value={m.overview.overallFitScore}
                  size={96}
                  strokeWidth={8}
                  label="Overall Fit"
                />
              )}
              <ScoreBand value={m.overview.overallFitScore} />
            </div>
          </div>

          {/* AI Summary */}
          <div className="relative mt-6 rounded-xl border border-cockpit-border-subtle bg-cockpit-bg p-4 overflow-hidden">
            <span
              className="absolute -top-2 left-2 text-6xl font-serif leading-none select-none"
              style={{ color: 'rgba(79,70,229,0.2)' }}
            >
              &ldquo;
            </span>
            <div className="relative z-10 pl-4">
              {summaryLoading ? (
                <div className="flex items-center gap-2 text-sm text-cockpit-dim py-2">
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                  Generating AI summary…
                </div>
              ) : (
                <p className="text-sm leading-relaxed text-cockpit-text-muted">
                  {aiSummary || 'AI summary not available for this session.'}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* ── Hiring Manager Sharing ───────────────────────────────────── */}
        <div className="rounded-2xl border border-cockpit-border-subtle bg-cockpit-surface p-6 print:hidden">
          <h2 className="border-b border-cockpit-border-subtle pb-2 mb-6 text-sm font-bold uppercase tracking-widest text-cockpit-text-muted flex items-center gap-2">
            <Share2 className="h-3.5 w-3.5 text-primary-400" />
            Hiring Manager Review
          </h2>

          <div className="flex flex-wrap items-center justify-between gap-4 bg-cockpit-bg border border-cockpit-border-subtle rounded-xl p-4">
            <div>
              <p className="text-sm font-semibold text-cockpit-text">Enable Review Link</p>
              <p className="text-xs text-cockpit-dim mt-0.5">
                Allows users with the Hiring Manager role to view this session asynchronously.
              </p>
            </div>
            {/* Toggle switch */}
            <button
              role="switch"
              aria-checked={shared}
              onClick={() => {
                if (sessionId) {
                  const nextShared = !shared;
                  setSessionShared(sessionId, nextShared);
                  setShared(nextShared);
                }
              }}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-primary-500 ${
                shared ? 'bg-primary-600' : 'bg-cockpit-surface-raised'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-lg ring-0 transition-transform duration-200 ${
                  shared ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {shared && sessionId && (
            <div className="mt-4 flex gap-2">
              <input
                type="text"
                readOnly
                value={`${window.location.origin}/review/${sessionId}`}
                className="flex-1 rounded-lg border border-cockpit-border-subtle bg-cockpit-bg px-3 py-2 font-mono text-xs text-cockpit-dim select-all focus:outline-none"
              />
              <button
                onClick={() => {
                  navigator.clipboard.writeText(`${window.location.origin}/review/${sessionId}`);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary-600 px-4 py-2 text-xs font-semibold text-white hover:bg-primary-700 transition-colors"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied!' : 'Copy Link'}
              </button>
            </div>
          )}

          {reviewerNotes && (
            <div className="mt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-cockpit-label mb-2">
                Reviewer Notes
              </h3>
              <div className="rounded-xl bg-primary-500/5 border border-primary-500/10 p-3 italic text-xs leading-relaxed text-cockpit-text-muted">
                &ldquo;{reviewerNotes}&rdquo;
              </div>
            </div>
          )}
        </div>

        {/* ── JD-Fit ──────────────────────────────────────────────────── */}
        <SectionCard title="JD-Fit Metrics">
          <div className="flex flex-wrap justify-center gap-8 mb-6">
            {isPdfExport ? (
              <>
                {[
                  { label: 'Skill Match', value: m.jdFit.skillMatchPercentage },
                  { label: 'Final Relevance', value: m.jdFit.jdRelevanceCurrent },
                  { label: 'Avg Relevance', value: m.jdFit.jdRelevanceAverage },
                ].map(({ label, value }) => (
                  <div key={label} className="flex flex-col items-center gap-1">
                    <span className={`text-3xl font-bold font-mono tabular-nums ${scoreColor(value)}`}>{value ?? '—'}</span>
                    <span className="text-[10px] uppercase tracking-wider text-cockpit-label">{label}</span>
                  </div>
                ))}
              </>
            ) : (
              <>
                <ScoreGauge value={m.jdFit.skillMatchPercentage} size={80} strokeWidth={7} label="Skill Match" />
                <ScoreGauge value={m.jdFit.jdRelevanceCurrent} size={80} strokeWidth={7} label="Final Relevance" />
                <ScoreGauge value={m.jdFit.jdRelevanceAverage} size={80} strokeWidth={7} label="Avg Relevance" />
              </>
            )}
          </div>

          {/* Skill Coverage */}
          <div className="mb-4">
            <h3 className="text-[10px] font-bold uppercase tracking-widest text-cockpit-label mb-2">
              Skill Coverage
            </h3>
            <div className="flex flex-wrap gap-2">
              {m.jdFit.skillCoverage.length > 0
                ? m.jdFit.skillCoverage.map((s) => (
                    <Chip
                      key={s.skill}
                      label={s.skill}
                      variant={s.status === 'covered' ? 'success' : s.status === 'partial' ? 'warning' : 'neutral'}
                      icon={s.status === 'covered' ? Check : s.status === 'partial' ? Minus : Circle}
                    />
                  ))
                : <p className="text-sm italic text-cockpit-dim">No skills extracted.</p>}
            </div>
          </div>

          {/* Responsibility Coverage */}
          <div className="mb-4">
            <ScoreBar
              value={m.jdFit.responsibilityCoverage.addressed}
              max={m.jdFit.responsibilityCoverage.total || 1}
              label="Responsibility Coverage"
              showFraction
              colorClass="bg-primary-500"
            />
          </div>

          {/* Experience Alignment */}
          <div>
            <h3 className="text-[10px] font-bold uppercase tracking-widest text-cockpit-label mb-2">
              Experience Alignment
            </h3>
            <Chip
              label={
                m.jdFit.experienceAlignment === 'matched' ? 'Match' :
                m.jdFit.experienceAlignment === 'under' ? 'Under' :
                m.jdFit.experienceAlignment === 'over' ? 'Over' : '—'
              }
              variant={
                m.jdFit.experienceAlignment === 'matched' ? 'success' :
                m.jdFit.experienceAlignment === 'under' ? 'warning' : 'primary'
              }
            />
          </div>
        </SectionCard>

        {/* ── Linguistic ──────────────────────────────────────────────── */}
        <SectionCard title="Linguistic Metrics">
          <div className="flex flex-wrap justify-center gap-8 mb-6">
            {isPdfExport ? (
              <>
                {[
                  { label: 'Lexical Diversity', value: m.linguistic.lexicalDiversity != null ? m.linguistic.lexicalDiversity * 100 : null },
                  { label: 'Logical Coherence', value: m.linguistic.logicalCoherence },
                  { label: 'Specificity', value: m.linguistic.specificityIndex },
                ].map(({ label, value }) => (
                  <div key={label} className="flex flex-col items-center gap-1">
                    <span className={`text-3xl font-bold font-mono tabular-nums ${scoreColor(value)}`}>{value != null ? Math.round(value) : '—'}</span>
                    <span className="text-[10px] uppercase tracking-wider text-cockpit-label">{label}</span>
                  </div>
                ))}
              </>
            ) : (
              <>
                <ScoreGauge
                  value={m.linguistic.lexicalDiversity != null ? m.linguistic.lexicalDiversity * 100 : null}
                  size={64}
                  label="Lexical Diversity"
                />
                <ScoreGauge value={m.linguistic.logicalCoherence} size={64} label="Logical Coherence" />
                <ScoreGauge value={m.linguistic.specificityIndex} size={64} label="Specificity" />
              </>
            )}
          </div>

          {/* Hedging vs Assertive split bar */}
          {m.linguistic.hedgingAssertiveRatio && (
            <div className="mb-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-bold uppercase tracking-widest text-cockpit-label">
                  Hedging vs Assertive
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-14 text-right text-xs font-mono text-warning">
                  {m.linguistic.hedgingAssertiveRatio.hedging}%
                </span>
                <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-cockpit-surface-raised">
                  <div
                    className="absolute left-0 top-0 h-full rounded-l-full bg-warning"
                    style={{ width: `${m.linguistic.hedgingAssertiveRatio.hedging}%` }}
                  />
                  <div
                    className="absolute right-0 top-0 h-full rounded-r-full bg-primary-500"
                    style={{ width: `${m.linguistic.hedgingAssertiveRatio.assertive}%` }}
                  />
                </div>
                <span className="w-14 text-xs font-mono text-primary-400">
                  {m.linguistic.hedgingAssertiveRatio.assertive}%
                </span>
              </div>
              <div className="flex justify-between mt-1 px-14">
                <span className="text-[9px] text-cockpit-dim">Hedging</span>
                <span className="text-[9px] text-cockpit-dim">Assertive</span>
              </div>
            </div>
          )}

          {/* On-topic ratio */}
          <div className="flex items-baseline gap-3 mt-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-cockpit-label">
              On-topic Ratio
            </span>
            <span className="text-2xl font-bold font-mono tabular-nums text-cockpit-text">
              {m.linguistic.onTopicRatio != null
                ? `${Math.round(m.linguistic.onTopicRatio * 100)}%`
                : '—'}
            </span>
          </div>
        </SectionCard>

        {/* ── Vocal ───────────────────────────────────────────────────── */}
        <SectionCard title="Vocal Metrics">
          {!session.consentSettings.aiAnalysis ? (
            <AlertBanner
              severity="info"
              message="Audio analysis was not consented for this session."
            />
          ) : (
            <div className="space-y-0 divide-y divide-cockpit-border-subtle">
              <MetricRow
                label="Speech Rate"
                value={`${m.vocal.speechRateWPM ?? '—'} WPM`}
              />
              <MetricRow
                label="Filler Words"
                value={`${m.vocal.fillerWordCount ?? '—'} (${m.vocal.fillerWordRate?.toFixed(1) ?? '—'}/min)`}
              />
              <MetricRow
                label="Pause Frequency"
                value={m.vocal.pauseFrequency ?? '—'}
              />
              <MetricRow
                label="Avg Pause Duration"
                value={m.vocal.pauseDuration != null ? `${m.vocal.pauseDuration.toFixed(1)}s` : '—'}
              />
              <MetricRow
                label="Response Latency"
                value={m.vocal.responseLatency != null ? `${m.vocal.responseLatency.toFixed(1)}s` : '—'}
              />
              <div className="flex items-center justify-between py-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-cockpit-label">Vocal Stress</span>
                {m.vocal.vocalStress ? (
                  <Chip
                    label={m.vocal.vocalStress.charAt(0).toUpperCase() + m.vocal.vocalStress.slice(1)}
                    variant={
                      m.vocal.vocalStress === 'low' ? 'success' :
                      m.vocal.vocalStress === 'medium' ? 'warning' : 'danger'
                    }
                  />
                ) : (
                  <span className="text-cockpit-dim text-sm font-mono">—</span>
                )}
              </div>
            </div>
          )}
        </SectionCard>

        {/* ── Visual ──────────────────────────────────────────────────── */}
        <SectionCard title="Visual Metrics">
          {!session.consentSettings.visualAnalysis ? (
            <AlertBanner
              severity="info"
              message="Visual analysis was not consented for this session."
            />
          ) : (
            <div className="divide-y divide-cockpit-border-subtle">
              <MetricRow
                label="Eye Contact"
                value={m.visual.eyeContactPercentage != null ? `${m.visual.eyeContactPercentage}%` : '—'}
              />
              <MetricRow
                label="Engagement Score"
                value={m.visual.engagementScore ?? '—'}
              />
            </div>
          )}
        </SectionCard>

        {/* ── Composite Quotients ──────────────────────────────────────── */}
        <SectionCard title="Composite Quotients">
          {m.composite.indices.length === 0 ? (
            <p className="text-sm italic text-cockpit-dim">No composite scores available.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {m.composite.indices.map((idx) => (
                <div
                  key={idx.key}
                  className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface-raised p-4"
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-cockpit-label mb-1">
                    {idx.label}
                  </div>
                  {isPdfExport ? (
                    <span className={`block text-2xl font-bold font-mono tabular-nums ${scoreColor(idx.value)}`}>
                      {idx.value ?? '—'}
                    </span>
                  ) : (
                    <ScoreBand value={idx.value} className="mb-1" />
                  )}
                  <div className={`mt-1 text-xl font-bold font-mono tabular-nums ${scoreColor(idx.value)}`}>
                    {idx.value ?? '—'}
                  </div>
                  {idx.interpretation && (
                    <p className="mt-1.5 text-[10px] leading-tight text-cockpit-dim">
                      {idx.interpretation}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* PDF-only disclaimers */}
          {isPdfExport && (
            <div
              style={{
                marginTop: '16px',
                padding: '10px',
                borderTop: '1px solid #131b2e',
                fontSize: '9px',
                color: '#475569',
                lineHeight: 1.6,
              }}
            >
              <p>
                <strong>Footnote 1: IQ Proxy</strong> — This metric reflects analytical reasoning patterns observed during the interview only.
                It is not a validated psychometric intelligence test and should not be used as a measure of general cognitive ability.
              </p>
              <p style={{ marginTop: '4px' }}>
                <strong>Footnote 2: Language Personality Signals</strong> — These signals represent observable language patterns in this specific
                interview context. They are NOT a stable personality assessment or validated OCEAN psychometric profile.
              </p>
            </div>
          )}
        </SectionCard>

        {/* ── Session Alerts ───────────────────────────────────────────── */}
        <SectionCard title="Session Alerts">
          {m.alerts.length === 0 ? (
            <p className="text-sm italic text-cockpit-dim">No alerts were triggered during this session.</p>
          ) : (
            <div className="space-y-2">
              {m.alerts.map((a) => (
                <div
                  key={a.id}
                  className={`flex items-start gap-3 rounded-xl border border-cockpit-border-subtle bg-cockpit-surface-raised px-4 py-3 text-sm transition-opacity ${
                    a.acknowledged ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="font-mono text-[10px] tabular-nums text-cockpit-dim">{a.timestamp}</span>
                      <Chip
                        label={['vocal_stress','engagement_drop'].includes(a.type) ? 'Critical' : 'Warning'}
                        variant={['vocal_stress','engagement_drop'].includes(a.type) ? 'danger' : 'warning'}
                      />
                      {a.acknowledged && (
                        <Chip label="Acknowledged" variant="success" icon={Check} />
                      )}
                    </div>
                    <p className="text-cockpit-text-muted text-xs leading-relaxed">{a.message}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        {/* ── Full Transcript ──────────────────────────────────────────── */}
        <SectionCard title="Full Transcript">
          {m.transcript.length === 0 ? (
            <p className="text-sm italic text-cockpit-dim">No transcript available.</p>
          ) : (
            <div>
              <button
                onClick={() => setShowTranscript(!showTranscript)}
                className="flex items-center gap-2 text-sm font-medium text-primary-400 hover:text-primary-300 transition-colors mb-4"
              >
                {showTranscript
                  ? <ChevronUp className="h-4 w-4" />
                  : <ChevronDown className="h-4 w-4" />}
                {showTranscript
                  ? 'Collapse transcript'
                  : `Show transcript (${m.transcript.length} entries)`}
              </button>

              {showTranscript && (
                <div>
                  {/* Search */}
                  <div className="relative mb-4">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-cockpit-dim pointer-events-none" />
                    <input
                      type="search"
                      placeholder="Search transcript…"
                      value={transcriptSearch}
                      onChange={(e) => setTranscriptSearch(e.target.value)}
                      className="w-full rounded-lg border border-cockpit-border-subtle bg-cockpit-bg pl-9 pr-3 py-2 text-sm text-cockpit-text placeholder:text-cockpit-dim focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500"
                    />
                  </div>

                  {/* Entries */}
                  <div className="max-h-96 overflow-y-auto space-y-1.5 pr-1">
                    {filteredTranscript.length === 0 ? (
                      <p className="text-sm italic text-cockpit-dim py-2">No entries match your search.</p>
                    ) : (
                      filteredTranscript.map((entry) => (
                        <div
                          key={entry.id}
                          className={`flex gap-3 rounded-lg px-3 py-2.5 text-xs border ${
                            entry.speaker === 'candidate'
                              ? 'bg-cockpit-surface border-cockpit-border-subtle'
                              : 'bg-cockpit-surface-raised border-transparent'
                          }`}
                        >
                          <span className="font-mono text-[10px] tabular-nums text-cockpit-dim whitespace-nowrap mt-0.5 shrink-0">
                            [{entry.timestamp}]
                          </span>
                          <div className="flex-1 min-w-0">
                            <span
                              className={`font-semibold mr-1.5 ${
                                entry.speaker === 'candidate'
                                  ? 'text-secondary-400'
                                  : 'text-primary-400'
                              }`}
                            >
                              {entry.speaker === 'candidate' ? 'Candidate' : 'Interviewer'}:
                            </span>
                            <span className="text-cockpit-text-muted leading-relaxed">
                              {highlightText(entry.text, transcriptSearch)}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </SectionCard>

        {/* ── Coding Round ─────────────────────────────────────────────── */}
        {hasCoding && (
          <SectionCard title="Coding Round">
            <div className="space-y-5">
              {coding.problem && (
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-500/10 border border-primary-500/20 shrink-0">
                    <Code2 className="h-4 w-4 text-primary-400" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-sm font-semibold text-cockpit-text">
                        {coding.problem.title}
                      </span>
                      <Chip
                        label={coding.problem.difficulty}
                        variant={
                          coding.problem.difficulty === 'easy' ? 'success' :
                          coding.problem.difficulty === 'medium' ? 'warning' : 'danger'
                        }
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-cockpit-text-muted">
                      <span>{coding.submissions.length} run{coding.submissions.length !== 1 ? 's' : ''}</span>
                      {coding.submissions.length > 0 && (
                        <span className={
                          coding.submissions.some((s) => s.executionResult?.exitCode === 0)
                            ? 'text-success'
                            : 'text-error'
                        }>
                          {coding.submissions.filter((s) => s.executionResult?.exitCode === 0).length} passing
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Analysis scores */}
              {coding.analysis.overallScore !== null && (
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: 'Correctness', value: coding.analysis.correctness },
                    { label: 'Code Quality', value: coding.analysis.codeQuality },
                    { label: 'Overall', value: coding.analysis.overallScore },
                  ].map(({ label, value }) => (
                    <div
                      key={label}
                      className="rounded-xl border border-cockpit-border-subtle bg-cockpit-bg p-4 text-center"
                    >
                      <span
                        className={`block text-2xl font-bold tabular-nums ${
                          value === null ? 'text-cockpit-dim' :
                          value >= 75 ? 'text-success' :
                          value >= 50 ? 'text-warning' : 'text-error'
                        }`}
                      >
                        {value ?? '—'}
                      </span>
                      <span className="text-[10px] text-cockpit-label mt-0.5 block">{label}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Test results chips */}
              {coding.submissions.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {coding.submissions.map((sub, i) => (
                    <Chip
                      key={i}
                      label={`Run ${i + 1}: ${sub.executionResult?.exitCode === 0 ? 'Pass' : 'Fail'}`}
                      variant={sub.executionResult?.exitCode === 0 ? 'success' : 'danger'}
                    />
                  ))}
                </div>
              )}

              {(coding.analysis.timeComplexity || coding.analysis.spaceComplexity) && (
                <div className="flex flex-wrap items-center gap-4 text-xs text-cockpit-text-muted">
                  {coding.analysis.timeComplexity && (
                    <span>
                      Time: <span className="font-mono text-cockpit-text">{coding.analysis.timeComplexity}</span>
                    </span>
                  )}
                  {coding.analysis.spaceComplexity && (
                    <span>
                      Space: <span className="font-mono text-cockpit-text">{coding.analysis.spaceComplexity}</span>
                    </span>
                  )}
                </div>
              )}

              {coding.analysis.analysisText && (
                <p className="text-sm text-cockpit-text-muted leading-relaxed">
                  {coding.analysis.analysisText}
                </p>
              )}

              {/* Collapsible code view */}
              {coding.code && (
                <details className="group">
                  <summary className="cursor-pointer list-none">
                    <Button variant="ghost" className="text-xs gap-1.5 px-3 py-1.5" type="button">
                      <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
                      View submitted code
                    </Button>
                  </summary>
                  <pre className="mt-3 max-h-64 overflow-auto rounded-xl border border-cockpit-border-subtle bg-cockpit-bg p-4 text-[11px] font-mono text-cockpit-text-muted whitespace-pre-wrap leading-relaxed">
                    {coding.code}
                  </pre>
                </details>
              )}
            </div>
          </SectionCard>
        )}

        {/* ── Disclaimer footer ────────────────────────────────────────── */}
        <div className="border-t border-cockpit-border-subtle pt-4 text-center space-y-1">
          <p className="text-xs text-cockpit-dim">
            <strong className="text-cockpit-text-muted">Disclaimer:</strong>{' '}
            This report contains AI-assisted heuristic metrics intended to support, not replace, human interviewer judgment.
          </p>
          <p className="text-[10px] text-cockpit-dim">
            Generated on {sessionDate} &nbsp;·&nbsp; Session ID: {sessionId}
          </p>
        </div>
      </div>

      {/* Bottom navigation */}
      <div className="mt-10 flex justify-center print:hidden">
        <Button variant="ghost" onClick={() => navigate(dashboardRoute)} className="gap-2">
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Button>
      </div>
    </div>
  );
}
