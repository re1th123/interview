import React from 'react';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';

interface ScoreGaugeProps {
  value: number | null;
  max?: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  className?: string;
  animate?: boolean;
}

function getGaugeColor(value: number | null): string {
  if (value == null) return 'text-cockpit-dim';
  if (value < 45) return 'text-error';
  if (value < 75) return 'text-warning';
  return 'text-success';
}

export default function ScoreGauge({
  value,
  max = 100,
  size = 72,
  strokeWidth = 6,
  label,
  className = '',
  animate = true,
}: ScoreGaugeProps) {
  const animatedValue = useAnimatedNumber(animate ? value : null, 700);
  const displayValue = animate ? (animatedValue ?? value) : value;

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = displayValue != null ? Math.min(Math.max(displayValue / max, 0), 1) : 0;
  const dashOffset = circumference * (1 - pct);
  const strokeColor = getGaugeColor(value);

  return (
    <div className={`flex flex-col items-center justify-center gap-1 ${className}`} role="meter" aria-valuenow={value ?? 0} aria-valuemin={0} aria-valuemax={max} aria-label={label ?? 'Score gauge'}>
      <div className="relative animate-fade-in" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-cockpit-surface-raised"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            className={`transition-all duration-500 ease-out ${strokeColor}`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`text-base font-bold font-mono leading-none tracking-tight ${strokeColor}`}>
            {value != null ? Math.round(displayValue ?? 0) : '—'}
          </span>
        </div>
      </div>
      {label && (
        <span className="text-[9px] font-bold uppercase tracking-wider text-cockpit-label mt-0.5 select-none">{label}</span>
      )}
    </div>
  );
}
