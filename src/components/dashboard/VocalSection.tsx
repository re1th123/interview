import React from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip } from 'recharts';
import GaugeCircle from '../GaugeCircle';
import type { VocalMetrics } from '../../types';

interface Props {
  data: VocalMetrics;
  audioEnabled: boolean;
  processingDelay?: boolean;
}

function stressBadge(stress: string | null): React.ReactElement {
  if (!stress) return <span className="text-surface-400">—</span>;
  const colors: Record<string, string> = { low: 'bg-success/10 text-success', medium: 'bg-warning/10 text-warning', high: 'bg-error/10 text-error' };
  const icons: Record<string, string> = { low: 'Low', medium: 'Medium', high: 'High' };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colors[stress] ?? 'bg-surface-100 text-surface-500'}`}>
      {icons[stress] ?? stress}
    </span>
  );
}

export default function VocalSection({ data, audioEnabled, processingDelay }: Props) {
  // Check if we have any data
  const hasData = data.speechRateWPM !== null || data.vocalStress !== null || data.pauseFrequency !== null;

  if (!audioEnabled) {
    return (
      <div className="flex items-center justify-center py-8 text-sm italic text-surface-400">
        Audio analysis disabled for this session
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Processing delay indicator */}
      {processingDelay && (
        <div className="rounded-lg bg-primary-50 px-3 py-1.5 text-xs text-primary-600">
          Metrics updating with slight delay...
        </div>
      )}

      {/* No data yet message */}
      {!hasData && !processingDelay && (
        <p className="py-4 text-sm italic text-surface-400">
          Waiting for candidate audio data...
        </p>
      )}

      <div>
        <h4 className="mb-1 text-xs font-medium uppercase tracking-wider text-surface-500">Speech Rate (WPM)</h4>
        <span className="text-lg font-semibold tabular-nums text-surface-800 metric-value">
          {data.speechRateWPM ?? '—'}
        </span>
        {data.speechRateHistory.length > 0 && (
          <div className="mt-2">
            <ResponsiveContainer width="100%" height={50}>
              <LineChart data={data.speechRateHistory}>
                <XAxis dataKey="time" tick={{ fontSize: 9 }} />
                <YAxis hide domain={['dataMin - 5', 'dataMax + 5']} />
                <Tooltip contentStyle={{ fontSize: 11, padding: '4px 8px', borderRadius: 6, border: '1px solid #e2e8f0' }} />
                <Line type="monotone" dataKey="wpm" stroke="var(--color-primary-500)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-6">
        <div>
          <h4 className="mb-1 text-xs font-medium uppercase tracking-wider text-surface-500">Filler Word Count</h4>
          <span className="text-lg font-semibold tabular-nums text-surface-800 metric-value">{data.fillerWordCount ?? '—'}</span>
        </div>
        <div>
          <h4 className="mb-1 text-xs font-medium uppercase tracking-wider text-surface-500">Filler Rate /min</h4>
          <span className="text-lg font-semibold tabular-nums text-surface-800 metric-value">
            {data.fillerWordRate != null ? data.fillerWordRate.toFixed(1) : '—'}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-6">
        <div>
          <h4 className="mb-1 text-xs font-medium uppercase tracking-wider text-surface-500">Pause Frequency</h4>
          <span className="text-lg font-semibold tabular-nums text-surface-800 metric-value">{data.pauseFrequency ?? '—'}</span>
        </div>
        <div>
          <h4 className="mb-1 text-xs font-medium uppercase tracking-wider text-surface-500">Avg Pause Duration</h4>
          <span className="text-lg font-semibold tabular-nums text-surface-800 metric-value">
            {data.pauseDuration != null ? `${data.pauseDuration.toFixed(1)}s` : '—'}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-6">
        <div>
          <h4 className="mb-1 text-xs font-medium uppercase tracking-wider text-surface-500">Vocal Stress</h4>
          {stressBadge(data.vocalStress)}
        </div>
        <div>
          <h4 className="mb-1 text-xs font-medium uppercase tracking-wider text-surface-500">Response Latency</h4>
          <span className="text-lg font-semibold tabular-nums text-surface-800 metric-value">
            {data.responseLatency != null ? `${data.responseLatency.toFixed(1)}s` : '—'}
          </span>
        </div>
      </div>
    </div>
  );
}
