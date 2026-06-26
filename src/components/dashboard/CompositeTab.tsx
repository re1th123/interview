import { Info } from 'lucide-react';
import RadarChart from '../RadarChart';
import MetricSection from './MetricSection';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import type { CompositeIndices, CompositeIndex } from '../../types';
import usePersonalitySignals from '../../hooks/usePersonalitySignals';
import PersonalitySignalsSection from './PersonalitySignalsSection';

interface Props {
  data: CompositeIndices;
  answerCount?: number;
}

function getScoreColor(value: number | null): string {
  if (value == null) return 'text-cockpit-dim';
  if (value < 45) return 'text-error';
  if (value < 75) return 'text-warning';
  return 'text-secondary-400';
}

function getScoreBand(value: number | null): string {
  if (value == null) return '—';
  if (value < 25) return 'Very Low';
  if (value < 45) return 'Low';
  if (value < 60) return 'Moderate';
  if (value < 75) return 'Mod-High';
  if (value < 90) return 'High';
  return 'Very High';
}

function scoreToRange(value: number | null): string {
  if (value === null) return '—';
  if (value < 25) return '0–25';
  if (value < 45) return '25–45';
  if (value < 60) return '45–60';
  if (value < 75) return '60–75';
  if (value < 90) return '75–90';
  return '90–100';
}

function getCardColor(value: number | null): 'green' | 'amber' | 'red' | 'neutral' {
  if (value === null) return 'neutral';
  if (value < 45) return 'red';
  if (value < 75) return 'amber';
  return 'green';
}

function getSublabel(value: number | null): string | null {
  if (value === null) return null;
  if (value < 45) return 'Needs work';
  if (value < 75) return 'Adequate';
  return 'Strong';
}

// Short labels for radar chart vertices
const SHORT_LABELS: Record<string, string> = {
  comm: 'Comm',
  eq: 'EQ',
  aq: 'AQ',
  cq: 'CQ',
  conf: 'Conf',
  wq: 'WQ',
  iq_proxy: 'IQ*',
  overall: 'Fit',
};

export default function CompositeTab({ data, answerCount }: Props) {
  const { signals } = usePersonalitySignals();

  if (answerCount !== undefined && answerCount < 2) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="mb-2 h-8 w-8 animate-pulse rounded-full bg-cockpit-surface-raised" />
        <p className="text-sm text-cockpit-dim">Gathering data...</p>
        <p className="mt-1 text-xs text-cockpit-dim">Need at least 2 completed answers for reliable scoring.</p>
      </div>
    );
  }

  if (data.indices.length === 0) {
    return (
      <div className="flex items-center justify-center py-12 text-sm text-cockpit-dim">
        Calculating composite scores...
      </div>
    );
  }

  const allNull = data.indices.every((idx) => idx.value === null);
  if (allNull) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <p className="text-sm text-cockpit-dim">Insufficient data for reliable scoring</p>
        <p className="mt-1 text-xs text-cockpit-dim">More conversation data needed to compute quotients.</p>
      </div>
    );
  }

  const radarValues = data.indices.map((i) => i.value ?? 0);
  const radarLabels = data.indices.map((i) => SHORT_LABELS[i.key] ?? i.key.slice(0, 4));

  return (
    <div className="space-y-5 p-4">

      {/* ── Behavioral Profile (Radar) ── */}
      {radarValues.length >= 3 && (
        <MetricSection label="Behavioral Profile">
          <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface-raised/40 p-4 flex justify-center">
            <RadarChart values={radarValues} labels={radarLabels} size={200} />
          </div>
        </MetricSection>
      )}

      {/* ── Quotient Indices ── */}
      <MetricSection label="Quotient Indices">
        <div className="grid grid-cols-2 gap-3">
          {data.indices.map((idx) => (
            <CompositeCard key={idx.key} idx={idx} />
          ))}
        </div>
        <p className="text-[10px] text-cockpit-dim mt-1">
          Heuristic composites shown as score ranges. Not validated psychometric instruments.
        </p>
      </MetricSection>

      {/* ── Language Personality Signals (collapsible) ── */}
      <MetricSection
        label="Language Personality Signals"
        collapsible
        defaultCollapsed
        storageKey="composite-personality-signals"
      >
        <PersonalitySignalsSection data={signals} />
      </MetricSection>
    </div>
  );
}

function CompositeCard({ idx }: { idx: CompositeIndex }) {
  const animated = useAnimatedNumber(idx.value, 600);
  const display = animated ?? idx.value;
  const colorClass = getScoreColor(idx.value);
  const cardColor = getCardColor(idx.value);
  const sublabel = getSublabel(idx.value);
  const band = getScoreBand(idx.value);

  const badgeColorClass =
    cardColor === 'green'
      ? 'bg-secondary-500/10 text-secondary-400'
      : cardColor === 'amber'
      ? 'bg-warning/10 text-warning'
      : cardColor === 'red'
      ? 'bg-error/10 text-error'
      : 'bg-cockpit-surface-raised text-cockpit-dim';

  return (
    <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface p-3 hover:border-cockpit-border transition-colors">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-medium tracking-wide uppercase text-cockpit-label">
          {idx.label}
        </span>
        <div className="group relative">
          <Info className="h-3 w-3 text-cockpit-dim cursor-help" />
          <div className="absolute bottom-full right-0 mb-2 hidden w-52 rounded-lg bg-cockpit-surface-raised border border-cockpit-border-subtle px-2 py-1.5 text-[10px] text-cockpit-text shadow-xl group-hover:block z-10 leading-relaxed">
            {idx.key === 'iq_proxy'
              ? 'Heuristic label for observable reasoning patterns in this interview context. NOT a validated intelligence measure.'
              : 'Heuristic composite of behavioural signals. Not a validated psychometric measure. Shown as a range reflecting score uncertainty.'}
          </div>
        </div>
      </div>

      {/* Score as range */}
      <div className="mt-1.5 flex items-baseline gap-2">
        <span className={`text-[26px] font-semibold font-mono tabular-nums leading-none ${colorClass}`}>
          {idx.value != null ? scoreToRange(idx.value) : '—'}
        </span>
        {sublabel && (
          <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium ${badgeColorClass}`}>
            {sublabel}
          </span>
        )}
      </div>

      {/* Band label */}
      <p className="mt-0.5 text-[10px] text-cockpit-dim">{band}</p>

      {/* Interpretation */}
      {idx.interpretation && (
        <p className="mt-1.5 text-[10px] leading-tight text-cockpit-dim">{idx.interpretation}</p>
      )}

      {/* Contributing inputs */}
      {idx.contributingInputs && idx.contributingInputs.length > 0 && (
        <p className="mt-1 text-[9px] text-cockpit-dim">
          Based on: {idx.contributingInputs.join(', ')}
        </p>
      )}
    </div>
  );
}
