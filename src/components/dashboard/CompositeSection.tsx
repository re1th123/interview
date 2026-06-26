import { Info } from 'lucide-react';
import type { CompositeIndices, CompositeIndex } from '../../types';

interface Props {
  data: CompositeIndices;
  answerCount?: number;
}

function getScoreColor(value: number | null): string {
  if (value == null) return 'text-surface-400';
  if (value < 45) return 'text-error';
  if (value < 75) return 'text-warning';
  return 'text-success';
}

function getScoreBand(value: number | null): string {
  if (value == null) return '—';
  if (value < 25) return 'Very Low';
  if (value < 45) return 'Low';
  if (value < 60) return 'Moderate';
  if (value < 75) return 'Moderate-High';
  if (value < 90) return 'High';
  return 'Very High';
}

function scoreToRange(value: number | null): string {
  if (value == null) return '—';
  if (value < 25) return '0-25';
  if (value < 45) return '25-45';
  if (value < 60) return '45-60';
  if (value < 75) return '60-75';
  if (value < 90) return '75-90';
  return '90-100';
}

function getContributingInputsLabel(key: string, inputs?: string[]): string | null {
  if (!inputs || inputs.length === 0) return null;

  const sourceLabels: Record<string, string> = {
    linguistic: 'transcript',
    vocal: 'vocal',
    visual: 'visual',
    transcript: 'transcript',
    jdFit: 'JD fit',
    composite: 'quotients',
  };

  const labels = inputs.map(i => sourceLabels[i] || i);
  const uniqueLabels = [...new Set(labels)];

  // Check if visual is included
  const hasVisual = inputs.includes('visual');

  if (hasVisual && uniqueLabels.length > 1) {
    return `based on: ${uniqueLabels.join(', ')} (incl. visual)`;
  } else if (!hasVisual && uniqueLabels.length > 0) {
    return `based on: ${uniqueLabels.join(', ')}`;
  }

  return null;
}

function IndexCard({ idx }: { idx: CompositeIndex }) {
  const valueRange = scoreToRange(idx.value);
  const band = getScoreBand(idx.value);
  const colorClass = getScoreColor(idx.value);
  const inputsLabel = getContributingInputsLabel(idx.key, (idx as any).contributingInputs);

  return (
    <div className="rounded-lg border border-surface-100 bg-surface-50 p-3">
      <div className="flex items-start justify-between">
        <div className="text-xs font-medium text-surface-500">{idx.label}</div>
        <div className="group relative">
          <Info className="h-3 w-3 text-surface-400 cursor-help" />
          <div className="absolute bottom-full right-0 mb-2 hidden w-48 rounded-lg bg-surface-800 px-2 py-1.5 text-[10px] text-white shadow-lg group-hover:block z-10">
            {idx.key === 'iq_proxy' 
              ? 'Heuristic label for observable reasoning patterns in this context, NOT a validated intelligence measure.'
              : 'Heuristic composite, not validated psychometric measure. Scores shown as ranges reflecting uncertainty.'}
          </div>
        </div>
      </div>

      <div className={`mt-1 text-xl font-bold tabular-nums ${colorClass}`}>
        {valueRange}
      </div>

      <div className="text-[10px] text-surface-400">
        {band}
      </div>

      {idx.interpretation && (
        <p className="mt-1.5 text-[10px] leading-tight text-surface-500">
          {idx.interpretation}
        </p>
      )}

      {inputsLabel && (
        <p className="mt-1 text-[9px] text-surface-400">
          {inputsLabel}
        </p>
      )}
    </div>
  );
}

export default function CompositeSection({ data, answerCount }: Props) {
  // Show gathering state if not enough answers
  if (answerCount !== undefined && answerCount < 2) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center">
        <div className="mb-2 h-8 w-8 animate-pulse rounded-full bg-surface-200" />
        <p className="text-sm italic text-surface-400">
          Gathering data...
        </p>
        <p className="mt-1 text-xs text-surface-300">
          Need at least 2 completed answers for reliable scoring.
        </p>
      </div>
    );
  }

  // Show empty state if no indices
  if (data.indices.length === 0) {
    return (
      <div className="flex items-center justify-center py-8 text-sm italic text-surface-400">
        Calculating composite scores...
      </div>
    );
  }

  // Check if all scores are null (insufficient data)
  const allNull = data.indices.every(idx => idx.value === null);

  if (allNull) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center">
        <p className="text-sm italic text-surface-400">
          Insufficient data for reliable scoring
        </p>
        <p className="mt-1 text-xs text-surface-300">
          More conversation data needed to compute quotients.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {data.indices.map((idx) => (
          <IndexCard key={idx.key} idx={idx} />
        ))}
      </div>

      <p className="text-[10px] text-surface-400">
        Scores are heuristic composites shown as ranges. Heuristic, not validated psychometric instruments.
      </p>
    </div>
  );
}
