import { useState } from 'react';
import { Clock, Target, Volume2, Eye, AlertCircle, CheckCircle2, Trash2 } from 'lucide-react';
import { useMetricsStore } from '../../stores/metricsStore';
import type { AlertEntry } from '../../types';

interface Props {
  alerts: AlertEntry[];
}

type Filter = 'all' | 'active' | 'acknowledged';

const alertIcon = (type: AlertEntry['type']) => {
  switch (type) {
    case 'silence': return <Clock className="h-3.5 w-3.5 shrink-0" />;
    case 'low_relevance': return <Target className="h-3.5 w-3.5 shrink-0" />;
    case 'vocal_stress': return <Volume2 className="h-3.5 w-3.5 shrink-0" />;
    case 'engagement_drop': return <Eye className="h-3.5 w-3.5 shrink-0" />;
    default: return <AlertCircle className="h-3.5 w-3.5 shrink-0" />;
  }
};

const alertBorderColor = (type: AlertEntry['type']): string => {
  switch (type) {
    case 'contradiction':
    case 'vocal_stress': return 'border-l-error';
    case 'engagement_drop':
    case 'low_relevance': return 'border-l-warning';
    default: return 'border-l-cockpit-border';
  }
};

const alertTextColor = (type: AlertEntry['type']): string => {
  switch (type) {
    case 'contradiction':
    case 'vocal_stress': return 'text-error';
    case 'engagement_drop':
    case 'low_relevance': return 'text-warning';
    default: return 'text-cockpit-dim';
  }
};

export default function AlertsTab({ alerts }: Props) {
  const acknowledgeAlert = useMetricsStore((s) => s.acknowledgeAlert);
  const [filter, setFilter] = useState<Filter>('all');

  const active = alerts.filter((a) => !a.acknowledged);
  const acknowledged = alerts.filter((a) => a.acknowledged);

  const displayed =
    filter === 'active'
      ? active
      : filter === 'acknowledged'
      ? acknowledged
      : alerts;

  const clearAll = () => {
    acknowledged.forEach((a) => acknowledgeAlert(a.id));
    active.forEach((a) => acknowledgeAlert(a.id));
  };

  return (
    <div className="flex flex-col h-full">
      {/* Filter row */}
      <div className="flex items-center justify-between border-b border-cockpit-border-subtle px-4 py-2 shrink-0">
        <div className="flex gap-1">
          {(['all', 'active', 'acknowledged'] as Filter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors capitalize ${
                filter === f
                  ? 'bg-cockpit-surface-raised text-cockpit-text'
                  : 'text-cockpit-dim hover:text-cockpit-text-muted'
              }`}
            >
              {f}
              {f === 'active' && active.length > 0 && (
                <span className="ml-1 rounded-full bg-error/20 px-1.5 py-0.5 text-[9px] font-semibold text-error">
                  {active.length}
                </span>
              )}
            </button>
          ))}
        </div>
        {acknowledged.length > 0 && (
          <button
            onClick={clearAll}
            className="flex items-center gap-1 text-[10px] text-cockpit-dim hover:text-cockpit-text-muted transition-colors"
            title="Mark all alerts as acknowledged"
          >
            <Trash2 className="h-3 w-3" />
            Clear all
          </button>
        )}
      </div>

      {/* Alerts list */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {displayed.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
            <CheckCircle2 className="h-8 w-8 text-cockpit-border" />
            <p className="text-sm text-cockpit-dim">
              {filter === 'active' ? 'No active alerts' : filter === 'acknowledged' ? 'No acknowledged alerts' : 'No alerts yet'}
            </p>
          </div>
        )}

        {/* Active alerts */}
        {filter !== 'acknowledged' && active.length > 0 && (
          <div className="space-y-2">
            {filter === 'all' && (
              <p className="text-[10px] font-semibold uppercase tracking-wider text-cockpit-label">
                Active ({active.length})
              </p>
            )}
            {active.slice(0, filter === 'all' ? 10 : undefined).map((alert) => (
              <AlertRow key={alert.id} alert={alert} onAcknowledge={acknowledgeAlert} />
            ))}
          </div>
        )}

        {/* Divider */}
        {filter === 'all' && active.length > 0 && acknowledged.length > 0 && (
          <div className="h-px bg-cockpit-border-subtle my-3" />
        )}

        {/* Acknowledged alerts */}
        {filter !== 'active' && acknowledged.length > 0 && (
          <div className="space-y-2">
            {filter === 'all' && (
              <p className="text-[10px] font-semibold uppercase tracking-wider text-cockpit-label">
                Acknowledged ({acknowledged.length})
              </p>
            )}
            {acknowledged.map((alert) => (
              <div
                key={alert.id}
                className="flex items-start gap-2.5 rounded-lg border border-l-2 border-cockpit-border-subtle border-l-cockpit-border bg-cockpit-surface p-3 opacity-40"
              >
                <span className="text-cockpit-dim mt-0.5">{alertIcon(alert.type)}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-cockpit-dim truncate">{alert.message}</p>
                  <p className="text-[10px] text-cockpit-dim/60 font-mono">{alert.timestamp}</p>
                </div>
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-cockpit-dim/50 mt-0.5" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function AlertRow({ alert, onAcknowledge }: { alert: AlertEntry; onAcknowledge: (id: string) => void }) {
  const textColor = alertTextColor(alert.type);
  const borderColor = alertBorderColor(alert.type);

  return (
    <div className={`group flex items-start gap-2.5 rounded-lg border border-l-2 border-cockpit-border-subtle ${borderColor} bg-cockpit-surface p-3 transition-colors hover:bg-cockpit-surface-hover`}>
      <span className={`mt-0.5 ${textColor}`}>{alertIcon(alert.type)}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[12px] text-cockpit-text-muted leading-snug">{alert.message}</p>
        <p className="mt-0.5 text-[10px] text-cockpit-dim font-mono">{alert.timestamp}</p>
      </div>
      {/* Acknowledge button — visible on hover */}
      <button
        onClick={() => onAcknowledge(alert.id)}
        className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity rounded p-1 text-cockpit-dim hover:bg-cockpit-surface-raised hover:text-secondary-400"
        title="Mark as acknowledged"
        aria-label="Acknowledge alert"
      >
        <CheckCircle2 className="h-4 w-4" />
      </button>
    </div>
  );
}
