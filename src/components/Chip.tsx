import React from 'react';
import { X } from 'lucide-react';

interface ChipProps {
  label: string;
  variant?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'neutral' | 'interactive';
  onRemove?: () => void;
  onClick?: () => void;
  className?: string;
  active?: boolean;
  icon?: React.ComponentType<{ className?: string }>;
}

export default function Chip({
  label,
  variant = 'neutral',
  onRemove,
  onClick,
  className = '',
  active = false,
  icon: Icon,
}: ChipProps) {
  const baseStyle =
    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold select-none transition-all';

  const variants = {
    neutral: 'border-cockpit-border-subtle bg-cockpit-surface text-cockpit-text-muted',
    primary: 'border-primary-500/20 bg-primary-500/10 text-primary-300',
    secondary: 'border-secondary-500/20 bg-secondary-500/10 text-secondary-300',
    success: 'border-success/20 bg-success/10 text-success',
    warning: 'border-warning/20 bg-warning/10 text-warning',
    danger: 'border-error/20 bg-error/10 text-error',
    interactive: active
      ? 'border-primary-500 bg-primary-600 text-white cursor-pointer'
      : 'border-cockpit-border-subtle bg-cockpit-surface hover:bg-cockpit-surface-hover text-cockpit-text-muted cursor-pointer',
  };

  const isClickable = !!onClick || variant === 'interactive';

  return (
    <span
      onClick={onClick}
      className={`${baseStyle} ${variants[variant]} ${
        isClickable ? 'cursor-pointer hover:brightness-110 active:scale-[0.98]' : ''
      } ${className}`}
    >
      {Icon && <Icon className="h-3 w-3 shrink-0" />}
      <span className="truncate max-w-[150px]">{label}</span>
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="shrink-0 p-0.5 rounded-full hover:bg-white/15 text-current transition-colors cursor-pointer"
          aria-label={`Remove ${label}`}
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </span>
  );
}
