import { useMemo } from 'react';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';

interface Props {
  value: number | null;
  max?: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  colorClass?: string;
  unit?: string;
  sublabel?: string;
  showLabel?: boolean;
  animate?: boolean;
}

function scoreColor(value: number | null): string {
  if (value == null) return 'text-cockpit-dim';
  if (value < 40) return 'text-error';
  if (value < 70) return 'text-warning';
  return 'text-success';
}

export default function GaugeCircle({
  value,
  max = 100,
  size = 80,
  strokeWidth = 6,
  label,
  colorClass,
  unit = '',
  sublabel,
  showLabel = true,
  animate = true,
}: Props) {
  const animatedValue = useAnimatedNumber(animate ? value : null, 600);
  const displayValue = animate ? (animatedValue ?? value) : value;

  const radius = (size - strokeWidth) / 2;
  const circumference = useMemo(() => 2 * Math.PI * radius, [radius]);
  const pct = displayValue != null ? Math.min(Math.max((displayValue / max), 0), 1) : 0;
  const dashOffset = circumference * (1 - pct);
  const dynamicColor = colorClass ?? scoreColor(value);

  return (
    <div className="flex flex-col items-center gap-1" role="meter" aria-valuenow={value ?? 0} aria-valuemin={0} aria-valuemax={max} aria-label={label ?? 'Score gauge'}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-cockpit-gauge-track"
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
          className={`gauge-circle ${dynamicColor}`}
        />
      </svg>
      <span className={`text-lg font-semibold tabular-nums font-mono metric-value ${dynamicColor}`}>
        {value != null ? `${Math.round(displayValue ?? 0)}${unit}` : '—'}
      </span>
      {showLabel && label && (
        <span className="text-[10px] font-medium tracking-wide uppercase text-cockpit-label">{label}</span>
      )}
      {sublabel && (
        <span className="text-[10px] text-cockpit-dim">{sublabel}</span>
      )}
    </div>
  );
}
