import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, ReferenceLine } from 'recharts';
import MetricCard from './MetricCard';
import MetricSection from './MetricSection';
import type { VocalMetrics } from '../../types';

interface Props {
  data: VocalMetrics;
  audioEnabled: boolean;
  processingDelay?: boolean;
  onDrillDown?: (title: string, subtitle: string | undefined, content: React.ReactNode) => void;
}

const stressColor = (stress: string | null): 'green' | 'amber' | 'red' | 'neutral' => {
  if (stress === 'low') return 'green';
  if (stress === 'medium') return 'amber';
  if (stress === 'high') return 'red';
  return 'neutral';
};

const stressSublabel = (stress: string | null): string | null => {
  if (stress === 'low') return 'Calm';
  if (stress === 'medium') return 'Elevated';
  if (stress === 'high') return 'High';
  return null;
};

export default function VocalTab({ data, audioEnabled, processingDelay, onDrillDown }: Props) {
  if (!audioEnabled) {
    return (
      <div className="flex items-center justify-center py-12 text-sm text-cockpit-dim">
        Audio analysis disabled for this session
      </div>
    );
  }

  const hasData = data.speechRateWPM !== null || data.vocalStress !== null || data.pauseFrequency !== null;

  // ── DrillDown content ─────────────────────────────────────────────────────
  const fillerDrillDown = (
    <div className="space-y-3">
      <p className="text-[11px] leading-relaxed text-cockpit-dim">
        <strong className="text-cockpit-text-muted">Filler rate</strong> counts words like "um", "uh",
        "like", "you know", and "sort of" per minute. Under 5/min is considered natural in conversation;
        above 10/min may signal anxiety or uncertainty.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-md border border-cockpit-border-subtle bg-cockpit-surface-raised px-3 py-2">
          <p className="text-[10px] uppercase tracking-wide text-cockpit-label mb-1">Total Count</p>
          <p className="text-lg font-bold font-mono text-cockpit-text">{data.fillerWordCount ?? '—'}</p>
        </div>
        <div className="rounded-md border border-cockpit-border-subtle bg-cockpit-surface-raised px-3 py-2">
          <p className="text-[10px] uppercase tracking-wide text-cockpit-label mb-1">Per Minute</p>
          <p className={`text-lg font-bold font-mono ${data.fillerWordRate != null && data.fillerWordRate < 5 ? 'text-secondary-400' : 'text-warning'}`}>
            {data.fillerWordRate != null ? data.fillerWordRate.toFixed(1) : '—'}
          </p>
        </div>
      </div>
      <p className="text-[10px] text-cockpit-dim italic">
        Per-word filler breakdown (which words, how often) will be available in Phase 10.
      </p>
    </div>
  );

  const stressDrillDown = (
    <div className="space-y-3">
      <p className="text-[11px] leading-relaxed text-cockpit-dim">
        <strong className="text-cockpit-text-muted">Vocal stress</strong> is derived from three signal
        metrics — jitter (pitch perturbation), shimmer (amplitude perturbation), and RMS energy variance —
        compared to this candidate's personal baseline established from their first two answers.
      </p>
      <div className="rounded-md border border-cockpit-border-subtle bg-cockpit-surface-raised px-3 py-2">
        <p className="text-[10px] uppercase tracking-wide text-cockpit-label mb-1">Current Level</p>
        <p className={`text-lg font-semibold ${stressColor(data.vocalStress) === 'green' ? 'text-secondary-400' : stressColor(data.vocalStress) === 'amber' ? 'text-warning' : stressColor(data.vocalStress) === 'red' ? 'text-error' : 'text-cockpit-dim'}`}>
          {data.vocalStress ? data.vocalStress.charAt(0).toUpperCase() + data.vocalStress.slice(1) : '—'}
        </p>
      </div>
      <p className="text-[10px] text-cockpit-dim leading-relaxed">
        This is a <em>relative</em> measure — it reflects deviation from this candidate's own baseline,
        not a population norm. Personal baselines take 2 answers to calibrate.
      </p>
    </div>
  );

  return (
    <div className="space-y-5 p-4">
      {processingDelay && (
        <div className="rounded-lg border border-primary-500/20 bg-primary-500/5 px-3 py-1.5 text-[11px] text-primary-400">
          Metrics updating with slight delay...
        </div>
      )}

      {!hasData && !processingDelay && (
        <div className="flex items-center justify-center py-8 text-sm text-cockpit-dim">
          Waiting for candidate audio data...
        </div>
      )}

      {/* ── Delivery (Speech Rate) ── */}
      {data.speechRateWPM !== null && (
        <MetricSection label="Delivery">
          {/* Full-width speech rate card */}
          <MetricCard
            label="Speech Rate"
            value={data.speechRateWPM}
            unit=" WPM"
            color={data.speechRateWPM >= 120 && data.speechRateWPM <= 160 ? 'green' : 'amber'}
            sublabel={
              data.speechRateWPM >= 120 && data.speechRateWPM <= 160
                ? 'Optimal'
                : data.speechRateWPM > 160
                ? 'Fast'
                : 'Slow'
            }
            lastUpdated={data.lastUpdated}
            tooltip="Words per minute of the candidate's speech. Optimal conversational pace is 120–160 WPM."
          />

          {/* WPM history with optimal range band */}
          {data.speechRateHistory.length > 0 && (
            <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface p-3">
              <span className="text-[10px] font-medium tracking-wide uppercase text-cockpit-label">
                WPM History
              </span>
              <ResponsiveContainer width="100%" height={56}>
                <LineChart data={data.speechRateHistory} margin={{ top: 4, bottom: 0, left: 0, right: 0 }}>
                  <XAxis dataKey="time" tick={{ fontSize: 9, fill: '#5b728a' }} axisLine={false} tickLine={false} />
                  <YAxis hide domain={['dataMin - 10', 'dataMax + 10']} />
                  <Tooltip
                    contentStyle={{ fontSize: 11, padding: '4px 8px', borderRadius: 6, border: '1px solid #243049', background: '#192233', color: '#e8edf3' }}
                    cursor={{ stroke: '#243049', strokeWidth: 1 }}
                  />
                  {/* Optimal range bands */}
                  <ReferenceLine y={120} stroke="rgba(18,168,92,0.25)" strokeDasharray="3 3" />
                  <ReferenceLine y={160} stroke="rgba(18,168,92,0.25)" strokeDasharray="3 3" label={{ value: 'Optimal', position: 'insideTopRight', fontSize: 9, fill: 'rgba(18,168,92,0.5)' }} />
                  <Line type="monotone" dataKey="wpm" stroke="#0088ff" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
              <p className="mt-1 text-[9px] text-cockpit-dim">Dashed lines = optimal range (120–160 WPM)</p>
            </div>
          )}
        </MetricSection>
      )}

      {/* ── Clarity ── */}
      <MetricSection label="Clarity">
        <div className="grid grid-cols-2 gap-3">
          <MetricCard
            label="Articulation"
            value={data.articulationClarity != null ? Math.round(data.articulationClarity * 10) : null}
            color={data.articulationClarity != null && data.articulationClarity > 60 ? 'green' : 'amber'}
            sublabel={data.articulationClarity != null ? 'Clarity' : null}
            lastUpdated={data.lastUpdated}
            tooltip="Spectral clarity of speech — computed server-side by the audio service using librosa's spectral contrast analysis (0–100)."
          />
          <MetricCard
            label="Filler Rate"
            value={data.fillerWordRate != null ? Math.round(data.fillerWordRate * 10) : null}
            unit="/min"
            color={data.fillerWordRate != null && data.fillerWordRate < 5 ? 'green' : 'amber'}
            sublabel={data.fillerWordCount != null ? `${data.fillerWordCount} total` : null}
            lastUpdated={data.lastUpdated}
            tooltip="Filler words (um, uh, like, you know) per minute. Under 5/min is considered natural; above 10/min may signal anxiety."
            onClick={onDrillDown ? () => onDrillDown('Filler Rate', 'Filler word analysis', fillerDrillDown) : undefined}
          />
        </div>
      </MetricSection>

      {/* ── Delivery Dynamics ── */}
      <MetricSection label="Delivery Dynamics">
        <div className="grid grid-cols-2 gap-3">
          <MetricCard
            label="Vocal Stress"
            value={
              data.vocalStress === 'high' ? 85
                : data.vocalStress === 'medium' ? 50
                : data.vocalStress === 'low' ? 20
                : null
            }
            color={stressColor(data.vocalStress)}
            sublabel={stressSublabel(data.vocalStress)}
            lastUpdated={data.lastUpdated}
            tooltip="Heuristic stress level based on jitter, shimmer, and energy variance vs. this candidate's personal baseline — not a population norm."
            onClick={onDrillDown ? () => onDrillDown('Vocal Stress', 'How stress is calculated', stressDrillDown) : undefined}
          />
          <MetricCard
            label="Response Latency"
            value={data.responseLatency != null ? Math.round(data.responseLatency * 10) : null}
            unit="ds"
            color={data.responseLatency != null && data.responseLatency <= 3 ? 'green' : 'amber'}
            sublabel={data.responseLatency != null ? `${data.responseLatency.toFixed(1)}s` : null}
            lastUpdated={data.lastUpdated}
            tooltip="Time between the question ending and the candidate beginning to speak. Reflects processing speed; very long latencies may indicate hesitation."
          />
          <MetricCard
            label="Pause Duration"
            value={data.pauseDuration != null ? Math.round(data.pauseDuration * 10) : null}
            unit="ds"
            color={data.pauseDuration != null && data.pauseDuration < 3 ? 'green' : 'amber'}
            sublabel={data.pauseFrequency != null ? `${data.pauseFrequency} pauses` : null}
            lastUpdated={data.lastUpdated}
            tooltip="Average duration of pauses within answers. Brief pauses signal thinking; extended pauses may indicate uncertainty."
          />
          <MetricCard
            label="Enthusiasm"
            value={data.enthusiasmScore != null ? Math.round(data.enthusiasmScore) : null}
            color={data.enthusiasmScore != null && data.enthusiasmScore > 50 ? 'green' : 'neutral'}
            sublabel={data.enthusiasmScore != null ? 'Modulation' : null}
            lastUpdated={data.lastUpdated}
            tooltip="Vocal energy and pitch modulation — combines RMS energy variance and pitch standard deviation to reflect emotional engagement."
          />
        </div>
      </MetricSection>
    </div>
  );
}
