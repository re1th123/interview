import { Check, Circle, Minus, Info } from 'lucide-react';
import GaugeCircle from '../GaugeCircle';
import ProgressBar from '../ProgressBar';
import type { JDFitMetrics } from '../../types';

interface Props {
  data: JDFitMetrics;
}

const statusIcon = (status: 'covered' | 'partial' | 'uncovered') => {
  if (status === 'covered') return <Check className="h-3.5 w-3.5 text-success" aria-label="Covered" />;
  if (status === 'partial') return <Minus className="h-3.5 w-3.5 text-warning" aria-label="Partially covered" />;
  return <Circle className="h-3.5 w-3.5 text-surface-300" aria-label="Not yet covered" />;
};

const statusLabel = (s: string) =>
  s === 'covered' ? 'Covered' : s === 'partial' ? 'Partial' : 'Not yet covered';

export default function JDFitSection({ data }: Props) {
  const alignBadge = (alignment: string | null) => {
    if (!alignment) return <span className="text-surface-400">—</span>;
    const colors: Record<string, string> = {
      matched: 'bg-success/10 text-success',
      under: 'bg-warning/10 text-warning',
      over: 'bg-primary-50 text-primary-600',
    };
    const labels: Record<string, string> = { matched: 'Match', under: 'Under', over: 'Over' };
    return (
      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colors[alignment] ?? 'bg-surface-100 text-surface-500'}`}>
        {labels[alignment] ?? alignment}
      </span>
    );
  };

  const scoringModeLabel = (mode: string) => {
    if (mode === 'embedding') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-xs font-medium text-success">
          <span className="h-1.5 w-1.5 rounded-full bg-success" />
          Embedding Mode
        </span>
      );
    }
    if (mode === 'chat_fallback') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2 py-0.5 text-xs font-medium text-warning" title="Embedding API unavailable or rate-limited. Using chat-based relevance scoring instead.">
          <Info className="h-3 w-3" />
          Chat Fallback Mode
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-surface-100 px-2 py-0.5 text-xs font-medium text-surface-500">
        <span className="h-1.5 w-1.5 rounded-full bg-surface-400" />
        Unavailable
      </span>
    );
  };

  if (data.skillCoverage.length === 0 && data.skillMatchPercentage == null) {
    return <p className="py-4 text-sm italic text-surface-400">No skills extracted yet</p>;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-4">
        {scoringModeLabel(data.scoringMode)}
      </div>

      <div className="flex flex-wrap gap-6">
        <GaugeCircle value={data.skillMatchPercentage} label="Skill Match" colorClass={undefined} />
        <GaugeCircle value={data.jdRelevanceCurrent} label="Current Answer" colorClass={undefined} />
        <GaugeCircle value={data.jdRelevanceAverage} label="Running Average" colorClass={undefined} />
      </div>

      <div>
        <h4 className="mb-2 text-xs font-medium uppercase tracking-wider text-surface-500">Skill Coverage</h4>
        <div className="flex flex-wrap gap-2">
          {data.skillCoverage.map((s) => (
            <span
              key={s.skill}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                s.status === 'covered'
                  ? 'bg-success/10 text-success'
                  : s.status === 'partial'
                  ? 'bg-warning/10 text-warning'
                  : 'bg-surface-100 text-surface-400'
              }`}
              title={statusLabel(s.status)}
            >
              {statusIcon(s.status)}
              {s.skill}
            </span>
          ))}
        </div>
      </div>

      <ProgressBar
        value={data.responsibilityCoverage.addressed}
        max={data.responsibilityCoverage.total}
        label="Responsibility Coverage"
      />

      <div>
        <h4 className="mb-1 text-xs font-medium uppercase tracking-wider text-surface-500">Experience-Level Alignment</h4>
        {alignBadge(data.experienceAlignment)}
      </div>
    </div>
  );
}
