import React from 'react';

interface ScoreBarProps {
  value: number;
  max?: number;
  label?: string;
  className?: string;
  colorClass?: string;
  showFraction?: boolean;
}

export default function ScoreBar({
  value,
  max = 100,
  label,
  className = '',
  colorClass = 'bg-primary-500',
  showFraction = false,
}: ScoreBarProps) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;

  return (
    <div className={`w-full space-y-1 ${className}`} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
      {label && (
        <div className="flex justify-between items-center text-[10px] font-semibold uppercase tracking-wider text-cockpit-label select-none">
          <span>{label}</span>
          {showFraction && (
            <span className="font-mono text-cockpit-text">
              {value}/{max}
            </span>
          )}
        </div>
      )}
      <div className="flex items-center gap-2">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-cockpit-surface-raised border border-cockpit-border-subtle">
          <div
            className={`h-full rounded-full transition-all duration-500 ease-out ${colorClass}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        {!label && showFraction && (
          <span className="text-[10px] font-semibold font-mono text-cockpit-text select-none">
            {value}/{max}
          </span>
        )}
      </div>
    </div>
  );
}
