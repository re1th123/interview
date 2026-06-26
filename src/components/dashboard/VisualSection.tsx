import { Info } from 'lucide-react';
import GaugeCircle from '../GaugeCircle';
import type { VisualMetrics } from '../../types';

interface Props {
  data: VisualMetrics;
  visualConsented: boolean;
  noVideoSignal?: boolean;
  lowPerformance?: boolean;
}

export default function VisualSection({ data, visualConsented, noVideoSignal, lowPerformance }: Props) {
  // Consent not granted - do not process or show any visual data
  if (!visualConsented) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center">
        <div className="mb-3 rounded-lg bg-surface-100 p-3">
          <div className="mx-auto h-8 w-8 rounded-full bg-surface-200" />
        </div>
        <p className="text-sm italic text-surface-400">
          Visual analysis disabled — not consented
        </p>
        <p className="mt-1 text-xs text-surface-300">
          Candidate did not consent to visual/facial analysis for this session.
        </p>
      </div>
    );
  }

  // Consent granted but video not available
  if (noVideoSignal) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center">
        <div className="mb-3 rounded-lg bg-surface-100 p-3">
          <div className="mx-auto h-8 w-8 rounded-full bg-surface-200" />
        </div>
        <p className="text-sm italic text-surface-400">
          No video signal available
        </p>
        <p className="mt-1 text-xs text-surface-300">
          Camera is off or video call is in audio-only mode.
        </p>
      </div>
    );
  }

  // Device performance too low for real-time analysis
  if (lowPerformance) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center">
        <div className="mb-3 rounded-lg bg-warning/10 p-3">
          <div className="mx-auto h-8 w-8 rounded-full bg-warning/20" />
        </div>
        <p className="text-sm italic text-warning">
          Visual analysis disabled — device performance insufficient
        </p>
        <p className="mt-1 text-xs text-surface-400">
          This device cannot process facial analysis in real-time without affecting call quality.
        </p>
      </div>
    );
  }

  // Check if we have usable data
  const hasData = data.eyeContactPercentage !== null || data.engagementScore !== null;

  if (!hasData) {
    return (
      <div className="flex flex-col items-center justify-center py-6 text-center">
        <p className="text-sm italic text-surface-400">
          Waiting for video analysis...
        </p>
        <p className="mt-1 text-xs text-surface-300">
          Collecting facial data from video stream.
        </p>
      </div>
    );
  }

  // Check if data was marked as unusable (confidence too low)
  if (!data.consented && visualConsented) {
    // This shouldn't happen but handle gracefully
  }

  return (
    <div className="space-y-5">
      {/* Eye Contact */}
      <div>
        <h4 className="mb-1 text-xs font-medium uppercase tracking-wider text-surface-500">Eye Contact</h4>
        <div className="flex items-center gap-3">
          <span className="text-lg font-semibold tabular-nums text-surface-800 metric-value">
            {data.eyeContactPercentage != null ? `${Math.round(data.eyeContactPercentage)}%` : '—'}
          </span>
        </div>
      </div>

      {/* Blink Rate with context */}
      <div>
        <h4 className="mb-1 text-xs font-medium uppercase tracking-wider text-surface-500">Blink Rate</h4>
        <div className="flex items-center gap-2">
          <span className="text-lg font-semibold tabular-nums text-surface-800 metric-value">
            {data.blinkRate != null ? `${Math.round(data.blinkRate)}/min` : '—'}
          </span>
          {data.blinkRateContext && (
            <span className="text-xs text-surface-500">
              ({data.blinkRateContext})
            </span>
          )}
        </div>
      </div>

      {/* Smile Frequency */}
      <div>
        <h4 className="mb-1 text-xs font-medium uppercase tracking-wider text-surface-500">Smile Frequency</h4>
        <span className="text-lg font-semibold tabular-nums text-surface-800 metric-value">
          {data.smileFrequency != null ? `${Math.round(data.smileFrequency)}%` : '—'}
        </span>
      </div>

      {/* Engagement Score with heuristic disclaimer */}
      <div>
        <div className="flex items-center gap-1">
          <h4 className="mb-1 text-xs font-medium uppercase tracking-wider text-surface-500">Engagement Score</h4>
          <div className="group relative">
            <Info className="mb-1 h-3 w-3 text-surface-400 cursor-help" />
            <div className="absolute bottom-full left-1/2 mb-2 hidden w-48 -translate-x-1/2 rounded-lg bg-surface-800 px-3 py-2 text-xs text-white shadow-lg group-hover:block z-10">
              <strong>Heuristic, not a validated measure.</strong> This combines eye contact, blink rate, and smile patterns. Looking away while thinking is normal and not disengagement.
            </div>
          </div>
        </div>
        <GaugeCircle
          value={data.engagementScore}
          label=""
          size={80}
          colorClass={undefined}
        />
      </div>

      {/* Processing note */}
      {data.lastUpdated && (
        <p className="text-xs text-surface-400">
          Analysis processed locally on your device (free, no data sent to servers).
        </p>
      )}
    </div>
  );
}
