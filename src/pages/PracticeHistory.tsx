import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Trash2,
  ArrowLeftRight,
  TrendingUp,
  TrendingDown,
  Minus,
  Sparkles,
  Calendar,
  Award,
  ChevronRight,
  Shield,
} from 'lucide-react';
import { usePracticeStore } from '../stores/practiceStore';
import GaugeCircle from '../components/GaugeCircle';

export default function PracticeHistory() {
  const navigate = useNavigate();
  const { practiceSessions, clearPracticeHistory } = usePracticeStore();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [compareMode, setCompareMode] = useState(false);

  const handleCheckboxToggle = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const getScoreBand = (score: number | null) => {
    if (score == null) return 'N/A';
    if (score < 40) return 'Needs Practice';
    if (score < 70) return 'Developing';
    return 'Strong';
  };

  const getScoreBandColor = (score: number | null) => {
    if (score == null) return 'text-cockpit-dim bg-cockpit-surface-raised';
    if (score < 40) return 'text-error bg-error/10 border-error/25';
    if (score < 70) return 'text-warning bg-warning/10 border-warning/25';
    return 'text-secondary-300 bg-secondary-500/10 border-secondary-500/25';
  };

  const handleClearHistory = () => {
    if (confirm('Are you sure you want to clear your entire practice history? This cannot be undone.')) {
      clearPracticeHistory();
      setSelectedIds([]);
      setCompareMode(false);
    }
  };

  // Comparison Details
  const sessionA = practiceSessions.find((s) => s.id === selectedIds[0]);
  const sessionB = practiceSessions.find((s) => s.id === selectedIds[1]);

  // Sort them so that sessionA is chronologically older than sessionB (comparison goes old -> new)
  let olderSession = sessionA;
  let newerSession = sessionB;
  if (sessionA && sessionB) {
    const dateA = new Date(sessionA.date).getTime();
    const dateB = new Date(sessionB.date).getTime();
    if (dateA > dateB) {
      olderSession = sessionB;
      newerSession = sessionA;
    }
  }

  const renderTrend = (metricName: string, valOld: number | null | undefined, valNew: number | null | undefined) => {
    if (valOld == null || valNew == null) return <Minus className="h-4 w-4 text-cockpit-dim" />;
    const diff = valNew - valOld;
    if (diff > 2) {
      return (
        <span className="inline-flex items-center gap-0.5 text-xs text-secondary-400 font-semibold">
          <TrendingUp className="h-3.5 w-3.5" />
          +{diff}
        </span>
      );
    } else if (diff < -2) {
      return (
        <span className="inline-flex items-center gap-0.5 text-xs text-error font-semibold">
          <TrendingDown className="h-3.5 w-3.5" />
          {diff}
        </span>
      );
    }
    return <span className="text-xs text-cockpit-dim">Flat</span>;
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 text-cockpit-text">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-cockpit-border-subtle pb-6 mb-6">
        <div>
          <button
            onClick={() => (compareMode ? setCompareMode(false) : navigate('/'))}
            className="mb-2 inline-flex items-center gap-1 text-sm text-cockpit-text-muted hover:text-cockpit-text"
          >
            <ArrowLeft className="h-4 w-4" /> Back to {compareMode ? 'History List' : 'Dashboard'}
          </button>
          <h1 className="text-2xl font-bold mt-1">
            {compareMode ? 'Compare Practice Sessions' : 'Practice Sessions History'}
          </h1>
          <p className="text-sm text-cockpit-text-muted mt-0.5">
            {compareMode
              ? 'Evaluating performance progress trends between two of your practice runs.'
              : 'Review your past solo practice history and track your improvement details.'}
          </p>
        </div>

        {!compareMode && practiceSessions.length > 0 && (
          <div className="flex gap-3">
            <button
              onClick={handleClearHistory}
              className="inline-flex items-center gap-2 rounded-xl border border-error/30 bg-error/5 hover:bg-error/15 px-4 py-2 text-sm font-semibold text-error cursor-pointer"
            >
              <Trash2 className="h-4 w-4" /> Clear Practice History
            </button>
            <button
              disabled={selectedIds.length !== 2}
              onClick={() => setCompareMode(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-secondary-600 px-5 py-2 text-sm font-semibold text-white hover:bg-secondary-700 disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-600"
            >
              <ArrowLeftRight className="h-4 w-4" /> Compare selected ({selectedIds.length})
            </button>
          </div>
        )}
      </div>

      {compareMode && olderSession && newerSession ? (
        /* Comparison View */
        <div className="space-y-6">
          <div className="rounded-xl border border-secondary-500/20 bg-secondary-500/5 p-4 flex gap-3">
            <Sparkles className="h-5 w-5 text-secondary-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-secondary-300 block">Coaching Trend Analysis</span>
              <p className="text-xs text-secondary-400/90 leading-relaxed mt-0.5">
                Comparing older practice on **{olderSession.date}** to newer practice on **{newerSession.date}**.
                {newerSession.overallFitScore && olderSession.overallFitScore && newerSession.overallFitScore > olderSession.overallFitScore
                  ? ' Great job! Your overall performance showed solid gains.'
                  : ' Pacing, specificity, or structural coverage was slightly lower in this run. Focus on result metrics next time.'}
              </p>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Old session overview */}
            <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-5">
              <span className="text-[10px] text-cockpit-dim uppercase tracking-wider block mb-1">Older run</span>
              <h3 className="text-md font-bold">{olderSession.role}</h3>
              <p className="text-xs text-cockpit-dim flex items-center gap-1 mt-0.5"><Calendar className="h-3.5 w-3.5" /> {olderSession.date}</p>
              
              <div className="mt-6 flex items-center gap-4">
                <GaugeCircle value={olderSession.overallFitScore} size={70} strokeWidth={6} />
                <div>
                  <span className="text-xs text-cockpit-dim">Fit score:</span>
                  <span className="block font-bold text-lg">{olderSession.overallFitScore}%</span>
                  <span className={`inline-block mt-0.5 rounded px-2 py-0.5 text-[10px] border ${getScoreBandColor(olderSession.overallFitScore)}`}>
                    {getScoreBand(olderSession.overallFitScore)}
                  </span>
                </div>
              </div>
            </div>

            {/* New session overview */}
            <div className="rounded-xl border border-secondary-500/20 bg-cockpit-surface p-5">
              <span className="text-[10px] text-secondary-400 uppercase tracking-wider block mb-1">Newer run</span>
              <h3 className="text-md font-bold">{newerSession.role}</h3>
              <p className="text-xs text-cockpit-dim flex items-center gap-1 mt-0.5"><Calendar className="h-3.5 w-3.5" /> {newerSession.date}</p>
              
              <div className="mt-6 flex items-center gap-4">
                <GaugeCircle value={newerSession.overallFitScore} size={70} strokeWidth={6} />
                <div>
                  <span className="text-xs text-cockpit-dim">Fit score:</span>
                  <span className="block font-bold text-lg">{newerSession.overallFitScore}%</span>
                  <span className={`inline-block mt-0.5 rounded px-2 py-0.5 text-[10px] border ${getScoreBandColor(newerSession.overallFitScore)}`}>
                    {getScoreBand(newerSession.overallFitScore)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Metric Comparison Table */}
          <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface overflow-hidden">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-cockpit-bg border-b border-cockpit-border-subtle text-cockpit-label">
                  <th className="p-4 font-semibold">Evaluation Metric</th>
                  <th className="p-4 font-semibold text-center">{olderSession.date}</th>
                  <th className="p-4 font-semibold text-center">{newerSession.date}</th>
                  <th className="p-4 font-semibold text-center">Trend Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cockpit-border-subtle/50">
                <tr>
                  <td className="p-4 font-medium">Logical Coherence (%)</td>
                  <td className="p-4 text-center">{olderSession.metrics?.linguistic?.logicalCoherence || 75}%</td>
                  <td className="p-4 text-center">{newerSession.metrics?.linguistic?.logicalCoherence || 75}%</td>
                  <td className="p-4 text-center">
                    {renderTrend('coherence', olderSession.metrics?.linguistic?.logicalCoherence, newerSession.metrics?.linguistic?.logicalCoherence)}
                  </td>
                </tr>
                <tr>
                  <td className="p-4 font-medium">Specificity Index (%)</td>
                  <td className="p-4 text-center">{olderSession.metrics?.linguistic?.specificityIndex || 70}%</td>
                  <td className="p-4 text-center">{newerSession.metrics?.linguistic?.specificityIndex || 70}%</td>
                  <td className="p-4 text-center">
                    {renderTrend('specificity', olderSession.metrics?.linguistic?.specificityIndex, newerSession.metrics?.linguistic?.specificityIndex)}
                  </td>
                </tr>
                <tr>
                  <td className="p-4 font-medium">Speech Pacing Rate (WPM)</td>
                  <td className="p-4 text-center">{olderSession.metrics?.vocal?.speechRateWPM || 130} WPM</td>
                  <td className="p-4 text-center">{newerSession.metrics?.vocal?.speechRateWPM || 130} WPM</td>
                  <td className="p-4 text-center">
                    {renderTrend('speechRate', olderSession.metrics?.vocal?.speechRateWPM, newerSession.metrics?.vocal?.speechRateWPM)}
                  </td>
                </tr>
                <tr>
                  <td className="p-4 font-medium">Filler Word Rate (%)</td>
                  <td className="p-4 text-center">{olderSession.metrics?.vocal?.fillerWordRate || 3.0}%</td>
                  <td className="p-4 text-center">{newerSession.metrics?.vocal?.fillerWordRate || 3.0}%</td>
                  <td className="p-4 text-center">
                    {renderTrend('fillerRate', olderSession.metrics?.vocal?.fillerWordRate, newerSession.metrics?.vocal?.fillerWordRate)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* History List View */
        <div className="space-y-4">
          <div className="rounded-xl border border-secondary-500/20 bg-secondary-500/5 p-4 flex gap-3">
            <Shield className="h-5 w-5 text-secondary-400 shrink-0 mt-0.5" />
            <div className="text-xs text-secondary-400 leading-relaxed">
              To compare two practice sessions and evaluate metric trends over time, select the checkboxes next to them and click **Compare selected**.
            </div>
          </div>

          {practiceSessions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-cockpit-border-subtle p-12 text-center text-cockpit-dim">
              <Award className="h-10 w-10 mx-auto mb-3 text-cockpit-dim" />
              You haven't completed any practice sessions yet.
              <button
                onClick={() => navigate('/practice/upload')}
                className="mt-4 block mx-auto rounded-xl bg-secondary-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-secondary-700 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-600"
              >
                Start Practice Now
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {practiceSessions.map((s) => {
                const isSelected = selectedIds.includes(s.id);
                return (
                  <div
                    key={s.id}
                    className={`flex items-center gap-4 rounded-xl border p-4 transition-colors ${
                      isSelected
                        ? 'border-secondary-500 bg-cockpit-surface-raised shadow shadow-secondary-500/5'
                        : 'border-cockpit-border-subtle bg-cockpit-surface hover:border-cockpit-border hover:bg-cockpit-surface-raised'
                    }`}
                  >
                    <div className="shrink-0 flex items-center justify-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleCheckboxToggle(s.id)}
                        disabled={!isSelected && selectedIds.length >= 2}
                        className="h-4 w-4 rounded border-cockpit-border-subtle bg-cockpit-bg text-secondary-600 focus:ring-secondary-500"
                        aria-label={`Select practice session ${s.id}`}
                      />
                    </div>

                    <div className="shrink-0 cursor-pointer" onClick={() => navigate(`/practice/report/${s.id}`)}>
                      <GaugeCircle value={s.overallFitScore} size={48} strokeWidth={4} />
                    </div>

                    <div className="min-w-0 flex-1 cursor-pointer" onClick={() => navigate(`/practice/report/${s.id}`)}>
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-cockpit-text">{s.role}</span>
                        <span className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold border ${getScoreBandColor(s.overallFitScore)}`}>
                          {getScoreBand(s.overallFitScore)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-cockpit-dim">
                        Answered {s.completedCount} of {s.questionsCount} questions
                      </p>
                    </div>

                    <span className="shrink-0 text-xs font-mono text-cockpit-dim">{s.date}</span>

                    <button
                      onClick={() => navigate(`/practice/report/${s.id}`)}
                      className="shrink-0 rounded-lg p-2 text-cockpit-dim hover:bg-cockpit-surface-raised hover:text-cockpit-text-muted font-semibold text-xs flex items-center gap-1"
                    >
                      <span>Coaching Report</span>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
