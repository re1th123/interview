import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Home,
  Check,
  Minus,
  Circle,
  Clock,
  BookOpen,
  ArrowRight,
  TrendingUp,
  FileText,
  Lock,
  Sparkles,
  Code2,
  ChevronDown,
} from 'lucide-react';
import GaugeCircle from '../components/GaugeCircle';
import ProgressBar from '../components/ProgressBar';
import RadarChartComponent from '../components/RadarChart';
import { usePracticeStore } from '../stores/practiceStore';
import { useCodingStore } from '../stores/codingStore';
import type { PracticeQuestion, PracticeAnswerData, StarCompletion } from '../types';

export default function PracticeReport() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { practiceSessions } = usePracticeStore();
  const coding = useCodingStore();
  const hasCoding = coding.submissions.length > 0 || coding.problem !== null;

  const session = practiceSessions.find((s) => s.id === sessionId) || practiceSessions[0];
  const [activeTab, setActiveTab] = useState<'coaching' | 'linguistic' | 'vocal' | 'visual' | 'signals'>('coaching');

  if (!session) {
    return (
      <div className="mx-auto max-w-3xl p-8 text-center text-cockpit-text">
        <h2 className="text-xl font-bold">No Practice Session Found</h2>
        <p className="mt-2 text-sm text-cockpit-dim">Please complete a practice session first.</p>
        <button onClick={() => navigate('/')} className="mt-4 rounded-xl bg-secondary-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-secondary-700 focus-visible:outline-2 focus-visible:outline-secondary-600">
          Go to Dashboard
        </button>
      </div>
    );
  }

  const { metrics, answers } = session;

  const statusIcon = (status: 'covered' | 'partial' | 'uncovered') => {
    if (status === 'covered') return <Check className="h-3.5 w-3.5 text-secondary-400" />;
    if (status === 'partial') return <Minus className="h-3.5 w-3.5 text-warning" />;
    return <Circle className="h-3.5 w-3.5 text-cockpit-dim" />;
  };

  const getScoreBand = (score: number | null) => {
    if (score == null) return '—';
    if (score < 40) return 'Needs Practice';
    if (score < 70) return 'Developing';
    return 'Strong Delivery';
  };

  const getScoreColor = (score: number | null) => {
    if (score == null) return 'text-cockpit-dim';
    if (score < 40) return 'text-error';
    if (score < 70) return 'text-warning';
    return 'text-secondary-400';
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 text-cockpit-text">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-cockpit-border-subtle pb-6 mb-6">
        <div>
          <span className="rounded-full bg-secondary-500/10 border border-secondary-500/20 px-2.5 py-0.5 text-xs font-semibold text-secondary-300">
            Self-Practice Report
          </span>
          <h1 className="text-2xl font-bold mt-2">Practice Session: {session.role}</h1>
          <p className="text-sm text-cockpit-text-muted mt-0.5">Practiced on {session.date} • Private Coaching Review</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 rounded-xl border border-cockpit-border-subtle bg-cockpit-surface px-4 py-2 text-sm font-medium hover:bg-cockpit-surface-raised cursor-pointer"
          >
            <Home className="h-4 w-4" /> Dashboard
          </button>
          <button
            onClick={() => navigate('/practice/history')}
            className="inline-flex items-center gap-2 rounded-xl bg-secondary-600 px-5 py-2 text-sm font-semibold text-white hover:bg-secondary-700 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-600"
          >
            Review History
          </button>
        </div>
      </div>

      {/* Snapshot Section */}
      <div className="grid gap-6 md:grid-cols-3 mb-6">
        <div className="md:col-span-2 rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-secondary-400 flex items-center gap-1.5 mb-2">
              <Sparkles className="h-3.5 w-3.5" />
              AI Coaching Summary (Second Person feedback)
            </h3>
            <p className="text-sm leading-relaxed text-cockpit-text-muted mt-2">
              {session.aiSummary}
            </p>
          </div>
          <div className="mt-4 pt-4 border-t border-cockpit-border-subtle/50 text-xs text-cockpit-dim flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-secondary-400" />
            No employers can access this report. This belongs strictly to your personal practice history.
          </div>
        </div>

        <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-6 flex flex-col items-center justify-center text-center">
          <GaugeCircle value={session.overallFitScore} size={110} strokeWidth={8} label="Fit Index" />
          <span className={`mt-2 text-sm font-semibold ${getScoreColor(session.overallFitScore)}`}>
            {getScoreBand(session.overallFitScore)} ({session.overallFitScore}%)
          </span>
          <p className="text-[10px] text-cockpit-dim mt-1">Average across all answered practice questions</p>
        </div>
      </div>

      {/* Tab Selector */}
      <div className="flex border-b border-cockpit-border-subtle mb-6">
        <button
          onClick={() => setActiveTab('coaching')}
          className={`pb-3 text-sm font-semibold border-b-2 px-4 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-secondary-500 ${
            activeTab === 'coaching' ? 'border-secondary-500 text-secondary-400' : 'border-transparent text-cockpit-dim hover:text-cockpit-text-muted'
          }`}
        >
          Per-Question Coaching
        </button>
        <button
          onClick={() => setActiveTab('linguistic')}
          className={`pb-3 text-sm font-semibold border-b-2 px-4 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-secondary-500 ${
            activeTab === 'linguistic' ? 'border-secondary-500 text-secondary-400' : 'border-transparent text-cockpit-dim hover:text-cockpit-text-muted'
          }`}
        >
          Linguistic & Structure
        </button>
        <button
          onClick={() => setActiveTab('vocal')}
          className={`pb-3 text-sm font-semibold border-b-2 px-4 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-secondary-500 ${
            activeTab === 'vocal' ? 'border-secondary-500 text-secondary-400' : 'border-transparent text-cockpit-dim hover:text-cockpit-text-muted'
          }`}
        >
          Vocal Dynamics
        </button>
        <button
          onClick={() => setActiveTab('visual')}
          className={`pb-3 text-sm font-semibold border-b-2 px-4 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-secondary-500 ${
            activeTab === 'visual' ? 'border-secondary-500 text-secondary-400' : 'border-transparent text-cockpit-dim hover:text-cockpit-text-muted'
          }`}
        >
          Visual Tracking
        </button>
        <button
          onClick={() => setActiveTab('signals')}
          className={`pb-3 text-sm font-semibold border-b-2 px-4 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-secondary-500 ${
            activeTab === 'signals' ? 'border-secondary-500 text-secondary-400' : 'border-transparent text-cockpit-dim hover:text-cockpit-text-muted'
          }`}
        >
          Language Signals
        </button>
      </div>

      {/* Tab Panels */}
      {activeTab === 'coaching' && (
        <div className="space-y-6">
          <h2 className="text-lg font-bold text-cockpit-text">Per-Question Drill-Down</h2>
          <p className="text-xs text-cockpit-dim -mt-4">Review how you answered each question and evaluate your STAR structuring details.</p>

          {session.questions.map((q: PracticeQuestion, idx: number) => {
            const ans: PracticeAnswerData | undefined = answers[q.id];
            return (
              <div key={q.id} className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cockpit-border-subtle pb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-secondary-400 font-bold">Q{idx + 1}</span>
                    <span className="rounded bg-cockpit-bg px-2 py-0.5 text-[10px] uppercase font-bold text-cockpit-text-muted border border-cockpit-border-subtle">
                      {q.type}
                    </span>
                    <span className="text-[10px] text-cockpit-dim font-mono">Maps to: {q.mappedSkillOrResponsibility}</span>
                  </div>
                  <span className="text-[10px] text-cockpit-dim font-medium uppercase tracking-wide">Difficulty: {q.difficulty}</span>
                </div>

                <div>
                  <h4 className="text-sm font-semibold mb-2">{q.text}</h4>
                  {ans ? (
                    <div className="grid gap-4 md:grid-cols-3">
                      {/* Transcript */}
                      <div className="md:col-span-2 bg-cockpit-bg/50 border border-cockpit-border-subtle rounded-lg p-3 text-xs leading-relaxed max-h-[140px] overflow-y-auto">
                        <span className="font-semibold block mb-1 text-cockpit-label uppercase tracking-wider text-[9px]">Your Answer Speech Transcript</span>
                        {ans.transcript}
                      </div>

                      {/* Metrics Card */}
                      <div className="bg-cockpit-bg border border-cockpit-border-subtle rounded-lg p-3 space-y-2 text-xs">
                        <span className="font-semibold block mb-1 text-cockpit-label uppercase tracking-wider text-[9px]">Metrics breakdown</span>
                        
                        <div className="flex justify-between items-center">
                          <span className="text-cockpit-dim">JD Relevance:</span>
                          <span className="font-bold text-secondary-400">{ans.jdRelevance}%</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-cockpit-dim">Specificity:</span>
                          <span className="font-bold text-secondary-400">{ans.specificity}%</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-cockpit-dim">Coherence:</span>
                          <span className="font-bold text-secondary-400">{ans.coherence}%</span>
                        </div>

                        {/* STAR indicators */}
                        <div className="pt-2 border-t border-cockpit-border-subtle/50">
                          <span className="text-[9px] text-cockpit-dim uppercase tracking-wider block mb-1">STAR completeness</span>
                          <div className="flex gap-1.5 justify-between">
                            {['Situation', 'Task', 'Action', 'Result'].map((beat, i) => {
                              const checked = [
                                ans.starCompleteness.situation,
                                ans.starCompleteness.task,
                                ans.starCompleteness.action,
                                ans.starCompleteness.result,
                              ][i];
                              return (
                                <div key={beat} className="flex flex-col items-center gap-0.5">
                                  <div className={`h-4 w-4 rounded-full border flex items-center justify-center ${checked ? 'bg-secondary-500 border-secondary-400 text-black' : 'bg-cockpit-bg border-cockpit-border-subtle'}`}>
                                    {checked && <Check className="h-2.5 w-2.5" />}
                                  </div>
                                  <span className="text-[8px] text-cockpit-dim">{beat[0]}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-warning italic bg-warning/5 border border-warning/10 rounded px-2 py-1.5">
                      Question was skipped or not answered.
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeTab === 'linguistic' && (
        <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-6 space-y-6">
          <h3 className="text-base font-semibold border-b border-cockpit-border-subtle pb-2">Linguistic & Structuring metrics</h3>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-4">
              <div>
                <span className="text-xs text-cockpit-dim block">Logical Coherence</span>
                <ProgressBar value={metrics?.linguistic?.logicalCoherence || 80} max={100} showFraction={false} label="Coherence Quotient" />
                <p className="text-[10px] text-cockpit-dim mt-1">Measures flow connection and clarity between consecutive phrases.</p>
              </div>

              <div>
                <span className="text-xs text-cockpit-dim block">Specificity Index</span>
                <ProgressBar value={metrics?.linguistic?.specificityIndex || 78} max={100} showFraction={false} label="Detail Index" />
                <p className="text-[10px] text-cockpit-dim mt-1">Evaluates your density of quantitative metrics, details, and exact outcomes.</p>
              </div>

              <div>
                <span className="text-xs text-cockpit-dim block">Lexical Diversity</span>
                <div className="flex justify-between text-sm mt-1">
                  <span>{metrics?.linguistic?.lexicalDiversityLabel || 'Strong range'}</span>
                  <span className="font-semibold text-secondary-400">{(metrics?.linguistic?.lexicalDiversity || 0.70) * 100}%</span>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <span className="text-xs text-cockpit-dim block">Grammar Score</span>
                <ProgressBar value={metrics?.linguistic?.grammarScore || 85} max={100} showFraction={false} label="Syntax score" />
              </div>
              <div>
                <span className="text-xs text-cockpit-dim block">Jargon Accuracy</span>
                <ProgressBar value={metrics?.linguistic?.jargonScore || 80} max={100} showFraction={false} label="Terminology alignment" />
              </div>
              <div>
                <span className="text-xs text-cockpit-dim block">Ownership Language</span>
                <ProgressBar value={metrics?.linguistic?.ownershipScore || 82} max={100} showFraction={false} label="Personal accountability indicators" />
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'vocal' && (
        <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-6 space-y-6">
          <h3 className="text-base font-semibold border-b border-cockpit-border-subtle pb-2">Vocal Dynamics & Pacing</h3>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-4">
              <div>
                <span className="text-xs text-cockpit-dim block">Average Speech Rate</span>
                <span className="text-2xl font-bold text-secondary-400">{metrics?.vocal?.speechRateWPM || 135} <span className="text-sm font-normal text-cockpit-dim">WPM</span></span>
                <p className="text-[10px] text-cockpit-dim mt-1">The recommended coaching target range is 120-150 words per minute.</p>
              </div>

              <div>
                <span className="text-xs text-cockpit-dim block">Filler Word Rate</span>
                <span className="text-2xl font-bold text-secondary-400">{metrics?.vocal?.fillerWordRate || 2.5}%</span>
                <p className="text-[10px] text-cockpit-dim mt-1">Total words that were flagged as conversational fillers (um, like, so).</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <span className="text-xs text-cockpit-dim block">Response Latency</span>
                <span className="text-md font-semibold">{metrics?.vocal?.responseLatency || 1.8}s</span>
                <p className="text-[10px] text-cockpit-dim">Duration of pause before starting your answers.</p>
              </div>
              <div>
                <span className="text-xs text-cockpit-dim block">Articulation Clarity</span>
                <ProgressBar value={metrics?.vocal?.articulationClarity || 85} max={100} showFraction={false} label="Clarity Index" />
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'visual' && (
        <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-6 space-y-6">
          <h3 className="text-base font-semibold border-b border-cockpit-border-subtle pb-2">Visual Tracking Metrics</h3>
          {metrics?.visual?.consented ? (
            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-4">
                <div>
                  <span className="text-xs text-cockpit-dim block">Eye Contact Percentage</span>
                  <ProgressBar value={metrics.visual.eyeContactPercentage || 80} max={100} showFraction={false} label="Screen alignment" />
                </div>
                <div>
                  <span className="text-xs text-cockpit-dim block">Blink Rate</span>
                  <span className="text-md font-semibold">{metrics.visual.blinkRate || 14} / min</span>
                  <span className="text-xs text-cockpit-dim block mt-0.5">Context: {metrics.visual.blinkRateContext || 'Normal focus'}</span>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <span className="text-xs text-cockpit-dim block">Smile Frequency</span>
                  <span className="text-md font-semibold">{metrics.visual.smileFrequency || 8} smiles</span>
                  <p className="text-[10px] text-cockpit-dim mt-0.5">Positive engagement facial markers observed.</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-lg bg-cockpit-bg border border-cockpit-border-subtle p-6 text-center text-cockpit-dim text-xs">
              Visual analysis disabled — not consented or device failed client performance check.
            </div>
          )}
        </div>
      )}

      {activeTab === 'signals' && (
        <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-6 space-y-6">
          {/* Ethics warning banner required */}
          <div className="bg-primary-500/10 border border-primary-500/20 rounded-lg p-3 text-xs text-primary-300">
            <strong>Mandatory compliance note:</strong> These signals represent observable language patterns in a specific practice context. They are not psychometric tests and do not define personality traits.
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <h4 className="text-sm font-semibold mb-4 text-cockpit-label">Observed Language Patterns</h4>
              <div className="space-y-4">
                {(metrics?.personalitySignals?.signals || []).map((sig) => (
                  <div key={sig.key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-cockpit-text">{sig.label}</span>
                      <span className="text-secondary-400 font-semibold">{sig.band}</span>
                    </div>
                    <p className="text-[10px] text-cockpit-dim leading-relaxed">{sig.description}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col items-center justify-center border-l border-cockpit-border-subtle/50 pl-6">
              <span className="text-xs text-cockpit-dim mb-4 block">Composite Quotients Chart</span>
              <RadarChartComponent
                values={(metrics?.composite?.indices || []).map((idx) => idx.value || 70)}
                labels={(metrics?.composite?.indices || []).map((idx) => idx.label.split(' ')[0] || 'CQ')}
              />
            </div>
          </div>
        </div>
      )}

      <footer className="mt-12 text-center text-xs text-cockpit-dim border-t border-cockpit-border-subtle pt-4">
        Your practice session data is 100% private. No employer can ever access this.
      </footer>

      {/* Coding Round Section */}
      {hasCoding && (
        <div className="mt-8 rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-6">
          <div className="flex items-center gap-2 mb-4">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-500/10">
              <Code2 className="h-4 w-4 text-primary-400" />
            </div>
            <h3 className="text-base font-semibold text-cockpit-text">Coding Practice</h3>
          </div>

          {coding.problem && (
            <div className="flex items-center gap-3 mb-4">
              <span className="text-sm font-medium text-cockpit-text">{coding.problem.title}</span>
              <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                coding.problem.difficulty === 'easy' ? 'border-secondary-400/20 text-secondary-400' :
                coding.problem.difficulty === 'medium' ? 'border-warning/20 text-warning' :
                'border-error/20 text-error'
              }`}>{coding.problem.difficulty}</span>
              <span className="text-xs text-cockpit-dim">{coding.submissions.length} runs</span>
            </div>
          )}

          {coding.analysis.overallScore !== null && (
            <div className="grid grid-cols-3 gap-3 mb-4">
              {[
                { label: 'Correctness', value: coding.analysis.correctness },
                { label: 'Code Quality', value: coding.analysis.codeQuality },
                { label: 'Overall', value: coding.analysis.overallScore },
              ].map(({ label, value }) => (
                <div key={label} className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-3 text-center">
                  <span className={`block text-2xl font-bold tabular-nums ${
                    value === null ? 'text-cockpit-dim' :
                    value >= 75 ? 'text-secondary-400' :
                    value >= 50 ? 'text-warning' : 'text-error'
                  }`}>{value ?? '—'}</span>
                  <span className="text-[10px] text-cockpit-label">{label}</span>
                </div>
              ))}
            </div>
          )}

          {coding.analysis.analysisText && (
            <p className="text-sm text-cockpit-text-muted leading-relaxed mb-3">{coding.analysis.analysisText}</p>
          )}

          {coding.code && (
            <details className="group">
              <summary className="cursor-pointer list-none flex items-center gap-2 text-xs font-medium text-cockpit-text-muted hover:text-cockpit-text">
                <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
                View your code
              </summary>
              <pre className="mt-2 max-h-48 overflow-auto rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-3 text-[11px] font-mono text-cockpit-text-muted whitespace-pre-wrap">
                {coding.code}
              </pre>
            </details>
          )}
        </div>
      )}
    </div>
  );
}
