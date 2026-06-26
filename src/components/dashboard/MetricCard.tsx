import { useState, useEffect, useRef } from 'react';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { ChevronDown, TrendingUp, TrendingDown, Minus, Info } from 'lucide-react';

interface Props {
  label: string;
  value: number | null;
  unit?: string;
  max?: number;
  color?: 'green' | 'amber' | 'red' | 'neutral' | 'blue';
  sublabel?: string | null;
  stale?: boolean;
  detail?: React.ReactNode;
  animate?: boolean;
  className?: string;
  /** Short explanation of what this metric measures — shown on hover. */
  tooltip?: string;
  /** ISO timestamp of the last update; drives the freshness pulse animation. */
  lastUpdated?: string | null;
  /** Direction of recent change; renders a small trend icon next to the value. */
  trend?: 'up' | 'down' | 'stable' | null;
  /** Makes the whole card clickable — used to open a DrillDownPanel. */
  onClick?: () => void;
}

const colorMap: Record<string, string> = {
  green: 'text-secondary-400',
  amber: 'text-warning',
  red: 'text-error',
  neutral: 'text-cockpit-text',
  blue: 'text-primary-400',
};

const badgeBgMap: Record<string, string> = {
  green: 'bg-secondary-500/10 text-secondary-400',
  amber: 'bg-warning/10 text-warning',
  red: 'bg-error/10 text-error',
  neutral: 'bg-cockpit-surface-raised text-cockpit-dim',
  blue: 'bg-primary-500/10 text-primary-400',
};

const trendColorMap: Record<string, string> = {
  up: 'text-secondary-400',
  down: 'text-error',
  stable: 'text-cockpit-dim',
};

export default function MetricCard({
  label,
  value,
  unit = '',
  max = 100,
  color = 'neutral',
  sublabel,
  stale = false,
  detail,
  animate = true,
  className = '',
  tooltip,
  lastUpdated,
  trend,
  onClick,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const animated = useAnimatedNumber(animate ? value : null, 500);
  const display = animate ? (animated ?? value) : value;

  const colorClass = colorMap[color] ?? colorMap.neutral;
  const badgeClass = badgeBgMap[color] ?? badgeBgMap.neutral;

  // ── Freshness pulse ───────────────────────────────────────────────────
  const prevLastUpdated = useRef<string | null | undefined>(lastUpdated);
  const [isPulsing, setIsPulsing] = useState(false);

  useEffect(() => {
    if (lastUpdated && lastUpdated !== prevLastUpdated.current) {
      prevLastUpdated.current = lastUpdated;
      setIsPulsing(true);
      const t = setTimeout(() => setIsPulsing(false), 1700);
      return () => clearTimeout(t);
    }
  }, [lastUpdated]);

  // ── Stale / no-data state ─────────────────────────────────────────────
  if (stale || value === null) {
    return (
      <div className={`relative rounded-lg border border-cockpit-border-subtle bg-cockpit-surface p-3 ${className}`}>
        {isPulsing && <span className="card-fresh-ring" key={lastUpdated} aria-hidden="true" />}
        <div className="text-[10px] font-medium tracking-wide uppercase text-cockpit-dim">{label}</div>
        <div className="mt-1 flex items-center gap-2">
          <span className="text-sm font-mono text-cockpit-dim">—</span>
          <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium bg-cockpit-surface-raised text-cockpit-dim">
            {stale ? 'Stale' : 'No data'}
          </span>
        </div>
      </div>
    );
  }

  // ── Normal state ──────────────────────────────────────────────────────
  const interactiveClass = onClick
    ? 'cursor-pointer hover:border-cockpit-border hover:bg-cockpit-surface-hover'
    : 'hover:border-cockpit-border';

  return (
    <div
      className={`relative rounded-lg border border-cockpit-border-subtle bg-cockpit-surface p-3 transition-colors ${interactiveClass} ${className}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } } : undefined}
    >
      {/* Freshness ring — mounts fresh each time lastUpdated changes */}
      {isPulsing && <span className="card-fresh-ring" key={lastUpdated} aria-hidden="true" />}

      {/* Header row */}
      <div className="flex items-center justify-between gap-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[10px] font-medium tracking-wide uppercase text-cockpit-label truncate">
            {label}
          </span>
          {/* Tooltip */}
          {tooltip && (
            <div className="group/tip relative shrink-0">
              <Info className="h-2.5 w-2.5 text-cockpit-dim/60 hover:text-cockpit-dim cursor-help transition-colors" />
              <div className="absolute bottom-full left-0 z-30 mb-1.5 w-52 origin-bottom-left scale-95 rounded-md border border-cockpit-border-subtle bg-cockpit-surface-raised px-2.5 py-2 text-[10px] leading-relaxed text-cockpit-text-muted shadow-xl opacity-0 pointer-events-none transition-all duration-150 group-hover/tip:opacity-100 group-hover/tip:scale-100">
                {tooltip}
                <div className="absolute left-1.5 top-full h-0 w-0 border-x-4 border-x-transparent border-t-4 border-t-cockpit-border-subtle" />
              </div>
            </div>
          )}
        </div>
        {/* Detail expand — stop propagation so it doesn't fire card onClick */}
        {detail && (
          <button
            onClick={(e) => { e.stopPropagation(); setExpanded(!expanded); }}
            className="shrink-0 text-cockpit-dim hover:text-cockpit-text-muted transition-colors"
            aria-label={expanded ? 'Hide detail' : 'Show detail'}
            aria-expanded={expanded}
          >
            <ChevronDown className={`h-3 w-3 transition-transform ${expanded ? 'rotate-180' : ''}`} />
          </button>
        )}
      </div>

      {/* Value row */}
      <div className="mt-1 flex items-baseline gap-1.5">
        <span className={`text-2xl font-semibold font-mono tabular-nums leading-none ${colorClass}`}>
          {Math.round(display ?? 0)}{unit}
        </span>
        {/* Trend indicator */}
        {trend && trend !== null && (
          <span className={`flex items-center ${trendColorMap[trend]}`}>
            {trend === 'up' && <TrendingUp className="h-3 w-3" />}
            {trend === 'down' && <TrendingDown className="h-3 w-3" />}
            {trend === 'stable' && <Minus className="h-3 w-3" />}
          </span>
        )}
        {sublabel && (
          <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium ${badgeClass}`}>
            {sublabel}
          </span>
        )}
      </div>

      {/* Expandable detail */}
      {expanded && detail && (
        <div className="mt-2 border-t border-cockpit-border-subtle pt-2 text-xs text-cockpit-text-muted">
          {detail}
        </div>
      )}
    </div>
  );
}
