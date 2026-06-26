import GaugeCircle from '../GaugeCircle';
import MetricCard from './MetricCard';
import MetricSection from './MetricSection';
import type { VisualMetrics } from '../../types';

interface Props {
  data: VisualMetrics;
  visualConsented: boolean;
  noVideoSignal?: boolean;
  lowPerformance?: boolean;
}

export default function VisualTab({ data, visualConsented, noVideoSignal, lowPerformance }: Props) {
  // ── Guard states ──────────────────────────────────────────────────────────
  if (!visualConsented) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-12 text-center px-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-cockpit-surface-raised">
          <span className="text-lg">🔒</span>
        </div>
        <p className="text-sm text-cockpit-dim">Visual analysis requires consent</p>
        <p className="text-xs text-cockpit-dim/70">
          The candidate did not consent to visual analysis for this session.
        </p>
      </div>
    );
  }

  if (noVideoSignal) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
        <p className="text-sm text-cockpit-dim">No video signal detected</p>
        <p className="text-xs text-cockpit-dim/70">Camera may be off or not yet connected.</p>
      </div>
    );
  }

  if (lowPerformance) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-12 text-center px-6">
        <p className="text-sm text-cockpit-dim">Visual analysis paused</p>
        <p className="text-xs text-cockpit-dim/70">
          Frame processing is too slow on this device. Visual metrics are disabled to maintain call quality.
        </p>
      </div>
    );
  }

  const hasData = data.engagementScore != null || data.eyeContactPercentage != null;

  if (!hasData) {
    return (
      <div className="flex items-center justify-center py-12 text-sm text-cockpit-dim">
        Waiting for video data...
      </div>
    );
  }

  return (
    <div className="space-y-5 p-4">

      {/* ── Presence ── */}
      <MetricSection label="Presence">
        <div className="flex items-center justify-around gap-4 py-2">
          <GaugeCircle
            value={data.engagementScore}
            label="Engagement"
            size={100}
            strokeWidth={7}
          />
          <div className="h-14 w-px bg-cockpit-border-subtle" />
          <GaugeCircle
            value={data.eyeContactPercentage}
            label="Eye Contact"
            size={100}
            strokeWidth={7}
          />
        </div>
        <p className="text-[10px] text-cockpit-dim text-center italic">
          Engagement = eye contact + blink rate + smile frequency (heuristic, not validated)
        </p>
      </MetricSection>

      {/* ── Expressions ── */}
      <MetricSection label="Expressions" collapsible defaultCollapsed={false}>
        <div className="grid grid-cols-2 gap-3">
          <MetricCard
            label="Blink Rate"
            value={data.blinkRate}
            unit="/min"
            color={
              data.blinkRate != null && data.blinkRate >= 15 && data.blinkRate <= 20
                ? 'green'
                : data.blinkRate != null
                ? 'amber'
                : 'neutral'
            }
            sublabel={data.blinkRateContext}
            lastUpdated={data.lastUpdated}
            tooltip="Blinks per minute. Normal is 15–20/min. Elevated (>30/min) may indicate stress; suppressed (<10/min) may indicate intense focus."
          />
          <MetricCard
            label="Smile Frequency"
            value={data.smileFrequency}
            unit="%"
            color={
              data.smileFrequency != null && data.smileFrequency > 20
                ? 'green'
                : data.smileFrequency != null
                ? 'neutral'
                : 'neutral'
            }
            sublabel={
              data.smileFrequency != null
                ? data.smileFrequency > 30
                  ? 'Warm'
                  : data.smileFrequency > 10
                  ? 'Neutral'
                  : 'Reserved'
                : null
            }
            lastUpdated={data.lastUpdated}
            tooltip="Percentage of analyzed video frames with a detected smile — high mouth aspect ratio or raised lip corners."
          />
        </div>
      </MetricSection>

      {/* Privacy disclaimer — sticky footer feel */}
      <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface-raised/50 px-3 py-2">
        <p className="text-[10px] text-cockpit-dim">
          🔒 <strong>Processed locally</strong> — all facial analysis runs in the browser using MediaPipe.
          No video frames are sent to any server.
        </p>
      </div>
    </div>
  );
}
