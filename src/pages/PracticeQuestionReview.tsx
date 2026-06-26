import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUp,
  ArrowDown,
  Trash2,
  Plus,
  RefreshCw,
  ArrowRight,
  HelpCircle,
  Edit2,
  Check,
} from 'lucide-react';
import { usePracticeStore } from '../stores/practiceStore';
import type { PracticeQuestion } from '../types';

export default function PracticeQuestionReview() {
  const navigate = useNavigate();
  const { activePractice, setQuestions, incrementRegenerations } = usePracticeStore();
  const [newQuestionText, setNewQuestionText] = useState('');
  const [newQuestionType, setNewQuestionType] = useState<PracticeQuestion['type']>('behavioral');
  const [newQuestionSkill, setNewQuestionSkill] = useState('');
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [isRegenerating, setIsRegenerating] = useState(false);

  const questions = activePractice.questions;

  const handleMove = (index: number, direction: 'up' | 'down') => {
    const nextIndex = direction === 'up' ? index - 1 : index + 1;
    if (nextIndex < 0 || nextIndex >= questions.length) return;

    const reordered = [...questions];
    const item = reordered[index];
    const nextItem = reordered[nextIndex];
    if (item && nextItem) {
      reordered[index] = nextItem;
      reordered[nextIndex] = item;
      setQuestions(reordered);
    }
  };

  const handleDelete = (id: string) => {
    setQuestions(questions.filter((q) => q.id !== id));
  };

  const handleAddCustom = () => {
    if (!newQuestionText.trim()) return;
    const newQ: PracticeQuestion = {
      id: `custom-${Date.now()}`,
      text: newQuestionText.trim(),
      type: newQuestionType,
      mappedSkillOrResponsibility: newQuestionSkill.trim() || 'Custom Requirement',
      difficulty: 'moderate',
    };
    setQuestions([...questions, newQ]);
    setNewQuestionText('');
    setNewQuestionSkill('');
  };

  const startEditing = (q: PracticeQuestion) => {
    setEditingId(q.id);
    setEditingText(q.text);
  };

  const saveEdit = (id: string) => {
    setQuestions(
      questions.map((q) => (q.id === id ? { ...q, text: editingText.trim() } : q))
    );
    setEditingId(null);
    setEditingText('');
  };

  const handleRegenerate = async () => {
    if (activePractice.regenerationsCount >= 3) return;

    setIsRegenerating(true);
    incrementRegenerations();

    // Simulate different questions being generated on retry
    setTimeout(() => {
      const regeneratedQuestions: PracticeQuestion[] = questions.map((q, idx) => ({
        ...q,
        id: `reg-${activePractice.regenerationsCount}-${idx}`,
        text: `Alternative: ${q.text.replace(/Alternative: /g, '').replace(/Describe a time/g, 'Can you share a scenario')} (Variation #${activePractice.regenerationsCount + 1})`,
      }));

      setQuestions(regeneratedQuestions);
      setIsRegenerating(false);
    }, 1500);
  };

  const getDifficultyColor = (diff: string) => {
    switch (diff) {
      case 'warm-up': return 'bg-green-500/10 text-green-300 border-green-500/20';
      case 'moderate': return 'bg-amber-500/10 text-amber-300 border-amber-500/20';
      case 'challenging': return 'bg-red-500/10 text-red-300 border-red-500/20';
      default: return 'bg-secondary-500/10 text-secondary-300 border-secondary-500/20';
    }
  };

  const getTypeBadge = (type: string) => {
    const labels: Record<string, string> = {
      behavioral: 'Behavioral',
      technical: 'Technical',
      situational: 'Situational',
      culture: 'Culture/Values',
    };
    return labels[type] ?? type;
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 text-cockpit-text">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Review Practice Questions</h1>
          <p className="mt-1 text-sm text-cockpit-text-muted">
            Take a moment to review these — you can reorder, remove, or add questions before starting.
          </p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => navigate('/practice/upload')}
            className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface px-4 py-2 text-sm font-medium hover:bg-cockpit-surface-raised cursor-pointer"
          >
            Back
          </button>
          <button
            onClick={() => navigate('/practice/consent')}
            disabled={questions.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-secondary-600 to-success px-6 py-2 text-sm font-semibold text-white hover:from-secondary-700 hover:to-success/90 disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-600"
          >
            Proceed to Consent
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Questions List */}
        <div className="md:col-span-2 space-y-4">
          {questions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-cockpit-border-subtle p-8 text-center text-cockpit-dim">
              No questions in this set. Add custom questions on the right to start.
            </div>
          ) : (
            questions.map((q, index) => (
              <div
                key={q.id}
                className="group relative rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-5 shadow-sm transition-all hover:border-secondary-500/30"
              >
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="rounded-full border px-2.5 py-0.5 text-[10px] font-semibold bg-secondary-500/10 text-secondary-300 border-secondary-500/20">
                    {getTypeBadge(q.type)}
                  </span>
                  <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${getDifficultyColor(q.difficulty)}`}>
                    {q.difficulty}
                  </span>
                  {q.mappedSkillOrResponsibility && (
                    <span className="text-[10px] text-cockpit-dim font-mono truncate max-w-[200px]">
                      Maps to: {q.mappedSkillOrResponsibility}
                    </span>
                  )}
                </div>

                {editingId === q.id ? (
                  <div className="flex gap-2 mt-2">
                    <textarea
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      className="flex-1 rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-2 text-xs text-cockpit-text focus:outline-none focus:ring-1 focus:ring-secondary-500"
                      rows={2}
                    />
                    <button
                      onClick={() => saveEdit(q.id)}
                      className="rounded-lg bg-secondary-600 p-2 text-white hover:bg-secondary-700 cursor-pointer focus-visible:outline-2 focus-visible:outline-secondary-500"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <p className="text-sm font-medium text-cockpit-text leading-relaxed">{q.text}</p>
                )}

                {/* Edit & Reorder panel */}
                <div className="mt-4 flex items-center justify-between border-t border-cockpit-border-subtle pt-3 opacity-80 group-hover:opacity-100 transition-opacity">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => startEditing(q)}
                      className="inline-flex items-center gap-1 rounded p-1 text-xs text-cockpit-dim hover:text-secondary-400 hover:bg-cockpit-bg focus-visible:outline-2 focus-visible:outline-secondary-500"
                      title="Edit Question Text"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={() => handleDelete(q.id)}
                      className="inline-flex items-center gap-1 rounded p-1 text-xs text-cockpit-dim hover:text-error hover:bg-cockpit-bg"
                      title="Delete Question"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      disabled={index === 0}
                      onClick={() => handleMove(index, 'up')}
                      className="rounded p-1 text-cockpit-dim hover:text-secondary-400 hover:bg-cockpit-bg disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-secondary-500"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      disabled={index === questions.length - 1}
                      onClick={() => handleMove(index, 'down')}
                      className="rounded p-1 text-cockpit-dim hover:text-secondary-400 hover:bg-cockpit-bg disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-secondary-500"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Custom Actions Panel */}
        <div className="space-y-6">
          {/* Add Custom Question Card */}
          <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-5 shadow-sm">
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-3">
              <Plus className="h-4 w-4 text-secondary-400" />
              Add Custom Question
            </h3>
            <div className="space-y-3">
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wider text-cockpit-label">Question Text</label>
                <textarea
                  value={newQuestionText}
                  onChange={(e) => setNewQuestionText(e.target.value)}
                  placeholder="Type your own custom question..."
                  rows={3}
                  className="mt-1 w-full rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-2 text-xs focus:border-secondary-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wider text-cockpit-label">Category</label>
                <select
                  value={newQuestionType}
                  onChange={(e) => setNewQuestionType(e.target.value as PracticeQuestion['type'])}
                  className="mt-1 w-full rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-2 text-xs focus:outline-none"
                >
                  <option value="behavioral">Behavioral</option>
                  <option value="technical">Technical</option>
                  <option value="situational">Situational</option>
                  <option value="culture">Culture / Values</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wider text-cockpit-label">Mapped Skill (Optional)</label>
                <input
                  type="text"
                  value={newQuestionSkill}
                  onChange={(e) => setNewQuestionSkill(e.target.value)}
                  placeholder="e.g. React hooks"
                  className="mt-1 w-full rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-2 text-xs focus:outline-none"
                />
              </div>

              <button
                onClick={handleAddCustom}
                disabled={!newQuestionText.trim()}
                className="w-full inline-flex justify-center items-center gap-1.5 rounded-lg bg-secondary-600 py-2 text-xs font-semibold text-white hover:bg-secondary-700 disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-600"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Question
              </button>
            </div>
          </div>

          {/* Regenerate Card */}
          <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-5 shadow-sm">
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-2">
              <RefreshCw className="h-4 w-4 text-secondary-400" />
              Regenerate Questions
            </h3>
            <p className="text-xs text-cockpit-dim mb-3">
              Need a completely different set of questions? Re-run Groq. You have{' '}
              <strong className="text-secondary-400">{3 - activePractice.regenerationsCount}</strong> remaining runs.
            </p>
            <button
              onClick={handleRegenerate}
              disabled={activePractice.regenerationsCount >= 3 || isRegenerating}
              className="w-full inline-flex justify-center items-center gap-2 rounded-lg border border-cockpit-border-subtle bg-cockpit-bg py-2.5 text-xs font-semibold hover:bg-cockpit-surface-raised cursor-pointer disabled:opacity-40"
            >
              {isRegenerating ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 animate-spin text-secondary-400" />
                  Regenerating...
                </>
              ) : (
                <>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Generate Different Questions
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
