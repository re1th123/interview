import { AlertTriangle, Clock, Target, Activity } from 'lucide-react';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import type { OverviewMetrics, AlertEntry } from '../../types';
import type { DashboardTab } from './DashboardTabs';

interface Props {
  data: OverviewMetrics;
  answerCount?: number;
  lastUpdated?: string | null;
  /** ISO timestamps from each metric domain — drives domain pulse dots. */
  lastUpdatedByDomain?: Partial<Record<'jd' | 'linguistic' | 'vocal' | 'visual' | 'composite', string | null>>;
  /** Clicking a domain pulse dot or the score navigates to that tab. */
  onTabNavigate?: (tab: DashboardTab) => void;
  /** Optional color class applied to the session timer text (e.g. 'text-error' when nearing limit). */
  timerColorClass?: string;
}

const DOMAIN_LABELS: { key: 'jd' | 'linguistic' | 'vocal' | 'visual' | 'composite'; tab: DashboardTab; abbr: string }[] = [
  { key: 'jd', tab: 'jd', abbr: 'JD' },
  { key: 'linguistic', tab: 'linguistic', abbr: 'LX' },
  { key: 'vocal', tab: 'vocal', abbr: 'VC' },
  { key: 'visual', tab: 'visual', abbr: 'VS' },
  { key: 'composite', tab: 'composite', abbr: 'QT' },
];

function scoreColor(value: number | null): string {
  if (value == null) return 'text-cockpit-dim';
  if (value < 40) return 'text-error';
  if (value < 70) return 'text-warning';
  return 'text-secondary-400';
}

function scoreBand(value: number | null): string {
  if (value == null) return '—';
  if (value < 25) return 'Very Low';
  if (value < 45) return 'Low';
  if (value < 60) return 'Moderate';
  if (value < 75) return 'Mod-High';
  if (value < 90) return 'High';
  return 'Very High';
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const RECENCY_MS = 8_000;
function isRecent(ts: string | null | undefined): boolean {
  if (!ts) return false;
  const parsed = new Date(ts);
  if (isNaN(parsed.getTime())) return false;
  return Date.now() - parsed.getTime() < RECENCY_MS;
}

const alertIcon = (type: AlertEntry['type']) => {
  switch (type) {
    case 'silence': return <Clock className="h-3 w-3" />;
    case 'vocal_stress': return <Activity className="h-3 w-3" />;
    case 'engagement_drop': return <Activity className="h-3 w-3" />;
    case 'low_relevance': return <Target className="h-3 w-3" />;
    default: return <AlertTriangle className="h-3 w-3" />;
  }
};

const alertColor = (type: AlertEntry['type']): string => {
  switch (type) {
    case 'contradiction': return 'text-error';
    case 'vocal_stress': return 'text-error';
    case 'engagement_drop': return 'text-warning';
    case 'low_relevance': return 'text-warning';
    default: return 'text-cockpit-dim';
  }
};

export default function Tier1Strip({ data, answerCount, lastUpdated, lastUpdatedByDomain, onTabNavigate, timerColorClass }: Props) {
  const animatedScore = useAnimatedNumber(data.overallFitScore, 700);
  const scoreDisplay = animatedScore ?? data.overallFitScore;
  const activeAlerts = data.alerts.filter((a) => !a.acknowledged);

  return (
    <div className="flex items-center gap-3 px-4 py-2 border-b border-cockpit-border-subtle bg-cockpit-surface select-none">

      {/* Overall Fit Score — clickable, navigates to Composite tab */}
      <button
        className={`flex flex-col items-center justify-center focus-visible:outline-2 focus-visible:outline-primary-500 rounded transition-opacity ${onTabNavigate ? 'hover:opacity-80 cursor-pointer' : 'cursor-default'}`}
        onClick={() => onTabNavigate?.('composite')}
        title="Overall Fit Score — click to open Quotients tab"
        disabled={!onTabNavigate}
      >
        <span className={`text-2xl font-semibold font-mono tabular-nums leading-none ${scoreColor(data.overallFitScore)}`}>
          {data.overallFitScore != null ? Math.round(scoreDisplay ?? 0) : '—'}
        </span>
        <span className="text-[9px] font-medium tracking-wider uppercase text-cockpit-label mt-0.5">
          {data.overallFitScore != null ? scoreBand(data.overallFitScore) : 'No score'}
        </span>
      </button>

      <div className="h-8 w-px bg-cockpit-border-subtle shrink-0" />

      {/* Domain pulse dots */}
      {lastUpdatedByDomain && (
        <div className="flex items-center gap-2 shrink-0">
          {DOMAIN_LABELS.map(({ key, tab, abbr }) => {
            const live = isRecent(lastUpdatedByDomain[key]);
            return (
              <button
                key={key}
                onClick={() => onTabNavigate?.(tab)}
                title={`${abbr} domain${live ? ' — just updated' : ''}`}
                className="flex flex-col items-center gap-0.5 focus-visible:outline-2 focus-visible:outline-primary-500 rounded"
              >
                <span
                  className={`h-2 w-2 rounded-full transition-colors duration-500 ${
                    live
                      ? 'bg-secondary-400 domain-dot-live'
                      : 'bg-cockpit-border'
                  }`}
                  aria-hidden="true"
                />
                <span className="text-[8px] font-mono text-cockpit-dim">{abbr}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="h-8 w-px bg-cockpit-border-subtle shrink-0" />

      {/* Question Progress */}
      <div className="flex items-center gap-2 min-w-0 shrink-0">
        <div className="flex flex-col">
          <span className="text-[9px] font-medium tracking-wider uppercase text-cockpit-label">Question</span>
          <span className="text-sm font-mono tabular-nums text-cockpit-text">
            {data.questionProgress.current}/{data.questionProgress.total}
          </span>
        </div>
        <div className="h-6 w-px bg-cockpit-border-subtle" />
      </div>

      {/* Session Timer */}
      <div className="flex items-center gap-2 min-w-0 shrink-0">
        <div className="flex flex-col">
          <span className="text-[9px] font-medium tracking-wider uppercase text-cockpit-label">Time</span>
          <span className={`text-sm font-mono tabular-nums transition-colors ${timerColorClass ?? 'text-cockpit-text'}`}>{formatTimer(data.sessionTimer)}</span>
        </div>
        <div className="h-6 w-px bg-cockpit-border-subtle" />
      </div>

      {/* Alerts */}
      <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
        {activeAlerts.length === 0 ? (
          <span className="text-[10px] text-cockpit-dim">No alerts</span>
        ) : (
          <div className="flex gap-1.5 overflow-hidden">
            {activeAlerts.slice(0, 3).map((a) => (
              <span
                key={a.id}
                className={`inline-flex items-center gap-1 rounded bg-cockpit-surface-raised border border-cockpit-border-subtle px-2 py-1 text-[10px] font-medium ${alertColor(a.type)} shrink-0`}
                title={a.message}
              >
                {alertIcon(a.type)}
                <span className="truncate max-w-[120px]">{a.message}</span>
              </span>
            ))}
            {activeAlerts.length > 3 && (
              <span className="text-[10px] text-cockpit-dim self-center">+{activeAlerts.length - 3}</span>
            )}
          </div>
        )}
      </div>

      {/* Live freshness indicator */}
      <div className="flex items-center gap-2 shrink-0">
        {lastUpdated && (
          <span className="text-[10px] text-cockpit-dim font-mono">{lastUpdated}</span>
        )}
        <span className="live-indicator text-[10px] font-medium tracking-wider uppercase text-secondary-400">
          Live
        </span>
      </div>
    </div>
  );
}
