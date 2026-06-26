import { AlertTriangle, Clock, MessageSquare, Info } from 'lucide-react';
import GaugeCircle from '../GaugeCircle';
import ProgressBar from '../ProgressBar';
import type { OverviewMetrics, AlertEntry } from '../../types';

interface Props {
  data: OverviewMetrics;
  answerCount?: number;
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function scoreToRange(value: number | null): string {
  if (value == null) return '—';
  if (value < 25) return '0-25';
  if (value < 45) return '25-45';
  if (value < 60) return '45-60';
  if (value < 75) return '60-75';
  if (value < 90) return '75-90';
  return '90-100';
}

function scoreColorLabel(value: number | null): { text: string; className: string } {
  if (value == null) return { text: 'Calculating...', className: 'text-cockpit-dim' };
  if (value < 45) return { text: 'Below Average', className: 'text-error' };
  if (value < 60) return { text: 'Moderate', className: 'text-warning' };
  if (value < 75) return { text: 'Good', className: 'text-primary-400' };
  return { text: 'Strong', className: 'text-secondary-400' };
}

export default function OverviewSection({ data, answerCount }: Props) {
  const colorLabel = scoreColorLabel(data.overallFitScore);
  const scoreRange = scoreToRange(data.overallFitScore);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start gap-6">
        <div className="flex flex-col items-center">
          <GaugeCircle
            value={data.overallFitScore}
            size={100}
            strokeWidth={8}
            label="Overall Fit"
          />
          <span className={`mt-1 text-xs font-medium ${colorLabel.className}`}>
            {data.overallFitScore !== null ? scoreRange : '—'}
          </span>
          <span className="text-[10px] text-cockpit-dim">
            {data.overallFitScore !== null ? colorLabel.text : 'Gathering data...'}
          </span>
        </div>

        <div className="min-w-[200px] flex-1">
          <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-cockpit-label">
            <AlertTriangle className="h-3.5 w-3.5" /> Live Alerts
          </div>
          {data.alerts.length === 0 ? (
            <p className="mt-1.5 text-sm italic text-cockpit-dim">No alerts yet</p>
          ) : (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {data.alerts.slice(0, 3).map((a: AlertEntry) => (
                <span
                  key={a.id}
                  className="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2.5 py-1 text-xs text-warning"
                >
                  <AlertTriangle className="h-3 w-3" />
                  {a.message.length > 35 ? a.message.slice(0, 35) + '...' : a.message}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Score explanation */}
      {data.overallFitScore !== null && (
        <div className="flex items-start gap-2 rounded-lg bg-cockpit-bg border border-cockpit-border-subtle p-2.5 text-xs text-cockpit-text-muted">
          <Info className="h-4 w-4 shrink-0 text-cockpit-dim mt-0.5" />
          <div>
            Overall Fit combines JD skill match (50% weight) with behavioral quotients.
            Shown as range due to heuristic nature.
            {answerCount !== undefined && answerCount < 3 && (
              <span className="block mt-1 text-cockpit-dim">
                Based on {answerCount} answer{answerCount === 1 ? '' : 's'} — scores will stabilize with more data.
              </span>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-6 border-t border-cockpit-border-subtle pt-4">
        <div className="flex items-center gap-2 text-sm">
          <Clock className="h-4 w-4 text-cockpit-dim" />
          <span className="font-mono tabular-nums text-cockpit-text">{formatTimer(data.sessionTimer)}</span>
        </div>
        <div className="flex min-w-[200px] flex-1 items-start gap-2">
          <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-cockpit-dim" />
          <span className="text-sm text-cockpit-text-muted">
            {data.currentQuestion ?? 'No question active'}
          </span>
        </div>
      </div>

      <ProgressBar
        value={data.questionProgress.current}
        max={data.questionProgress.total}
        label={`Question ${data.questionProgress.current} of ${data.questionProgress.total}`}
        colorClass={data.questionProgress.current >= data.questionProgress.total * 0.7 ? 'bg-secondary-400' : 'bg-primary-400'}
      />
    </div>
  );
}
