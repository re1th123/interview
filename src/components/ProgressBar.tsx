interface Props {
  value: number;
  max: number;
  label?: string;
  showFraction?: boolean;
  colorClass?: string;
}

export default function ProgressBar({
  value,
  max,
  label,
  showFraction = true,
  colorClass = 'bg-primary-500',
}: Props) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;

  return (
    <div role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
      {label && <div className="mb-1 text-xs font-medium text-cockpit-label">{label}</div>}
      <div className="flex items-center gap-2">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-cockpit-gauge-track">
          <div
            className={`h-full rounded-full transition-all duration-700 ${colorClass}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        {showFraction && (
          <span className="text-xs font-medium tabular-nums text-cockpit-dim font-mono">
            {value}/{max}
          </span>
        )}
      </div>
    </div>
  );
}
