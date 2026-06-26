import { CheckCircle, AlertCircle, Clock, Zap, Lightbulb, RotateCcw, Info } from 'lucide-react';
import type { CodeAnalysis } from '../../types';

interface Props {
  analysis: CodeAnalysis;
  onReanalyze: () => void;
}

function ScoreGauge({ value, label, color }: { value: number | null; label: string; color: string }) {
  const pct = value ?? 0;
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative h-16 w-16">
        <svg className="h-16 w-16 -rotate-90" viewBox="0 0 36 36">
          <circle cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-cockpit-border-subtle" />
          <circle
            cx="18" cy="18" r="15.9" fill="none"
            stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
            strokeDasharray={`${pct} 100`}
            className={color}
            style={{ transition: 'stroke-dasharray 0.6s ease' }}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-cockpit-text">
          {value !== null ? `${value}` : '—'}
        </span>
      </div>
      <span className="text-center text-[10px] text-cockpit-label leading-tight">{label}</span>
    </div>
  );
}

function scoreColor(val: number | null): string {
  if (val === null) return 'text-cockpit-dim';
  if (val >= 75) return 'text-secondary-400';
  if (val >= 50) return 'text-warning';
  return 'text-error';
}

export default function CodingAnalysisPanel({ analysis, onReanalyze }: Props) {
  const hasData = analysis.correctness !== null || analysis.codeQuality !== null;

  return (
    <div className="flex h-full flex-col overflow-y-auto p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-cockpit-label">AI Code Analysis</span>
        <button
          onClick={onReanalyze}
          disabled={analysis.isAnalyzing}
          className="flex items-center gap-1.5 rounded-md bg-cockpit-surface-raised px-2.5 py-1 text-xs font-medium text-cockpit-text-muted hover:bg-cockpit-surface-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          aria-label="Re-analyze code"
        >
          <RotateCcw className={`h-3 w-3 ${analysis.isAnalyzing ? 'animate-spin' : ''}`} />
          {analysis.isAnalyzing ? 'Analyzing...' : 'Re-analyze'}
        </button>
      </div>

      {/* Loading state */}
      {analysis.isAnalyzing && (
        <div className="flex flex-col items-center gap-3 py-6">
          <div className="h-8 w-8 rounded-full border-2 border-primary-500/30 border-t-primary-500 animate-spin" />
          <span className="text-sm text-cockpit-text-muted">Analyzing code with Groq...</span>
        </div>
      )}

      {/* Empty state */}
      {!analysis.isAnalyzing && !hasData && (
        <div className="flex flex-col items-center gap-2 py-6 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-cockpit-surface-raised">
            <Zap className="h-5 w-5 text-cockpit-dim" />
          </div>
          <p className="text-sm text-cockpit-text-muted">Click <strong>Analyze</strong> to run AI code review</p>
          <p className="text-xs text-cockpit-dim">Groq will assess correctness, complexity, and code quality</p>
        </div>
      )}

      {/* Scores row */}
      {!analysis.isAnalyzing && hasData && (
        <>
          <div className="flex items-center justify-around rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-3">
            <ScoreGauge
              value={analysis.correctness}
              label="Correctness"
              color={scoreColor(analysis.correctness)}
            />
            <ScoreGauge
              value={analysis.codeQuality}
              label="Code Quality"
              color={scoreColor(analysis.codeQuality)}
            />
            <ScoreGauge
              value={analysis.overallScore}
              label="Overall"
              color={scoreColor(analysis.overallScore)}
            />
          </div>

          {/* Complexity */}
          {(analysis.timeComplexity || analysis.spaceComplexity) && (
            <div className="grid grid-cols-2 gap-2">
              {analysis.timeComplexity && (
                <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface p-2.5">
                  <div className="flex items-center gap-1.5 mb-1">
                    <Clock className="h-3 w-3 text-primary-400" />
                    <span className="text-[10px] font-medium uppercase tracking-wider text-cockpit-label">Time</span>
                  </div>
                  <span className="font-mono text-sm font-semibold text-cockpit-text">{analysis.timeComplexity}</span>
                </div>
              )}
              {analysis.spaceComplexity && (
                <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface p-2.5">
                  <div className="flex items-center gap-1.5 mb-1">
                    <Zap className="h-3 w-3 text-secondary-400" />
                    <span className="text-[10px] font-medium uppercase tracking-wider text-cockpit-label">Space</span>
                  </div>
                  <span className="font-mono text-sm font-semibold text-cockpit-text">{analysis.spaceComplexity}</span>
                </div>
              )}
            </div>
          )}

          {/* Approach */}
          {analysis.approach && (
            <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface p-3">
              <div className="flex items-center gap-1.5 mb-1.5">
                <Info className="h-3.5 w-3.5 text-cockpit-label" />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-cockpit-label">Approach</span>
              </div>
              <p className="text-xs text-cockpit-text-muted leading-relaxed">{analysis.approach}</p>
            </div>
          )}

          {/* Analysis text */}
          {analysis.analysisText && (
            <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface p-3">
              <div className="flex items-center gap-1.5 mb-1.5">
                <CheckCircle className="h-3.5 w-3.5 text-secondary-400" />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-cockpit-label">Summary</span>
              </div>
              <p className="text-xs text-cockpit-text-muted leading-relaxed">{analysis.analysisText}</p>
            </div>
          )}

          {/* Suggestions */}
          {analysis.suggestions.length > 0 && (
            <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface p-3">
              <div className="flex items-center gap-1.5 mb-2">
                <Lightbulb className="h-3.5 w-3.5 text-warning" />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-cockpit-label">Suggestions</span>
              </div>
              <ul className="space-y-1.5">
                {analysis.suggestions.map((s, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-cockpit-text-muted">
                    <AlertCircle className="mt-0.5 h-3 w-3 shrink-0 text-warning" />
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Disclaimer */}
          <p className="text-[10px] text-cockpit-dim italic leading-relaxed">
            AI analysis is heuristic and not a definitive correctness judgment. Use as a supplementary signal alongside your own assessment.
          </p>
        </>
      )}
    </div>
  );
}
