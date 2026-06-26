import { useMetricsStore } from '../../stores/metricsStore';
import type { DashboardTab } from './DashboardTabs';

interface Props {
  activeTab: DashboardTab;
  onTabChange: (tab: DashboardTab) => void;
}

const DOMAINS: { tab: DashboardTab; label: string }[] = [
  { tab: 'jd', label: 'JD-Fit' },
  { tab: 'linguistic', label: 'Language' },
  { tab: 'vocal', label: 'Vocal' },
  { tab: 'visual', label: 'Visual' },
  { tab: 'composite', label: 'Quotients' },
];

function scoreColor(v: number | null): string {
  if (v == null) return 'text-cockpit-dim';
  if (v < 40) return 'text-error';
  if (v < 70) return 'text-warning';
  return 'text-secondary-400';
}

/** Compute a representative single score for the vocal domain. */
function computeVocalScore(
  speechRateWPM: number | null,
  vocalStress: 'low' | 'medium' | 'high' | null,
  articulationClarity: number | null,
  enthusiasmScore: number | null,
): number | null {
  const values: number[] = [];
  if (speechRateWPM != null) {
    values.push(speechRateWPM >= 120 && speechRateWPM <= 160 ? 80 : speechRateWPM >= 100 && speechRateWPM <= 180 ? 60 : 40);
  }
  if (vocalStress != null) {
    values.push(vocalStress === 'low' ? 80 : vocalStress === 'medium' ? 50 : 25);
  }
  if (articulationClarity != null) values.push(articulationClarity);
  if (enthusiasmScore != null) values.push(enthusiasmScore);
  if (values.length === 0) return null;
  return Math.round(values.reduce((a, b) => a + b, 0) / values.length);
}

export default function DomainSummaryStrip({ activeTab, onTabChange }: Props) {
  const jdFit = useMetricsStore((s) => s.jdFit);
  const linguistic = useMetricsStore((s) => s.linguistic);
  const vocal = useMetricsStore((s) => s.vocal);
  const visual = useMetricsStore((s) => s.visual);
  const composite = useMetricsStore((s) => s.composite);

  const compositeAvg =
    composite.indices.length > 0
      ? (() => {
          const valid = composite.indices.filter((i) => i.value != null);
          return valid.length > 0
            ? Math.round(valid.reduce((a, i) => a + (i.value ?? 0), 0) / valid.length)
            : null;
        })()
      : null;

  const vocalScore = computeVocalScore(
    vocal.speechRateWPM,
    vocal.vocalStress,
    vocal.articulationClarity,
    vocal.enthusiasmScore,
  );

  const scores: Record<DashboardTab, number | null> = {
    jd: jdFit.skillMatchPercentage,
    linguistic: linguistic.logicalCoherence,
    vocal: vocalScore,
    visual: visual.engagementScore,
    composite: compositeAvg,
    alerts: null,
    transcript: null,
    coding: null,
  };

  return (
    <div className="flex border-b border-cockpit-border-subtle bg-cockpit-surface overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
      {DOMAINS.map(({ tab, label }) => {
        const score = scores[tab];
        const isActive = activeTab === tab;
        return (
          <button
            key={tab}
            onClick={() => onTabChange(tab)}
            title={`Switch to ${label}`}
            className={`flex flex-1 min-w-[60px] shrink-0 flex-col items-center gap-0.5 px-2 py-2 transition-colors ${
              isActive
                ? 'bg-cockpit-surface-raised'
                : 'hover:bg-cockpit-surface-hover'
            }`}
          >
            <span
              className={`text-[13px] font-bold font-mono tabular-nums leading-none ${scoreColor(score)}`}
            >
              {score != null ? score : '—'}
            </span>
            <span
              className={`text-[9px] font-semibold tracking-wider uppercase ${
                isActive ? 'text-cockpit-text-muted' : 'text-cockpit-dim'
              }`}
            >
              {label}
            </span>
            {/* Active tab underline */}
            <span
              className={`mt-0.5 h-0.5 w-4/5 rounded-full transition-all duration-200 ${
                isActive ? 'bg-primary-400 opacity-100' : 'opacity-0'
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}
