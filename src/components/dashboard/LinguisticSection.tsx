import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, LineChart, Line } from 'recharts';
import GaugeCircle from '../GaugeCircle';
import type { LinguisticMetrics } from '../../types';

interface Props {
  data: LinguisticMetrics;
}

export default function LinguisticSection({ data }: Props) {
  if (!data.hasResponse) {
    return (
      <div className="flex items-center justify-center py-8 text-sm italic text-surface-400">
        Awaiting first response...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* STAR Completeness */}
      {data.starScores.length > 0 && (
        <div>
          <h4 className="mb-2 text-xs font-medium uppercase tracking-wider text-surface-500">
            STAR Completeness per Answer
          </h4>
          <ResponsiveContainer width="100%" height={60}>
            <BarChart data={data.starScores.map((s) => ({ name: `Q${s.questionIndex}`, score: s.score }))}>
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis hide domain={[0, 100]} />
              <Tooltip contentStyle={{ fontSize: 11, padding: '4px 8px', borderRadius: 6, border: '1px solid #e2e8f0' }} />
              <Bar dataKey="score" fill="var(--color-primary-500)" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="flex flex-wrap gap-6">
        <ScorableGauge value={data.lexicalDiversity != null ? data.lexicalDiversity * 100 : null} label="Lexical Diversity" minWords={10} wordCount={0} />
        <ScorableGauge value={data.logicalCoherence} label="Logical Coherence" minWords={10} wordCount={0} />
        <ScorableGauge value={data.specificityIndex} label="Specificity" minWords={10} wordCount={0} />
      </div>

      <div className="flex flex-wrap gap-6">
        <ScorableGauge value={data.ownershipScore} label="Ownership" minWords={10} wordCount={0} />
        <ScorableGauge value={data.followThroughScore} label="Follow-Through" minWords={10} wordCount={0} />
      </div>

      {data.lexicalDiversityLabel && (
        <p className="text-xs text-surface-500">{data.lexicalDiversityLabel}</p>
      )}

      {data.hedgingAssertiveRatio && (
        <div>
          <h4 className="mb-2 text-xs font-medium uppercase tracking-wider text-surface-500">
            Hedging vs Assertive
          </h4>
          <div className="flex items-center gap-2">
            <span className="w-16 text-right text-xs text-warning">{data.hedgingAssertiveRatio.hedging}%</span>
            <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-surface-200">
              <div className="absolute left-0 top-0 h-full rounded-full bg-warning transition-all duration-700" style={{ width: `${data.hedgingAssertiveRatio.hedging}%` }} />
              <div className="absolute right-0 top-0 h-full rounded-full bg-success transition-all duration-700" style={{ width: `${data.hedgingAssertiveRatio.assertive}%` }} />
            </div>
            <span className="w-16 text-xs text-success">{data.hedgingAssertiveRatio.assertive}%</span>
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-surface-400">
            <span>Hedging</span>
            <span>Assertive</span>
          </div>
        </div>
      )}

      {data.sentimentTrend.length > 0 && (
        <div>
          <h4 className="mb-2 text-xs font-medium uppercase tracking-wider text-surface-500">Sentiment Trend</h4>
          <ResponsiveContainer width="100%" height={60}>
            <LineChart data={data.sentimentTrend}>
              <XAxis dataKey="question" tick={{ fontSize: 10 }} tickFormatter={(v: number) => `Q${v}`} />
              <YAxis hide domain={[0, 100]} />
              <Tooltip contentStyle={{ fontSize: 11, padding: '4px 8px', borderRadius: 6, border: '1px solid #e2e8f0' }} />
              <Line type="monotone" dataKey="score" stroke="var(--color-primary-500)" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <div>
        <h4 className="mb-1 text-xs font-medium uppercase tracking-wider text-surface-500">On-topic Ratio</h4>
        <span className="text-lg font-semibold tabular-nums text-surface-800 metric-value">
          {data.onTopicRatio != null ? `${Math.round(data.onTopicRatio * 100)}%` : '—'}
        </span>
      </div>
    </div>
  );
}

function ScorableGauge({ value, label, minWords, wordCount }: { value: number | null; label: string; minWords: number; wordCount: number }) {
  if (wordCount > 0 && wordCount < minWords && value == null) {
    return (
      <div className="flex flex-col items-center gap-1">
        <span className="text-sm italic text-surface-400">Insufficient data</span>
        <span className="text-xs text-surface-400">{label}</span>
      </div>
    );
  }
  return <GaugeCircle value={value} label={label} size={70} colorClass={undefined} />;
}
