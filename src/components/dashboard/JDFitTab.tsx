import { Check, Circle, Minus, ShieldQuestion, BarChart3 } from 'lucide-react';
import GaugeCircle from '../GaugeCircle';
import MetricCard from './MetricCard';
import MetricSection from './MetricSection';
import type { JDFitMetrics } from '../../types';
import { useSessionStore } from '../../stores/sessionStore';

interface Props {
  data: JDFitMetrics;
  onDrillDown?: (title: string, subtitle: string | undefined, content: React.ReactNode) => void;
}

const statusIcon = (status: 'covered' | 'partial' | 'uncovered') => {
  if (status === 'covered') return <Check className="h-3 w-3 text-secondary-400" />;
  if (status === 'partial') return <Minus className="h-3 w-3 text-warning" />;
  return <Circle className="h-3 w-3 text-cockpit-dim" />;
};

const statusClass = (status: 'covered' | 'partial' | 'uncovered') =>
  status === 'covered'
    ? 'border-secondary-500/20 bg-secondary-500/10 text-secondary-400'
    : status === 'partial'
    ? 'border-warning/20 bg-warning/10 text-warning'
    : 'border-cockpit-border-subtle bg-cockpit-surface-raised text-cockpit-dim';

const cultureStatusBadge = (status: 'covered' | 'partial' | 'uncovered', segmentId: string | null) => {
  if (status === 'covered') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-secondary-500/20 bg-secondary-500/10 px-2 py-0.5 text-[10px] font-medium text-secondary-400">
        <Check className="h-2.5 w-2.5" />
        Substantiated{segmentId ? ` · Seg ${segmentId.slice(-4)}` : ''}
      </span>
    );
  }
  if (status === 'partial') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-warning/20 bg-warning/10 px-2 py-0.5 text-[10px] font-medium text-warning">
        <Minus className="h-2.5 w-2.5" />
        Partial Evidence{segmentId ? ` · Seg ${segmentId.slice(-4)}` : ''}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-cockpit-border-subtle bg-cockpit-surface-raised px-2 py-0.5 text-[10px] font-medium text-cockpit-dim">
      <Circle className="h-2.5 w-2.5" />
      No Evidence
    </span>
  );
};

export default function JDFitTab({ data, onDrillDown }: Props) {
  const parsedJD = useSessionStore((s) => s.parsedJD);

  if (data.skillCoverage.length === 0 && data.skillMatchPercentage == null) {
    return (
      <div className="flex items-center justify-center py-12 text-sm text-cockpit-dim">
        No skills extracted yet
      </div>
    );
  }

  // ── Competency breakdown rollup ───────────────────────────────────────────
  const competencyCategories = parsedJD?.competencyCategories ?? {};
  const categoryEntries = Object.entries(competencyCategories);
  const skillStatusMap = new Map(data.skillCoverage.map((s) => [s.skill.toLowerCase(), s.status]));
  const totalCategoriesWithSkills = categoryEntries.filter(([, skills]) => skills.length >= 2).length;
  const showCompetencyWarning = totalCategoriesWithSkills < 3 && categoryEntries.length > 0;

  // ── Scoring mode badge ────────────────────────────────────────────────────
  const scoringModeBadge =
    data.scoringMode === 'embedding' ? (
      <span className="inline-flex items-center gap-1.5 rounded bg-secondary-500/10 px-2 py-1 text-[10px] text-secondary-400">
        <span className="h-1.5 w-1.5 rounded-full bg-secondary-500" /> Embedding Mode
      </span>
    ) : data.scoringMode === 'chat_fallback' ? (
      <span className="inline-flex items-center gap-1.5 rounded bg-warning/10 px-2 py-1 text-[10px] text-warning">
        <span className="h-1.5 w-1.5 rounded-full bg-warning" /> Chat Fallback
      </span>
    ) : null;

  // ── DrillDown content builders ────────────────────────────────────────────
  const buildSkillDrillDown = (s: (typeof data.skillCoverage)[number]) => (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        {statusIcon(s.status)}
        <span className={`text-xs font-semibold ${s.status === 'covered' ? 'text-secondary-400' : s.status === 'partial' ? 'text-warning' : 'text-cockpit-dim'}`}>
          {s.status === 'covered' ? 'Covered' : s.status === 'partial' ? 'Partial Coverage' : 'Not yet covered'}
        </span>
      </div>
      <p className="text-[11px] text-cockpit-dim leading-relaxed">
        {s.status === 'covered'
          ? 'The candidate has demonstrated this skill through concrete examples in their answers.'
          : s.status === 'partial'
          ? 'The candidate mentioned this skill but without sufficient depth or a concrete example.'
          : 'No evidence of this skill has appeared in the answers so far.'}
      </p>
      <div className="rounded-md border border-cockpit-border-subtle bg-cockpit-surface-raised px-3 py-2">
        <p className="text-[10px] uppercase tracking-wide text-cockpit-label mb-1">Skill</p>
        <p className="text-xs text-cockpit-text">{s.skill}</p>
      </div>
      <p className="text-[10px] text-cockpit-dim italic">
        Phrase-level evidence extraction will be available in Phase 10.
      </p>
    </div>
  );

  return (
    <div className="space-y-5 p-4">
      {/* Scoring mode */}
      {scoringModeBadge && <div>{scoringModeBadge}</div>}

      {/* ── Relevance Scores ── */}
      <MetricSection label="Relevance Scores">
        <div className="flex items-center justify-around gap-4 py-2">
          <GaugeCircle value={data.skillMatchPercentage} label="Skill Match" size={88} />
          <div className="h-12 w-px bg-cockpit-border-subtle" />
          <GaugeCircle value={data.jdRelevanceCurrent} label="Current" size={88} />
          <div className="h-12 w-px bg-cockpit-border-subtle" />
          <GaugeCircle value={data.jdRelevanceAverage} label="Running Avg" size={88} />
        </div>
      </MetricSection>

      {/* ── Coverage ── */}
      <MetricSection label="Coverage">
        <div className="grid grid-cols-2 gap-3">
          <MetricCard
            label="Responsibility Coverage"
            value={
              data.responsibilityCoverage.total > 0
                ? Math.round((data.responsibilityCoverage.addressed / data.responsibilityCoverage.total) * 100)
                : null
            }
            unit="%"
            color={
              data.responsibilityCoverage.addressed >= data.responsibilityCoverage.total * 0.6 ? 'green' : 'amber'
            }
            sublabel={
              data.responsibilityCoverage.total > 0
                ? `${data.responsibilityCoverage.addressed}/${data.responsibilityCoverage.total}`
                : null
            }
            lastUpdated={data.lastUpdated}
            tooltip="Percentage of key job responsibilities the candidate has explicitly addressed across their answers."
          />
          <MetricCard
            label="Experience Alignment"
            value={
              data.experienceAlignment === 'matched'
                ? 100
                : data.experienceAlignment === 'over'
                ? 80
                : data.experienceAlignment === 'under'
                ? 40
                : null
            }
            unit="%"
            color={
              data.experienceAlignment === 'matched'
                ? 'green'
                : data.experienceAlignment === 'over'
                ? 'blue'
                : 'amber'
            }
            sublabel={
              data.experienceAlignment
                ? data.experienceAlignment.charAt(0).toUpperCase() + data.experienceAlignment.slice(1)
                : null
            }
            lastUpdated={data.lastUpdated}
            tooltip="Whether the candidate's described experience aligns with the JD's required years and level."
          />
          <MetricCard
            label="Domain Knowledge Depth"
            value={data.domainKnowledgeDepthAverage ?? null}
            color={
              (data.domainKnowledgeDepthAverage ?? 0) >= 70
                ? 'green'
                : (data.domainKnowledgeDepthAverage ?? 0) >= 45
                ? 'amber'
                : 'red'
            }
            sublabel={
              data.domainKnowledgeDepthCurrent != null
                ? `Latest: ${data.domainKnowledgeDepthCurrent}`
                : 'Awaiting answers'
            }
            lastUpdated={data.lastUpdated}
            tooltip="Groq-evaluated depth of domain expertise demonstrated per answer, averaged across all answers (0–100)."
          />
          <MetricCard
            label="Values Alignment"
            value={
              data.cultureValuesCoverage && data.cultureValuesCoverage.length > 0
                ? Math.round(
                    (data.cultureValuesCoverage.filter((c) => c.status === 'covered').length /
                      data.cultureValuesCoverage.length) *
                      100,
                  )
                : null
            }
            unit="%"
            color={
              data.cultureValuesCoverage && data.cultureValuesCoverage.length > 0
                ? Math.round(
                    (data.cultureValuesCoverage.filter((c) => c.status === 'covered').length /
                      data.cultureValuesCoverage.length) *
                      100,
                  ) >= 60
                  ? 'green'
                  : 'amber'
                : 'amber'
            }
            sublabel={
              data.cultureValuesCoverage && data.cultureValuesCoverage.length > 0
                ? `${data.cultureValuesCoverage.filter((c) => c.status === 'covered').length}/${data.cultureValuesCoverage.length} substantiated`
                : 'No values extracted'
            }
            lastUpdated={data.lastUpdated}
            tooltip="How many of the JD's culture and values phrases the candidate has substantiated with concrete examples."
          />
        </div>
      </MetricSection>

      {/* ── Skill Map ── */}
      <MetricSection label="Skill Map" collapsible defaultCollapsed={false}>
        <div className="flex flex-wrap gap-1.5">
          {data.skillCoverage.map((s) => (
            <button
              key={s.skill}
              onClick={() =>
                onDrillDown?.(s.skill, s.status === 'covered' ? 'Covered' : s.status === 'partial' ? 'Partial coverage' : 'Not yet covered', buildSkillDrillDown(s))
              }
              className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition-colors hover:opacity-80 active:scale-95 ${statusClass(s.status)}`}
              title={`Click for details on "${s.skill}"`}
            >
              {statusIcon(s.status)}
              {s.skill}
            </button>
          ))}
        </div>
      </MetricSection>

      {/* ── Values Alignment ── */}
      <MetricSection label="Values Alignment" icon={<ShieldQuestion className="h-3.5 w-3.5 text-purple-400" />} collapsible defaultCollapsed>
        {!data.cultureValuesCoverage || data.cultureValuesCoverage.length === 0 ? (
          <p className="text-xs text-cockpit-dim italic">
            No culture values found in this job description. Upload a JD that includes values language to enable this feature.
          </p>
        ) : (
          <div className="space-y-2">
            {data.cultureValuesCoverage.map((item, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-2 rounded-lg border border-cockpit-border-subtle bg-cockpit-surface-raised px-3 py-2"
              >
                <span className="text-xs text-cockpit-text-muted truncate">{item.phrase}</span>
                {cultureStatusBadge(item.status, item.substantiatingSegmentId)}
              </div>
            ))}
          </div>
        )}
      </MetricSection>

      {/* ── Competency Breakdown ── */}
      <MetricSection label="Competency Breakdown" icon={<BarChart3 className="h-3.5 w-3.5 text-blue-400" />} collapsible defaultCollapsed>
        {categoryEntries.length === 0 ? (
          <p className="text-xs text-cockpit-dim italic">
            No competency categories defined. Re-parse your JD or add skills to enable this breakdown.
          </p>
        ) : (
          <>
            {showCompetencyWarning && (
              <p className="text-[10px] text-warning/80 italic">
                ⚠ Competency breakdown may not be meaningful for this JD (fewer than 3 categories with multiple skills).
              </p>
            )}
            <div className="space-y-2">
              {categoryEntries.map(([cat, catSkills]) => {
                if (catSkills.length < 2) {
                  return (
                    <div
                      key={cat}
                      className="flex items-center justify-between gap-2 rounded-lg border border-cockpit-border-subtle bg-cockpit-surface-raised px-3 py-2"
                    >
                      <div>
                        <span className="text-[11px] font-semibold text-cockpit-text-muted">{cat}</span>
                        <p className="text-[10px] text-cockpit-dim mt-0.5">Insufficient data (&lt;2 skills)</p>
                      </div>
                      <div className="w-20 rounded-full h-1.5 bg-cockpit-border-subtle" />
                    </div>
                  );
                }
                const covered = catSkills.filter((sk) => skillStatusMap.get(sk.toLowerCase()) === 'covered').length;
                const partial = catSkills.filter((sk) => skillStatusMap.get(sk.toLowerCase()) === 'partial').length;
                const pct = Math.round(((covered + partial * 0.5) / catSkills.length) * 100);
                const barColor = pct >= 70 ? 'bg-secondary-500' : pct >= 40 ? 'bg-warning' : 'bg-error';
                return (
                  <div key={cat} className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface-raised px-3 py-2">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] font-semibold text-cockpit-text-muted">{cat}</span>
                      <span className="text-[11px] font-bold text-cockpit-text">{pct}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-cockpit-border-subtle overflow-hidden">
                      <div className={`h-full rounded-full transition-all duration-500 ${barColor}`} style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-1 text-[10px] text-cockpit-dim">
                      {covered}/{catSkills.length} covered
                    </p>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </MetricSection>
    </div>
  );
}
