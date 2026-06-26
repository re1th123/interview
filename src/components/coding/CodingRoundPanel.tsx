import { useState, useCallback } from 'react';
import Editor from '@monaco-editor/react';
import {
  Play, Zap, StopCircle, FileText, Terminal, ChevronDown,
  Copy, Check, Clock, Lock, Unlock, AlertTriangle,
} from 'lucide-react';
import { useCodingStore } from '../../stores/codingStore';
import { useCodeAnalysis } from '../../hooks/useCodeAnalysis';
import CodingAnalysisPanel from './CodingAnalysisPanel';
import type { CodingLanguage, CodingSubmission } from '../../types';

interface Props {
  onEndRound: () => void;
}

const LANGUAGE_LABELS: Record<CodingLanguage, string> = {
  python: 'Python',
  javascript: 'JavaScript',
  java: 'Java',
  cpp: 'C++',
};

const MONACO_LANGUAGE_MAP: Record<CodingLanguage, string> = {
  python: 'python',
  javascript: 'javascript',
  java: 'java',
  cpp: 'cpp',
};

const DIFFICULTY_STYLES = {
  easy: 'bg-secondary-400/10 text-secondary-400 border-secondary-400/20',
  medium: 'bg-warning/10 text-warning border-warning/20',
  hard: 'bg-error/10 text-error border-error/20',
};

type PanelTab = 'problem' | 'output' | 'analysis';

export default function CodingRoundPanel({ onEndRound }: Props) {
  const {
    problem, code, language, isExecuting, executionResult, executionError,
    analysis, submissions, sessionStartTime,
    setCode, setLanguage, setIsExecuting, setExecutionResult, setExecutionError, addSubmission,
  } = useCodingStore();

  const { analyzeCode } = useCodeAnalysis();

  const [activePanel, setActivePanel] = useState<PanelTab>('problem');
  const [isEditorLocked, setIsEditorLocked] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [showEndConfirm, setShowEndConfirm] = useState(false);

  // ── Elapsed timer display ──────────────────────────────────────────────────
  const elapsedSeconds = sessionStartTime ? Math.floor((Date.now() - sessionStartTime) / 1000) : 0;
  const elapsedStr = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(elapsedSeconds % 60).padStart(2, '0')}`;

  // ── Run code ──────────────────────────────────────────────────────────────
  const handleRun = useCallback(async () => {
    if (!code.trim() || isExecuting) return;

    setIsExecuting(true);
    setExecutionError(null);
    setActivePanel('output');

    const startTime = Date.now();

    try {
      const response = await fetch('http://localhost:3001/api/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language, code }),
        signal: AbortSignal.timeout(35_000),
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        const msg = data.error === 'execution_unavailable'
          ? 'Microsandbox daemon is not running.\nTo enable execution: pip install microsandbox → microsandbox daemon start → node server.cjs'
          : data.message ?? 'Execution failed';
        setExecutionError(msg);
        setIsExecuting(false);
        return;
      }

      const result = {
        stdout: data.stdout ?? '',
        stderr: data.stderr ?? '',
        exitCode: data.exitCode ?? 0,
        executionTimeMs: data.executionTimeMs ?? (Date.now() - startTime),
        language,
      };

      setExecutionResult(result);

      // Save submission snapshot
      const submission: CodingSubmission = {
        id: `sub-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString(),
        code,
        language,
        executionResult: result,
        analysis: null,
      };
      addSubmission(submission);

    } catch (err) {
      const msg = err instanceof Error
        ? (err.name === 'TimeoutError' ? 'Request timed out after 35 seconds.' : err.message)
        : 'Network error — is the proxy server running? node server.cjs';
      setExecutionError(msg);
    } finally {
      setIsExecuting(false);
    }
  }, [code, language, isExecuting, setIsExecuting, setExecutionResult, setExecutionError, addSubmission]);

  // ── Analyze ───────────────────────────────────────────────────────────────
  const handleAnalyze = useCallback(() => {
    setActivePanel('analysis');
    analyzeCode();
  }, [analyzeCode]);

  // ── Copy code ─────────────────────────────────────────────────────────────
  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(code).then(() => {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 1500);
    });
  }, [code]);

  if (!problem) return null;

  const lineCount = code.split('\n').length;
  const charCount = code.length;

  return (
    <div className="flex h-full flex-col bg-cockpit-bg overflow-hidden">
      {/* End Confirm Modal */}
      {showEndConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="mx-4 w-full max-w-sm rounded-xl bg-cockpit-surface border border-cockpit-border p-6 shadow-2xl">
            <h3 className="text-base font-semibold text-cockpit-text">End Coding Round?</h3>
            <p className="mt-2 text-sm text-cockpit-text-muted">
              The coding round will close and the video view will be restored. Submissions and analysis are preserved in the session summary.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                onClick={() => { setShowEndConfirm(false); onEndRound(); }}
                className="rounded-lg bg-error px-4 py-2.5 text-sm font-medium text-white hover:bg-error/90"
              >
                End Coding Round
              </button>
              <button
                onClick={() => setShowEndConfirm(false)}
                className="rounded-lg border border-cockpit-border-subtle px-4 py-2.5 text-sm font-medium text-cockpit-text-muted hover:bg-cockpit-surface-hover"
              >
                Continue Coding
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header bar */}
      <div className="flex items-center justify-between border-b border-cockpit-border-subtle bg-cockpit-surface px-4 py-2.5 shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-cockpit-text truncate max-w-[200px]">{problem.title}</span>
            <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${DIFFICULTY_STYLES[problem.difficulty]}`}>
              {problem.difficulty}
            </span>
          </div>
          {problem.tags.map((t) => (
            <span key={t} className="hidden sm:inline rounded-full bg-cockpit-surface-raised px-2 py-0.5 text-[10px] text-cockpit-dim">
              {t}
            </span>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-cockpit-dim">
            <Clock className="h-3.5 w-3.5" />
            <span className="font-mono">{elapsedStr}</span>
          </div>
          <span className="text-xs text-cockpit-dim hidden sm:inline">
            {submissions.length} run{submissions.length !== 1 ? 's' : ''}
          </span>
          <button
            onClick={() => setShowEndConfirm(true)}
            className="flex items-center gap-1.5 rounded-lg bg-error/10 px-3 py-1.5 text-xs font-semibold text-error hover:bg-error/20 transition-colors"
          >
            <StopCircle className="h-3.5 w-3.5" />
            End Round
          </button>
        </div>
      </div>

      {/* Main content: Editor left | Panel right */}
      <div className="flex flex-1 overflow-hidden">
        {/* ── Left: Monaco Editor ─────────────────────────────────────────── */}
        <div className="flex flex-col border-r border-cockpit-border-subtle" style={{ width: '60%' }}>
          {/* Toolbar */}
          <div className="flex items-center justify-between border-b border-cockpit-border-subtle bg-cockpit-surface px-3 py-1.5 shrink-0">
            <div className="flex items-center gap-2">
              {/* Language selector */}
              <div className="relative">
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as CodingLanguage)}
                  className="appearance-none rounded-md border border-cockpit-border-subtle bg-cockpit-surface-raised px-2.5 py-1 pr-6 text-xs font-medium text-cockpit-text focus:border-primary-500 focus:outline-none cursor-pointer"
                  aria-label="Select language"
                >
                  {Object.entries(LANGUAGE_LABELS).map(([id, label]) => (
                    <option key={id} value={id}>{label}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 text-cockpit-dim" />
              </div>

              {/* Lock toggle */}
              <button
                onClick={() => setIsEditorLocked(!isEditorLocked)}
                title={isEditorLocked ? 'Unlock editor (allow candidate edits)' : 'Lock editor (read-only)'}
                className={`rounded-md p-1.5 text-xs transition-colors ${
                  isEditorLocked
                    ? 'bg-warning/10 text-warning hover:bg-warning/20'
                    : 'text-cockpit-dim hover:bg-cockpit-surface-raised hover:text-cockpit-text-muted'
                }`}
              >
                {isEditorLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
              </button>

              {/* Copy */}
              <button
                onClick={handleCopy}
                title="Copy code"
                className="rounded-md p-1.5 text-cockpit-dim hover:bg-cockpit-surface-raised hover:text-cockpit-text-muted transition-colors"
              >
                {isCopied ? <Check className="h-3.5 w-3.5 text-secondary-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[10px] text-cockpit-dim hidden sm:inline">
                {lineCount}L · {charCount}C
              </span>

              {/* Analyze button */}
              <button
                onClick={handleAnalyze}
                disabled={analysis.isAnalyzing || !code.trim()}
                className="flex items-center gap-1.5 rounded-md bg-secondary-500/10 px-2.5 py-1.5 text-xs font-medium text-secondary-400 hover:bg-secondary-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Zap className="h-3 w-3" />
                Analyze
              </button>

              {/* Run button */}
              <button
                onClick={handleRun}
                disabled={isExecuting || !code.trim()}
                className="flex items-center gap-1.5 rounded-md bg-primary-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isExecuting ? (
                  <div className="h-3 w-3 rounded-full border border-white/40 border-t-white animate-spin" />
                ) : (
                  <Play className="h-3 w-3" />
                )}
                {isExecuting ? 'Running...' : 'Run Code'}
              </button>
            </div>
          </div>

          {/* Monaco Editor */}
          <div className="flex-1 overflow-hidden">
            <Editor
              height="100%"
              language={MONACO_LANGUAGE_MAP[language]}
              value={code}
              onChange={(val) => setCode(val ?? '')}
              options={{
                readOnly: isEditorLocked,
                theme: 'vs-dark',
                fontSize: 13,
                fontFamily: "'JetBrains Mono', 'Fira Code', 'Consolas', monospace",
                fontLigatures: true,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                lineNumbers: 'on',
                renderLineHighlight: 'line',
                cursorBlinking: 'phase',
                smoothScrolling: true,
                tabSize: language === 'python' ? 4 : 2,
                padding: { top: 12, bottom: 12 },
                wordWrap: 'on',
                automaticLayout: true,
              }}
            />
          </div>
        </div>

        {/* ── Right: Problem / Output / Analysis tabs ──────────────────────── */}
        <div className="flex flex-col bg-cockpit-bg overflow-hidden" style={{ width: '40%' }}>
          {/* Panel tabs */}
          <div className="flex border-b border-cockpit-border-subtle shrink-0">
            {([
              { id: 'problem' as PanelTab, label: 'Problem', Icon: FileText },
              { id: 'output' as PanelTab, label: 'Output', Icon: Terminal },
              { id: 'analysis' as PanelTab, label: 'Analysis', Icon: Zap },
            ] as const).map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setActivePanel(id)}
                className={`relative flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium transition-colors ${
                  activePanel === id
                    ? 'border-b-2 border-primary-400 text-cockpit-text'
                    : 'text-cockpit-dim hover:text-cockpit-text-muted'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
                {id === 'output' && submissions.length > 0 && (
                  <span className="ml-0.5 rounded-full bg-cockpit-surface-raised px-1.5 py-0.5 text-[9px] text-cockpit-dim font-mono">
                    {submissions.length}
                  </span>
                )}
                {id === 'analysis' && analysis.overallScore !== null && (
                  <span className="ml-0.5 rounded-full bg-secondary-500/10 px-1.5 py-0.5 text-[9px] text-secondary-400 font-mono">
                    {analysis.overallScore}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Panel content */}
          <div className="flex-1 overflow-y-auto">
            {/* ── Problem tab ── */}
            {activePanel === 'problem' && (
              <div className="p-4 space-y-4">
                <div>
                  <h3 className="text-base font-bold text-cockpit-text mb-3">{problem.title}</h3>
                  <div className="prose prose-invert prose-sm max-w-none">
                    <p className="text-sm text-cockpit-text-muted leading-relaxed whitespace-pre-wrap">
                      {problem.description}
                    </p>
                  </div>
                </div>

                {(problem.exampleInput || problem.exampleOutput) && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-cockpit-label">Example</span>
                    {problem.exampleInput && (
                      <div className="rounded-lg bg-cockpit-surface border border-cockpit-border-subtle p-3">
                        <span className="text-[10px] text-cockpit-dim">Input:</span>
                        <pre className="mt-1 text-xs font-mono text-cockpit-text whitespace-pre-wrap">{problem.exampleInput}</pre>
                      </div>
                    )}
                    {problem.exampleOutput && (
                      <div className="rounded-lg bg-cockpit-surface border border-cockpit-border-subtle p-3">
                        <span className="text-[10px] text-cockpit-dim">Output:</span>
                        <pre className="mt-1 text-xs font-mono text-cockpit-text whitespace-pre-wrap">{problem.exampleOutput}</pre>
                      </div>
                    )}
                  </div>
                )}

                {problem.constraints && (
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-cockpit-label">Constraints</span>
                    <pre className="mt-1.5 text-xs text-cockpit-text-muted whitespace-pre-wrap leading-relaxed">{problem.constraints}</pre>
                  </div>
                )}
              </div>
            )}

            {/* ── Output tab ── */}
            {activePanel === 'output' && (
              <div className="p-4 space-y-4">
                {isExecuting && (
                  <div className="flex items-center gap-3 rounded-lg border border-primary-500/20 bg-primary-500/5 p-4">
                    <div className="h-4 w-4 rounded-full border-2 border-primary-500/40 border-t-primary-500 animate-spin" />
                    <span className="text-sm text-primary-400">Running code...</span>
                  </div>
                )}

                {executionError && !isExecuting && (
                  <div className="rounded-lg border border-error/20 bg-error/5 p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <AlertTriangle className="h-4 w-4 text-error" />
                      <span className="text-xs font-semibold text-error">Execution Unavailable</span>
                    </div>
                    <pre className="text-xs text-error/80 whitespace-pre-wrap leading-relaxed">{executionError}</pre>
                  </div>
                )}

                {executionResult && !isExecuting && (
                  <div className="space-y-3">
                    {/* Status bar */}
                    <div className="flex items-center gap-3">
                      <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                        executionResult.exitCode === 0
                          ? 'bg-secondary-400/10 text-secondary-400'
                          : 'bg-error/10 text-error'
                      }`}>
                        {executionResult.exitCode === 0 ? '✓ Success' : `✗ Exit ${executionResult.exitCode}`}
                      </span>
                      <span className="text-xs text-cockpit-dim">{executionResult.executionTimeMs}ms</span>
                      <span className="text-xs text-cockpit-dim">{LANGUAGE_LABELS[executionResult.language]}</span>
                    </div>

                    {executionResult.stdout && (
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-cockpit-label">stdout</span>
                        <pre className="mt-1.5 max-h-40 overflow-y-auto rounded-lg border border-cockpit-border-subtle bg-cockpit-surface p-3 text-xs font-mono text-cockpit-text whitespace-pre-wrap">
                          {executionResult.stdout}
                        </pre>
                      </div>
                    )}

                    {executionResult.stderr && (
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-error">stderr</span>
                        <pre className="mt-1.5 max-h-32 overflow-y-auto rounded-lg border border-error/20 bg-error/5 p-3 text-xs font-mono text-error whitespace-pre-wrap">
                          {executionResult.stderr}
                        </pre>
                      </div>
                    )}
                  </div>
                )}

                {!isExecuting && !executionError && !executionResult && (
                  <div className="flex flex-col items-center gap-2 py-8 text-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-cockpit-surface-raised">
                      <Terminal className="h-5 w-5 text-cockpit-dim" />
                    </div>
                    <p className="text-sm text-cockpit-text-muted">Output will appear here after running</p>
                    <p className="text-xs text-cockpit-dim">Click <strong>Run Code</strong> to execute</p>
                  </div>
                )}

                {/* Submission history */}
                {submissions.length > 0 && (
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-cockpit-label">Run History</span>
                    <div className="mt-1.5 space-y-1.5">
                      {[...submissions].reverse().map((sub, i) => (
                        <div key={sub.id} className="flex items-center gap-3 rounded-lg border border-cockpit-border-subtle bg-cockpit-surface px-3 py-2 text-xs">
                          <span className="font-mono text-cockpit-dim">#{submissions.length - i}</span>
                          <span className="text-cockpit-dim">{sub.timestamp}</span>
                          <span className="text-cockpit-dim">{LANGUAGE_LABELS[sub.language]}</span>
                          {sub.executionResult && (
                            <span className={`ml-auto font-semibold ${sub.executionResult.exitCode === 0 ? 'text-secondary-400' : 'text-error'}`}>
                              {sub.executionResult.exitCode === 0 ? '✓' : '✗'} {sub.executionResult.executionTimeMs}ms
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── Analysis tab ── */}
            {activePanel === 'analysis' && (
              <CodingAnalysisPanel analysis={analysis} onReanalyze={handleAnalyze} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
