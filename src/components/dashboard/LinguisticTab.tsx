import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, LineChart, Line } from 'recharts';
import MetricCard from './MetricCard';
import MetricSection from './MetricSection';
import type { LinguisticMetrics } from '../../types';
import { useMetricsStore } from '../../stores/metricsStore';

interface Props {
  data: LinguisticMetrics;
  onDrillDown?: (title: string, subtitle: string | undefined, content: React.ReactNode) => void;
}

export default function LinguisticTab({ data, onDrillDown }: Props) {
  const transcript = useMetricsStore((s) => s.transcript) || [];
  const candidateAnswers = transcript.filter((t) => t.speaker === 'candidate');
  const wordCount = candidateAnswers.reduce((sum, t) => sum + t.text.split(' ').length, 0);
  const questionsAsked = candidateAnswers.filter(
    (t) => t.text.includes('?') || /^(what|how|why|when|where|can|could|would|do|is|are)/i.test(t.text.trim()),
  ).length;

  if (!data.hasResponse) {
    return (
      <div className="flex items-center justify-center py-12 text-sm text-cockpit-dim">
        Awaiting first response...
      </div>
    );
  }

  // ── DrillDown content ─────────────────────────────────────────────────────
  const ownershipDrillDown = (
    <div className="space-y-3">
      <p className="text-[11px] leading-relaxed text-cockpit-dim">
        <strong className="text-cockpit-text-muted">Ownership score</strong> measures how often the
        candidate uses first-person active language ("I did", "I led", "I built") versus passive or
        deflecting phrasing ("We", "the team", "it was done").
      </p>
      <div className="rounded-md border border-cockpit-border-subtle bg-cockpit-surface-raised px-3 py-2">
        <p className="text-[10px] uppercase tracking-wide text-cockpit-label mb-1">Current Score</p>
        <p className={`text-xl font-bold font-mono ${data.ownershipScore != null && data.ownershipScore >= 60 ? 'text-secondary-400' : 'text-warning'}`}>
          {data.ownershipScore != null ? `${Math.round(data.ownershipScore)}%` : '—'}
        </p>
      </div>
      <p className="text-[10px] text-cockpit-dim italic">
        Per-phrase ownership detection will be available in Phase 10.
      </p>
    </div>
  );

  const jargonDrillDown = (
    <div className="space-y-3">
      <p className="text-[11px] leading-relaxed text-cockpit-dim">
        <strong className="text-cockpit-text-muted">Jargon appropriateness</strong> scores whether the
        technical terms used match the seniority level and domain of the role. Too much jargon can signal
        overengineering; too little may suggest inexperience.
      </p>
      <div className="rounded-md border border-cockpit-border-subtle bg-cockpit-surface-raised px-3 py-2">
        <p className="text-[10px] uppercase tracking-wide text-cockpit-label mb-1">Current Score</p>
        <p className={`text-xl font-bold font-mono ${data.jargonScore != null && data.jargonScore >= 60 ? 'text-secondary-400' : 'text-warning'}`}>
          {data.jargonScore != null ? `${Math.round(data.jargonScore)}` : '—'}
        </p>
      </div>
      <p className="text-[10px] text-cockpit-dim italic">
        Per-term jargon breakdown will be available in Phase 10.
      </p>
    </div>
  );

  // ── Communication style interpretation ────────────────────────────────────
  const hedgingRatio = data.hedgingAssertiveRatio;
  const commsStyle = hedgingRatio
    ? hedgingRatio.assertive >= 70
      ? 'Confidently Assertive'
      : hedgingRatio.assertive >= 50
      ? 'Balanced'
      : hedgingRatio.hedging >= 60
      ? 'Notably Hedging'
      : 'Slightly Hedging'
    : null;

  return (
    <div className="space-y-5 p-4">

      {/* ── Core Quality ── */}
      <MetricSection label="Core Quality">
        <div className="grid grid-cols-2 gap-3">
          <MetricCard
            label="Logical Coherence"
            value={data.logicalCoherence}
            color={data.logicalCoherence != null && data.logicalCoherence >= 60 ? 'green' : data.logicalCoherence != null ? 'amber' : 'neutral'}
            sublabel={data.logicalCoherence != null ? (data.logicalCoherence >= 60 ? 'Good' : 'Developing') : null}
            lastUpdated={data.lastUpdated}
            tooltip="How well-structured and logically connected the candidate's reasoning is. Groq-evaluated on each answer (0–100)."
          />
          <MetricCard
            label="Specificity"
            value={data.specificityIndex}
            color={data.specificityIndex != null && data.specificityIndex >= 60 ? 'green' : data.specificityIndex != null ? 'amber' : 'neutral'}
            sublabel={data.specificityIndex != null ? (data.specificityIndex >= 60 ? 'Detailed' : 'Vague') : null}
            lastUpdated={data.lastUpdated}
            tooltip="Degree to which answers contain concrete details, numbers, and examples rather than vague or generic language (0–100)."
          />
          <MetricCard
            label="Grammar & Clarity"
            value={data.grammarScore}
            color={data.grammarScore != null && data.grammarScore >= 70 ? 'green' : data.grammarScore != null ? 'amber' : 'neutral'}
            sublabel={data.grammarScore != null ? (data.grammarScore >= 70 ? 'Clear' : 'Developing') : null}
            lastUpdated={data.lastUpdated}
            tooltip="Grammatical correctness and sentence clarity of spoken language — evaluated from the transcript text (0–100)."
          />
        </div>
      </MetricSection>

      {/* ── Vocabulary & Style ── */}
      <MetricSection label="Vocabulary & Style">
        <div className="grid grid-cols-2 gap-3">
          <MetricCard
            label="Lexical Diversity"
            value={data.lexicalDiversity != null ? Math.round(data.lexicalDiversity * 100) : null}
            unit="%"
            color={data.lexicalDiversity != null && data.lexicalDiversity > 0.5 ? 'green' : 'amber'}
            sublabel={data.lexicalDiversityLabel}
            lastUpdated={data.lastUpdated}
            tooltip="Vocabulary range — ratio of unique words to total words. Higher values indicate a richer, more varied vocabulary."
          />
          <MetricCard
            label="On-Topic Ratio"
            value={data.onTopicRatio != null ? Math.round(data.onTopicRatio * 100) : null}
            unit="%"
            color={data.onTopicRatio != null && data.onTopicRatio >= 0.7 ? 'green' : 'amber'}
            lastUpdated={data.lastUpdated}
            tooltip="How consistently the candidate's answers stayed relevant to the questions asked. Computed from semantic similarity to question embeddings."
          />
          <MetricCard
            label="Jargon Appropriateness"
            value={data.jargonScore}
            color={data.jargonScore != null && data.jargonScore >= 60 ? 'green' : 'amber'}
            sublabel={data.jargonScore != null ? 'Appropriate' : null}
            lastUpdated={data.lastUpdated}
            tooltip="Whether technical terminology is appropriate for the role's seniority level. Too much or too little can each signal a mismatch."
            onClick={onDrillDown ? () => onDrillDown('Jargon Appropriateness', 'What this score means', jargonDrillDown) : undefined}
          />
          {data.isNarrative && (
            <MetricCard
              label="Storytelling"
              value={data.storytellingScore}
              color={data.storytellingScore != null && data.storytellingScore >= 60 ? 'green' : 'amber'}
              sublabel={data.storytellingScore != null ? 'Engaging' : null}
              lastUpdated={data.lastUpdated}
              tooltip="Quality of narrative structure in answers — richness of context, plot arc, and vivid detail. Only shown for narrative-style answers."
            />
          )}
          {!data.isNarrative && data.storytellingScore === null && (
            <MetricCard
              label="Storytelling"
              value={null}
              color="neutral"
              sublabel="N/A – Factual"
            />
          )}
        </div>
      </MetricSection>

      {/* ── Ownership & Agency ── */}
      <MetricSection label="Ownership & Agency">
        <div className="grid grid-cols-3 gap-3">
          <MetricCard
            label="Ownership"
            value={data.ownershipScore != null ? Math.round(data.ownershipScore) : null}
            unit="%"
            color={data.ownershipScore != null && data.ownershipScore >= 60 ? 'green' : data.ownershipScore != null ? 'amber' : 'neutral'}
            sublabel={data.ownershipScore != null ? (data.ownershipScore >= 60 ? 'Active' : 'Passive') : null}
            lastUpdated={data.lastUpdated}
            tooltip="How often the candidate uses first-person active language ('I led', 'I built') vs. passive or deflecting phrasing."
            onClick={onDrillDown ? () => onDrillDown('Ownership Score', 'First-person active language analysis', ownershipDrillDown) : undefined}
          />
          <MetricCard
            label="Follow-Through"
            value={data.followThroughScore != null ? Math.round(data.followThroughScore) : null}
            unit="%"
            color={data.followThroughScore != null && data.followThroughScore >= 60 ? 'green' : data.followThroughScore != null ? 'amber' : 'neutral'}
            sublabel={data.followThroughScore != null ? (data.followThroughScore >= 60 ? 'Completer' : 'Incomplete') : null}
            lastUpdated={data.lastUpdated}
            tooltip="Evidence of seeing tasks through to completion — completion verbs, outcomes mentioned, results stated."
          />
          <MetricCard
            label="STAR Result"
            value={data.starResultQuantified != null ? (data.starResultQuantified ? 100 : 0) : null}
            unit="%"
            color={data.starResultQuantified === true ? 'green' : data.starResultQuantified === false ? 'amber' : 'neutral'}
            sublabel={data.starResultQuantified != null ? (data.starResultQuantified ? 'Quantified' : 'No Quant.') : null}
            lastUpdated={data.lastUpdated}
            tooltip="Whether the most recent STAR answer quantified its outcome (e.g., '20% improvement', '$2M revenue'). Binary metric."
          />
        </div>
      </MetricSection>

      {/* ── Activity ── */}
      <MetricSection label="Activity">
        <div className="grid grid-cols-2 gap-3">
          <MetricCard
            label="Answer Length"
            value={wordCount > 0 ? wordCount : null}
            unit=" words"
            color="neutral"
            tooltip="Total words spoken by the candidate across all answers so far in this session."
          />
          <MetricCard
            label="Questions Asked"
            value={questionsAsked}
            color={questionsAsked > 0 ? 'green' : 'neutral'}
            tooltip="Number of clarifying or follow-up questions the candidate has asked — signals intellectual curiosity and engagement."
          />
        </div>
      </MetricSection>

      {/* ── Communication Style ── */}
      {data.hedgingAssertiveRatio && (
        <MetricSection label="Communication Style">
          <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface p-3">
            {commsStyle && (
              <div className="mb-2 flex items-center gap-2">
                <span className={`text-xs font-semibold ${hedgingRatio && hedgingRatio.assertive >= 70 ? 'text-secondary-400' : hedgingRatio && hedgingRatio.hedging >= 60 ? 'text-warning' : 'text-cockpit-text-muted'}`}>
                  {commsStyle}
                </span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <span className="w-12 text-right text-[10px] text-warning font-mono">
                {data.hedgingAssertiveRatio.hedging}%
              </span>
              <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-cockpit-gauge-track">
                <div
                  className="absolute left-0 top-0 h-full rounded-full bg-warning transition-all duration-700"
                  style={{ width: `${data.hedgingAssertiveRatio.hedging}%` }}
                />
                <div
                  className="absolute right-0 top-0 h-full rounded-full bg-secondary-400 transition-all duration-700"
                  style={{ width: `${data.hedgingAssertiveRatio.assertive}%` }}
                />
              </div>
              <span className="w-12 text-[10px] text-secondary-400 font-mono">
                {data.hedgingAssertiveRatio.assertive}%
              </span>
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-cockpit-dim">
              <span>Hedging</span>
              <span>Assertive</span>
            </div>
          </div>
        </MetricSection>
      )}

      {/* ── Answer Patterns (collapsible) ── */}
      <MetricSection label="Answer Patterns" collapsible defaultCollapsed>
        {/* STAR Completeness */}
        {data.starScores.length > 0 && (
          <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface p-3">
            <span className="text-[10px] font-medium tracking-wide uppercase text-cockpit-label">
              STAR Completeness
            </span>
            <ResponsiveContainer width="100%" height={60}>
              <BarChart data={data.starScores.map((s) => ({ name: `Q${s.questionIndex}`, score: s.score }))}>
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#5b728a' }} axisLine={false} tickLine={false} />
                <YAxis hide domain={[0, 100]} />
                <Tooltip
                  contentStyle={{ fontSize: 11, padding: '4px 8px', borderRadius: 6, border: '1px solid #243049', background: '#192233', color: '#e8edf3' }}
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                />
                <Bar dataKey="score" fill="var(--color-primary-500)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
            {data.starCompleteness && (
              <div className="mt-2 flex gap-4 text-[10px] text-cockpit-dim">
                <span className={data.starCompleteness.situation ? 'text-secondary-400' : ''}>S</span>
                <span className={data.starCompleteness.task ? 'text-secondary-400' : ''}>T</span>
                <span className={data.starCompleteness.action ? 'text-secondary-400' : ''}>A</span>
                <span className={data.starCompleteness.result ? 'text-secondary-400' : ''}>R</span>
                <span className="ml-auto font-mono">{data.starPercentage ?? 0}%</span>
              </div>
            )}
          </div>
        )}

        {/* Sentiment Trend */}
        {data.sentimentTrend.length > 0 && (
          <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface p-3">
            <span className="text-[10px] font-medium tracking-wide uppercase text-cockpit-label">
              Sentiment Trend
            </span>
            <ResponsiveContainer width="100%" height={60}>
              <LineChart data={data.sentimentTrend}>
                <XAxis
                  dataKey="question"
                  tick={{ fontSize: 10, fill: '#5b728a' }}
                  tickFormatter={(v: number) => `Q${v}`}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis hide domain={[0, 100]} />
                <Tooltip
                  contentStyle={{ fontSize: 11, padding: '4px 8px', borderRadius: 6, border: '1px solid #243049', background: '#192233', color: '#e8edf3' }}
                  cursor={{ stroke: '#243049', strokeWidth: 1 }}
                />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="var(--color-primary-500)"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#192233', stroke: '#0088ff' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </MetricSection>
    </div>
  );
}
