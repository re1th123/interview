import React from 'react';

interface ScoreBandProps {
  value: number | null;
  className?: string;
  showRange?: boolean;
}

export function getScoreBandText(value: number | null): string {
  if (value == null) return '—';
  if (value < 25) return 'Very Low';
  if (value < 45) return 'Low';
  if (value < 60) return 'Moderate';
  if (value < 75) return 'Moderate-High';
  if (value < 90) return 'High';
  return 'Very High';
}

export function getScoreBandTextWithRange(value: number | null): string {
  if (value == null) return '—';
  const band = getScoreBandText(value);
  if (value < 25) return `${band} (0–24)`;
  if (value < 45) return `${band} (25–44)`;
  if (value < 60) return `${band} (45–59)`;
  if (value < 75) return `${band} (60–74)`;
  if (value < 90) return `${band} (75–89)`;
  return `${band} (90–100)`;
}

export function getScoreBandColors(value: number | null): string {
  if (value === null) return 'bg-cockpit-surface-raised border-cockpit-border-subtle text-cockpit-dim';
  if (value < 45) return 'bg-error/10 border-error/20 text-error';
  if (value < 75) return 'bg-warning/10 border-warning/20 text-warning';
  return 'bg-success/10 border-success/20 text-success';
}

export default function ScoreBand({ value, className = '', showRange = false }: ScoreBandProps) {
  const text = showRange ? getScoreBandTextWithRange(value) : getScoreBandText(value);
  const colors = getScoreBandColors(value);

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold tracking-wide select-none ${colors} ${className}`}
    >
      {text}
    </span>
  );
}
