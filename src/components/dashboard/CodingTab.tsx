import { Copy, Check, Clock, TrendingUp, Code2, AlertTriangle } from 'lucide-react';
import { useState } from 'react';
import { useCodingStore } from '../../stores/codingStore';
import type { CodingLanguage } from '../../types';

const LANGUAGE_LABELS: Record<CodingLanguage, string> = {
  python: 'Python',
  javascript: 'JavaScript',
  java: 'Java',
  cpp: 'C++',
};

function ScoreBadge({ value, label }: { value: number | null; label: string }) {
  const color =
    value === null ? 'text-cockpit-dim bg-cockpit-surface-raised' :
    value >= 75 ? 'text-secondary-400 bg-secondary-400/10' :
    value >= 50 ? 'text-warning bg-warning/10' :
    'text-error bg-error/10';

  return (
    <div className="flex flex-col items-center gap-1 rounded-lg border border-cockpit-border-subtle p-3">
      <span className={`text-xl font-bold tabular-nums ${color.split(' ')[0]}`}>
        {value !== null ? value : '—'}
      </span>
      <span className="text-[10px] text-cockpit-label text-center leading-tight">{label}</span>
    </div>
  );
}

export default function CodingTab() {
  const { problem, submissions, analysis, code, language, isActive } = useCodingStore();
  const [isCopied, setIsCopied] = useState(false);
  const [codeExpanded, setCodeExpanded] = useState(false);

  const hasSubmissions = submissions.length > 0;
  const hasAnalysis = analysis.overallScore !== null;
  const lastSubmission = submissions[submissions.length - 1];
  const successCount = submissions.filter((s) => s.executionResult?.exitCode === 0).length;

  const handleCopy = () => {
    navigator.clipboard.writeText(code).then(() => {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 1500);
    });
  };

  if (!isActive && !problem) {
    return (
      <div className="flex flex-col items-center gap-3 p-6 py-10 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-cockpit-surface-raised">
          <Code2 className="h-6 w-6 text-cockpit-dim" />
        </div>
        <p className="text-sm text-cockpit-text-muted">No coding round active</p>
        <p className="text-xs text-cockpit-dim">Start a coding round using the Code button in the call controls</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4">
      {/* Problem info */}
      {problem && (
        <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <Code2 className="h-4 w-4 text-primary-400 shrink-0" />
              <span className="text-sm font-semibold text-cockpit-text truncate">{problem.title}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                problem.difficulty === 'easy' ? 'border-secondary-400/20 text-secondary-400' :
                problem.difficulty === 'medium' ? 'border-warning/20 text-warning' :
                'border-error/20 text-error'
              }`}>{problem.difficulty}</span>
              {isActive && (
                <span className="flex items-center gap-1 text-[10px] text-primary-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary-400 animate-pulse" />
                  Live
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* No submissions yet */}
      {!hasSubmissions && (
        <div className="flex items-center gap-2 rounded-lg border border-warning/20 bg-warning/5 px-3 py-2.5">
          <AlertTriangle className="h-4 w-4 text-warning shrink-0" />
          <span className="text-xs text-warning">Candidate has not run any code yet</span>
        </div>
      )}

      {/* Stats row */}
      {hasSubmissions && (
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface p-2.5">
            <div className="text-lg font-bold text-cockpit-text tabular-nums">{submissions.length}</div>
            <div className="text-[10px] text-cockpit-label">Runs</div>
          </div>
          <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface p-2.5">
            <div className={`text-lg font-bold tabular-nums ${successCount > 0 ? 'text-secondary-400' : 'text-cockpit-dim'}`}>
              {successCount}
            </div>
            <div className="text-[10px] text-cockpit-label">Passing</div>
          </div>
          {lastSubmission?.executionResult && (
            <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface p-2.5">
              <div className="text-lg font-bold text-cockpit-text tabular-nums">
                {lastSubmission.executionResult.executionTimeMs}
              </div>
              <div className="text-[10px] text-cockpit-label">ms (last)</div>
            </div>
          )}
        </div>
      )}

      {/* Analysis scores */}
      {hasAnalysis && (
        <div>
          <span className="mb-2 block text-[10px] font-semibold uppercase tracking-wider text-cockpit-label">Code Analysis</span>
          <div className="grid grid-cols-3 gap-2">
            <ScoreBadge value={analysis.correctness} label="Correctness" />
            <ScoreBadge value={analysis.codeQuality} label="Quality" />
            <ScoreBadge value={analysis.overallScore} label="Overall" />
          </div>
          {(analysis.timeComplexity || analysis.spaceComplexity) && (
            <div className="mt-2 flex items-center gap-3 text-xs text-cockpit-text-muted">
              {analysis.timeComplexity && (
                <span><span className="text-cockpit-dim">Time:</span> <span className="font-mono">{analysis.timeComplexity}</span></span>
              )}
              {analysis.spaceComplexity && (
                <span><span className="text-cockpit-dim">Space:</span> <span className="font-mono">{analysis.spaceComplexity}</span></span>
              )}
            </div>
          )}
          {analysis.analysisText && (
            <p className="mt-2 text-xs text-cockpit-text-muted leading-relaxed">{analysis.analysisText}</p>
          )}
        </div>
      )}

      {/* Code Quality trend — show if ≥2 submissions with analysis */}
      {submissions.length >= 2 && (
        <div>
          <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-cockpit-label">
            <TrendingUp className="mr-1 inline h-3 w-3" />
            Submission History
          </span>
          <div className="space-y-1.5">
            {[...submissions].reverse().map((sub, i) => (
              <div key={sub.id} className="flex items-center gap-2 rounded-lg border border-cockpit-border-subtle bg-cockpit-surface px-2.5 py-1.5 text-xs">
                <span className="font-mono text-cockpit-dim w-5 text-center">#{submissions.length - i}</span>
                <Clock className="h-3 w-3 text-cockpit-dim" />
                <span className="text-cockpit-dim">{sub.timestamp}</span>
                <span className="text-cockpit-dim">{LANGUAGE_LABELS[sub.language]}</span>
                {sub.executionResult && (
                  <span className={`ml-auto font-mono font-semibold ${sub.executionResult.exitCode === 0 ? 'text-secondary-400' : 'text-error'}`}>
                    {sub.executionResult.exitCode === 0 ? '✓' : '✗'} {sub.executionResult.executionTimeMs}ms
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Code snippet */}
      {code && (
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-cockpit-label">Current Code</span>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-cockpit-dim">{LANGUAGE_LABELS[language]}</span>
              <button onClick={handleCopy} className="flex items-center gap-1 text-[10px] text-cockpit-dim hover:text-cockpit-text-muted transition-colors">
                {isCopied ? <Check className="h-3 w-3 text-secondary-400" /> : <Copy className="h-3 w-3" />}
                {isCopied ? 'Copied' : 'Copy'}
              </button>
              <button onClick={() => setCodeExpanded(!codeExpanded)} className="text-[10px] text-cockpit-dim hover:text-cockpit-text-muted transition-colors">
                {codeExpanded ? 'Collapse' : 'Expand'}
              </button>
            </div>
          </div>
          <pre className={`overflow-x-auto overflow-y-auto rounded-lg border border-cockpit-border-subtle bg-cockpit-surface p-3 text-[11px] font-mono text-cockpit-text-muted whitespace-pre-wrap transition-all ${
            codeExpanded ? 'max-h-96' : 'max-h-32'
          }`}>
            {code}
          </pre>
        </div>
      )}
    </div>
  );
}
