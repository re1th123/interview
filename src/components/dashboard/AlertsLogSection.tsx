import { AlertTriangle, Clock, Target, Volume2, Eye, AlertCircle, Check } from 'lucide-react';
import type { AlertEntry } from '../../types';
import { useMetricsStore } from '../../stores/metricsStore';

interface Props {
  alerts: AlertEntry[];
  maxVisible?: number;
}

const ALERT_ICONS: Record<string, React.ElementType> = {
  silence: Clock,
  low_relevance: Target,
  vocal_stress: Volume2,
  engagement_drop: Eye,
  contradiction: AlertCircle,
};

const ALERT_COLORS: Record<string, string> = {
  silence: 'text-amber-400',
  low_relevance: 'text-warning',
  vocal_stress: 'text-error',
  engagement_drop: 'text-primary-400',
  contradiction: 'text-error',
};

export default function AlertsLogSection({ alerts, maxVisible = 3 }: Props) {
  const acknowledgeAlert = useMetricsStore((s) => s.acknowledgeAlert);

  if (alerts.length === 0) {
    return (
      <div className="flex items-center justify-center py-8 text-sm text-cockpit-dim">
        No alerts triggered during this session
      </div>
    );
  }

  const activeAlerts = alerts.filter((a) => !a.acknowledged);
  const acknowledgedAlerts = alerts.filter((a) => a.acknowledged);
  const visibleAlerts = activeAlerts.slice(-maxVisible);
  const hasMoreAlerts = activeAlerts.length > maxVisible;

  return (
    <div className="space-y-2">
      {hasMoreAlerts && (
        <div className="text-xs text-cockpit-dim text-center mb-2">
          Showing {maxVisible} of {activeAlerts.length} active alerts ({alerts.length} total)
        </div>
      )}
      {visibleAlerts.map((a) => {
        const Icon = ALERT_ICONS[a.type] || AlertTriangle;
        const iconColor = ALERT_COLORS[a.type] || 'text-warning';

        return (
          <div
            key={a.id}
            className="flex items-start gap-3 rounded-lg border border-cockpit-border-subtle bg-cockpit-surface p-3 text-sm group"
          >
            <Icon className={`h-4 w-4 shrink-0 ${iconColor}`} />
            <div className="flex-1 min-w-0">
              <span className="font-mono text-xs tabular-nums text-cockpit-dim">{a.timestamp}</span>
              <p className="mt-0.5 text-cockpit-text-muted">{a.message}</p>
            </div>
            <button
              onClick={() => acknowledgeAlert(a.id)}
              className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-cockpit-surface-raised rounded"
              aria-label="Acknowledge alert"
              title="Acknowledge (keeps in full log for summary)"
            >
              <Check className="h-3 w-3 text-secondary-400" />
            </button>
          </div>
        );
      })}
      {visibleAlerts.length === 0 && acknowledgedAlerts.length > 0 && (
        <div className="text-sm text-cockpit-dim text-center py-4">
          All alerts acknowledged ({acknowledgedAlerts.length} in full log)
        </div>
      )}
      {acknowledgedAlerts.length > 0 && (
        <div className="pt-2 border-t border-cockpit-border-subtle mt-2">
          <div className="text-xs text-cockpit-dim mb-2">Acknowledged ({acknowledgedAlerts.length})</div>
          {acknowledgedAlerts.slice(-3).map((a) => (
            <div
              key={a.id}
              className="flex items-start gap-3 rounded-lg border border-cockpit-border-subtle bg-cockpit-surface p-2 text-sm opacity-60"
            >
              <Check className="h-3 w-3 shrink-0 text-secondary-400" />
              <div className="flex-1 min-w-0">
                <span className="font-mono text-xs tabular-nums text-cockpit-dim">{a.timestamp}</span>
                <p className="mt-0.5 text-cockpit-text-muted text-xs">{a.message}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
