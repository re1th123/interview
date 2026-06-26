import { useState } from 'react';
import { X, Code2, FileText, Zap, ChevronRight } from 'lucide-react';
import { BUILT_IN_PROBLEMS } from './problems';
import { useCodingStore } from '../../stores/codingStore';
import type { CodingProblem, CodingLanguage } from '../../types';

interface Props {
  onClose: () => void;
  onStart: () => void;
}

const DIFFICULTY_STYLES = {
  easy: 'bg-secondary-400/10 text-secondary-400 border-secondary-400/20',
  medium: 'bg-warning/10 text-warning border-warning/20',
  hard: 'bg-error/10 text-error border-error/20',
};

const LANGUAGES: { id: CodingLanguage; label: string }[] = [
  { id: 'python', label: 'Python' },
  { id: 'javascript', label: 'JavaScript' },
  { id: 'java', label: 'Java' },
  { id: 'cpp', label: 'C++' },
];

export default function ProblemSetterModal({ onClose, onStart }: Props) {
  const { startCodingRound } = useCodingStore();
  const [activeTab, setActiveTab] = useState<'templates' | 'custom'>('templates');
  const [selectedProblem, setSelectedProblem] = useState<CodingProblem | null>(null);
  const [selectedLanguage, setSelectedLanguage] = useState<CodingLanguage>('python');

  // Custom problem form
  const [customTitle, setCustomTitle] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [customInput, setCustomInput] = useState('');
  const [customOutput, setCustomOutput] = useState('');
  const [customConstraints, setCustomConstraints] = useState('');
  const [customDifficulty, setCustomDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');

  const canStart =
    activeTab === 'templates'
      ? selectedProblem !== null
      : customTitle.trim().length > 0 && customDesc.trim().length > 0;

  const handleStart = () => {
    let problem: CodingProblem;
    if (activeTab === 'templates' && selectedProblem) {
      problem = selectedProblem;
    } else {
      problem = {
        id: `custom-${Date.now()}`,
        title: customTitle.trim(),
        description: customDesc.trim(),
        exampleInput: customInput.trim() || undefined,
        exampleOutput: customOutput.trim() || undefined,
        constraints: customConstraints.trim() || undefined,
        difficulty: customDifficulty,
        tags: ['Custom'],
      };
    }
    startCodingRound(problem, selectedLanguage);
    onStart();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-2xl rounded-2xl border border-cockpit-border bg-cockpit-surface shadow-2xl flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-cockpit-border-subtle px-6 py-4 shrink-0">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-500/10">
              <Code2 className="h-4 w-4 text-primary-400" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-cockpit-text">Start Coding Round</h2>
              <p className="text-xs text-cockpit-text-muted">Select a problem and language for the candidate</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-cockpit-dim hover:bg-cockpit-surface-raised hover:text-cockpit-text-muted transition-colors"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-cockpit-border-subtle px-6 shrink-0">
          <button
            onClick={() => setActiveTab('templates')}
            className={`flex items-center gap-1.5 px-1 pb-3 pt-3 text-sm font-medium border-b-2 mr-6 transition-colors ${
              activeTab === 'templates'
                ? 'border-primary-400 text-cockpit-text'
                : 'border-transparent text-cockpit-dim hover:text-cockpit-text-muted'
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            Template Problems
          </button>
          <button
            onClick={() => setActiveTab('custom')}
            className={`flex items-center gap-1.5 px-1 pb-3 pt-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'custom'
                ? 'border-primary-400 text-cockpit-text'
                : 'border-transparent text-cockpit-dim hover:text-cockpit-text-muted'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Write Custom
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'templates' ? (
            <div className="space-y-3">
              {BUILT_IN_PROBLEMS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setSelectedProblem(p)}
                  className={`w-full rounded-xl border p-4 text-left transition-all duration-200 ${
                    selectedProblem?.id === p.id
                      ? 'border-primary-500 bg-primary-500/10 ring-1 ring-primary-500/40'
                      : 'border-cockpit-border-subtle bg-cockpit-surface-raised hover:border-cockpit-border hover:bg-cockpit-surface-hover'
                  }`}
                  aria-pressed={selectedProblem?.id === p.id}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="text-sm font-semibold text-cockpit-text truncate">{p.title}</span>
                        <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${DIFFICULTY_STYLES[p.difficulty]}`}>
                          {p.difficulty}
                        </span>
                      </div>
                      <p className="text-xs text-cockpit-text-muted line-clamp-2">{p.description.slice(0, 120)}...</p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {p.tags.map((tag) => (
                          <span key={tag} className="rounded-full bg-cockpit-surface px-2 py-0.5 text-[10px] text-cockpit-dim">
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                    {selectedProblem?.id === p.id && (
                      <div className="shrink-0 flex h-5 w-5 items-center justify-center rounded-full bg-primary-500">
                        <svg className="h-3 w-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-cockpit-label">Problem Title *</label>
                <input
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="e.g., Binary Tree Level Order Traversal"
                  className="w-full rounded-lg border border-cockpit-border-subtle bg-cockpit-surface-raised px-3 py-2 text-sm text-cockpit-text placeholder-cockpit-dim focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-cockpit-label">Description *</label>
                <textarea
                  value={customDesc}
                  onChange={(e) => setCustomDesc(e.target.value)}
                  rows={5}
                  placeholder="Describe the problem clearly. Markdown is supported."
                  className="w-full rounded-lg border border-cockpit-border-subtle bg-cockpit-surface-raised px-3 py-2 text-sm text-cockpit-text placeholder-cockpit-dim focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 resize-none font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-cockpit-label">Example Input</label>
                  <textarea
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    rows={3}
                    placeholder="nums = [1, 2, 3]"
                    className="w-full rounded-lg border border-cockpit-border-subtle bg-cockpit-surface-raised px-3 py-2 text-xs text-cockpit-text placeholder-cockpit-dim focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 resize-none font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-cockpit-label">Example Output</label>
                  <textarea
                    value={customOutput}
                    onChange={(e) => setCustomOutput(e.target.value)}
                    rows={3}
                    placeholder="6"
                    className="w-full rounded-lg border border-cockpit-border-subtle bg-cockpit-surface-raised px-3 py-2 text-xs text-cockpit-text placeholder-cockpit-dim focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 resize-none font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-cockpit-label">Constraints</label>
                <input
                  value={customConstraints}
                  onChange={(e) => setCustomConstraints(e.target.value)}
                  placeholder="e.g., 1 ≤ n ≤ 10⁴"
                  className="w-full rounded-lg border border-cockpit-border-subtle bg-cockpit-surface-raised px-3 py-2 text-sm text-cockpit-text placeholder-cockpit-dim focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-cockpit-label">Difficulty</label>
                <div className="flex gap-2">
                  {(['easy', 'medium', 'hard'] as const).map((d) => (
                    <button
                      key={d}
                      onClick={() => setCustomDifficulty(d)}
                      className={`rounded-lg border px-4 py-1.5 text-xs font-semibold capitalize transition-colors ${
                        customDifficulty === d
                          ? DIFFICULTY_STYLES[d]
                          : 'border-cockpit-border-subtle text-cockpit-dim hover:border-cockpit-border'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-cockpit-border-subtle px-6 py-4 shrink-0">
          {/* Language selector */}
          <div className="mb-4">
            <label className="mb-2 block text-xs font-medium text-cockpit-label">Starting Language</label>
            <div className="flex gap-2">
              {LANGUAGES.map((l) => (
                <button
                  key={l.id}
                  onClick={() => setSelectedLanguage(l.id)}
                  className={`flex-1 rounded-lg border py-2 text-xs font-medium transition-colors ${
                    selectedLanguage === l.id
                      ? 'border-primary-500 bg-primary-500/10 text-primary-400'
                      : 'border-cockpit-border-subtle text-cockpit-dim hover:border-cockpit-border hover:text-cockpit-text-muted'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <button
              onClick={onClose}
              className="rounded-lg border border-cockpit-border-subtle px-4 py-2 text-sm font-medium text-cockpit-text-muted hover:bg-cockpit-surface-raised transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleStart}
              disabled={!canStart}
              className="flex items-center gap-2 rounded-lg bg-primary-600 px-5 py-2 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Start Coding Round
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
