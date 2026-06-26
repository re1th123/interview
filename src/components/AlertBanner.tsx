import { AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

interface AlertBannerProps {
  message: string;
  severity?: 'info' | 'warning' | 'danger';
  onDismiss?: () => void;
  className?: string;
}

export default function AlertBanner({
  message,
  severity = 'info',
  onDismiss,
  className = '',
}: AlertBannerProps) {
  const configs = {
    info: {
      icon: Info,
      bg: 'bg-primary-500/10 border-primary-500/20 text-primary-300',
      iconColor: 'text-primary-400',
      role: 'status',
    },
    warning: {
      icon: AlertTriangle,
      bg: 'bg-warning/10 border-warning/20 text-warning',
      iconColor: 'text-warning',
      role: 'status',
    },
    danger: {
      icon: AlertCircle,
      bg: 'bg-error/10 border-error/20 text-error',
      iconColor: 'text-error',
      role: 'alert',
    },
  };

  const c = configs[severity];
  const Icon = c.icon;

  return (
    <div
      role={c.role}
      className={`flex items-start gap-2.5 rounded-xl border p-4 text-xs leading-relaxed transition-all ${c.bg} ${className}`}
    >
      <Icon className={`h-4.5 w-4.5 shrink-0 mt-0.5 ${c.iconColor}`} />
      <div className="flex-1 min-w-0 pr-1">{message}</div>
      {onDismiss && (
        <button
          onClick={onDismiss}
          className="shrink-0 p-0.5 rounded-md hover:bg-white/10 text-current transition-colors focus-visible:outline-2 focus-visible:outline-primary-500 cursor-pointer"
          aria-label="Dismiss alert"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
