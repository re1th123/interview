import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, AlertTriangle, AlertCircle, Calendar, ShieldCheck, CheckCircle2, ChevronRight } from 'lucide-react';
import { getSessionData, CompletedSessionDataExtended } from '../utils/completedSessionsData';

function getScoreBand(value: number | null): string {
  if (value == null) return '—';
  if (value < 25) return 'Very Low';
  if (value < 45) return 'Low';
  if (value < 60) return 'Moderate';
  if (value < 75) return 'Moderate-High';
  if (value < 90) return 'High';
  return 'Very High';
}

function scoreToRange(value: number | null): string {
  if (value === null) return '—';
  if (value < 25) return '0-25';
  if (value < 45) return '25-45';
  if (value < 60) return '45-60';
  if (value < 75) return '60-75';
  if (value < 90) return '75-90';
  return '90-100';
}

function scoreBandColor(value: number | null): string {
  if (value === null) return 'bg-cockpit-surface-raised border-cockpit-border-subtle text-cockpit-dim';
  if (value < 45) return 'bg-error/10 border-error/20 text-error';
  if (value < 75) return 'bg-warning/10 border-warning/20 text-warning';
  return 'bg-success/10 border-success/20 text-success';
}

function getCompositeScoreLabel(value: number | null): string {
  if (value === null) return 'No Data';
  if (value < 45) return 'Needs Work';
  if (value < 75) return 'Adequate';
  return 'Strong';
}

export default function CandidateComparison() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [candidates, setCandidates] = useState<CompletedSessionDataExtended[]>([]);
  const [jdVersionMismatch, setJdVersionMismatch] = useState(false);
  const [roleMismatch, setRoleMismatch] = useState(false);

  useEffect(() => {
    const idsParam = searchParams.get('ids');
    if (idsParam) {
      const ids = idsParam.split(',');
      const loadedCandidates = ids
        .map(id => getSessionData(id))
        .filter((c): c is CompletedSessionDataExtended => c !== null);
      
      setCandidates(loadedCandidates);

      // Check for mismatches
      if (loadedCandidates.length >= 2) {
        // 1. Check Role Mismatch
        const firstRole = loadedCandidates[0]?.candidateInfo?.roleApplyingFor;
        const hasRoleMismatch = loadedCandidates.some(c => c.candidateInfo?.roleApplyingFor !== firstRole);
        setRoleMismatch(hasRoleMismatch);

        // 2. Check JD Version Mismatch
        const firstJdTitle = loadedCandidates[0]?.parsedJD?.jobTitle;
        const hasJdMismatch = loadedCandidates.some(c => c.parsedJD?.jobTitle !== firstJdTitle);
        setJdVersionMismatch(hasJdMismatch && !hasRoleMismatch); // Only show version mismatch if same role
      }
    }
  }, [searchParams]);

  if (candidates.length < 2) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <AlertTriangle className="mx-auto h-12 w-12 text-warning" />
        <h1 className="mt-4 text-xl font-bold text-cockpit-text">Comparison Requires 2+ Candidates</h1>
        <p className="mt-2 text-sm text-cockpit-text-muted">Please select at least two completed sessions from the dashboard list to compare candidate metrics.</p>
        <button onClick={() => navigate('/')} className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700">
          <ArrowLeft className="h-4 w-4" /> Back to Dashboard
        </button>
      </div>
    );
  }

  // Get all unique competency categories across the JDs of selected candidates
  const allCompetencies = new Set<string>();
  candidates.forEach(c => {
    Object.keys(c.parsedJD.competencyCategories || {}).forEach(comp => {
      allCompetencies.add(comp);
    });
  });
  const competenciesList = Array.from(allCompetencies);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      {/* Header Navigation */}
      <div className="mb-6 flex items-center justify-between border-b border-cockpit-border-subtle pb-4">
        <button
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 rounded-lg border border-cockpit-border-subtle bg-cockpit-surface px-4 py-2 text-sm font-medium text-cockpit-text hover:bg-cockpit-surface-raised transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Dashboard
        </button>
        <span className="text-xs font-semibold text-cockpit-dim uppercase tracking-wider">
          Multi-Candidate Review Mode
        </span>
      </div>

      {/* Persistent Heuristic Disclaimer Banner */}
      <div className="mb-6 rounded-xl border border-secondary-500/20 bg-secondary-500/10 p-4 text-xs text-secondary-400">
        <div className="flex gap-3">
          <ShieldCheck className="h-5 w-5 shrink-0 text-secondary-400 mt-0.5" />
          <div>
            <span className="font-bold text-sm block mb-1">AI-Assisted Heuristic Disclaimer</span>
            <p className="leading-relaxed text-cockpit-text-muted">
              These candidate comparisons represent heuristic indicators aggregated from interview conversations. They are intended to support, not replace, human assessment. Do not use these scores as absolute rankings, and base all final hiring decisions on human interviewer evaluations.
            </p>
          </div>
        </div>
      </div>

      {/* JD Mismatch Banners */}
      {roleMismatch && (
        <div className="mb-6 rounded-xl border border-error-500/20 bg-error-500/10 p-4 text-xs text-error">
          <div className="flex gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-error" />
            <div>
              <span className="font-bold text-sm block mb-1">Role Mismatch Warning</span>
              <p className="leading-relaxed text-cockpit-text-muted">
                You are comparing candidates applying for completely different roles. JD-Fit and competency evaluations are computed against separate Job Descriptions and are not directly comparable.
              </p>
            </div>
          </div>
        </div>
      )}

      {jdVersionMismatch && (
        <div className="mb-6 rounded-xl border border-warning-500/20 bg-warning-500/10 p-4 text-xs text-warning-400">
          <div className="flex gap-3">
            <AlertCircle className="h-5 w-5 shrink-0 text-warning-400" />
            <div>
              <span className="font-bold text-sm block mb-1">JD Version Mismatch Warning</span>
              <p className="leading-relaxed text-cockpit-text-muted">
                Candidates were evaluated under slightly different Job Description versions (e.g. standard JD v1.0 vs modified JD v1.1). Differences in competency weightings and required skill metrics mean scores are not on an identical scale.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* COMPARISON SIDE-BY-SIDE GRID */}
      <div className="overflow-x-auto rounded-xl border border-cockpit-border-subtle bg-cockpit-surface shadow-md">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-cockpit-border-subtle bg-cockpit-bg/50">
              <th className="p-4 text-xs font-bold uppercase tracking-wider text-cockpit-label w-52">Candidate Metric</th>
              {candidates.map((cand) => (
                <th key={cand.sessionId} className="p-4 text-sm font-bold text-cockpit-text min-w-[200px] border-l border-cockpit-border-subtle">
                  <div className="space-y-1">
                    <p className="text-base font-bold text-primary-400">{cand.candidateInfo.name}</p>
                    <p className="text-[11px] text-cockpit-dim font-medium">{cand.candidateInfo.email}</p>
                    <p className="text-[10px] text-cockpit-label uppercase font-mono tracking-wider bg-cockpit-bg px-2 py-0.5 rounded inline-block">
                      {cand.jdVersion}
                    </p>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-cockpit-border-subtle text-xs">
            {/* Row 1: Role Applied For */}
            <tr>
              <td className="p-4 font-semibold text-cockpit-text-muted">Target Role</td>
              {candidates.map((cand) => (
                <td key={cand.sessionId} className="p-4 text-cockpit-text border-l border-cockpit-border-subtle font-medium">
                  {cand.candidateInfo.roleApplyingFor}
                </td>
              ))}
            </tr>

            {/* Row 2: Interview Date & Duration */}
            <tr>
              <td className="p-4 font-semibold text-cockpit-text-muted">Session Details</td>
              {candidates.map((cand) => (
                <td key={cand.sessionId} className="p-4 text-cockpit-text-muted border-l border-cockpit-border-subtle font-mono">
                  <div>Date: {cand.overview.lastUpdated ? cand.overview.lastUpdated.split(' ')[0] : '—'}</div>
                  <div className="mt-1">Duration: {Math.round(cand.sessionDuration / 60)} mins</div>
                </td>
              ))}
            </tr>

            {/* Row 3: Overall Fit Score Band (Colored band indicator, NOT numbers) */}
            <tr className="bg-cockpit-bg/10">
              <td className="p-4 font-semibold text-cockpit-text">Overall Fit Score</td>
              {candidates.map((cand) => (
                <td key={cand.sessionId} className="p-4 border-l border-cockpit-border-subtle">
                  <span className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-bold ${scoreBandColor(cand.overview.overallFitScore)}`}>
                    <span className="h-2 w-2 rounded-full bg-current" />
                    {getScoreBand(cand.overview.overallFitScore)}
                  </span>
                  <span className="block text-[10px] text-cockpit-dim mt-1 font-mono tracking-wider">
                    Range: {scoreToRange(cand.overview.overallFitScore)}
                  </span>
                </td>
              ))}
            </tr>

            {/* Row 4: Skill Match % */}
            <tr>
              <td className="p-4 font-semibold text-cockpit-text-muted">Skill Match Alignment</td>
              {candidates.map((cand) => (
                <td key={cand.sessionId} className="p-4 text-cockpit-text border-l border-cockpit-border-subtle font-semibold">
                  {cand.jdFit.skillMatchPercentage ? `${cand.jdFit.skillMatchPercentage}%` : '—'}
                  <div className="text-[10px] text-cockpit-dim mt-0.5 font-normal">
                    {cand.jdFit.skillCoverage.filter(s => s.status === 'covered').length} / {cand.jdFit.skillCoverage.length} skills covered
                  </div>
                </td>
              ))}
            </tr>

            {/* Section Header: Competencies */}
            <tr className="bg-cockpit-bg/30 font-bold">
              <td colSpan={candidates.length + 1} className="p-3 text-[10px] uppercase tracking-wider text-cockpit-label">
                Category Competencies (STAR-Substantiated)
              </td>
            </tr>

            {/* Competency rows */}
            {competenciesList.map((comp) => (
              <tr key={comp}>
                <td className="p-4 font-semibold text-cockpit-text-muted pl-6">{comp}</td>
                {candidates.map((cand) => {
                  const skills = cand.parsedJD.competencyCategories?.[comp] || [];
                  const skillStatusMap = new Map(cand.jdFit.skillCoverage.map((s) => [s.skill.toLowerCase(), s.status]));
                  
                  if (skills.length < 2) {
                    return (
                      <td key={cand.sessionId} className="p-4 text-cockpit-dim italic border-l border-cockpit-border-subtle">
                        Not Applicable / Insufficient Skills
                      </td>
                    );
                  }

                  const covered = skills.filter((sk) => skillStatusMap.get(sk.toLowerCase()) === 'covered').length;
                  const partial = skills.filter((sk) => skillStatusMap.get(sk.toLowerCase()) === 'partial').length;
                  const pct = Math.round(((covered + partial * 0.5) / skills.length) * 100);
                  const colorClass = pct >= 75 ? 'bg-success' : pct >= 45 ? 'bg-warning' : 'bg-error';

                  return (
                    <td key={cand.sessionId} className="p-4 border-l border-cockpit-border-subtle space-y-1.5">
                      <div className="flex justify-between items-center text-[10px]">
                        <span className="font-semibold text-cockpit-text">{pct}% Match</span>
                        <span className="text-cockpit-dim">{covered}/{skills.length} covered</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-cockpit-border-subtle overflow-hidden">
                        <div className={`h-full rounded-full transition-all duration-300 ${colorClass}`} style={{ width: `${pct}%` }} />
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}

            {/* Section Header: Composite Indices */}
            <tr className="bg-cockpit-bg/30 font-bold">
              <td colSpan={candidates.length + 1} className="p-3 text-[10px] uppercase tracking-wider text-cockpit-label">
                Top Job-Relevant Soft-Skill Composites (Bands)
              </td>
            </tr>

            {/* CQ row */}
            <tr>
              <td className="p-4 font-semibold text-cockpit-text-muted pl-6">Communication Quotient (CQ)</td>
              {candidates.map((cand) => {
                const idx = cand.composite.indices.find(i => i.key === 'comm');
                const score = idx?.value ?? null;
                const bandColor = scoreBandColor(score);
                return (
                  <td key={cand.sessionId} className="p-4 border-l border-cockpit-border-subtle">
                    <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-bold ${bandColor}`}>
                      {getCompositeScoreLabel(score)}
                    </span>
                    <span className="block text-[10px] text-cockpit-dim mt-1 font-mono">Range: {scoreToRange(score)}</span>
                  </td>
                );
              })}
            </tr>

            {/* EQ row */}
            <tr>
              <td className="p-4 font-semibold text-cockpit-text-muted pl-6">EQ Index</td>
              {candidates.map((cand) => {
                const idx = cand.composite.indices.find(i => i.key === 'eq');
                const score = idx?.value ?? null;
                const bandColor = scoreBandColor(score);
                return (
                  <td key={cand.sessionId} className="p-4 border-l border-cockpit-border-subtle">
                    <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-bold ${bandColor}`}>
                      {getCompositeScoreLabel(score)}
                    </span>
                    <span className="block text-[10px] text-cockpit-dim mt-1 font-mono">Range: {scoreToRange(score)}</span>
                  </td>
                );
              })}
            </tr>

            {/* AQ Composure row */}
            <tr>
              <td className="p-4 font-semibold text-cockpit-text-muted pl-6">AQ / Composure Index</td>
              {candidates.map((cand) => {
                const idx = cand.composite.indices.find(i => i.key === 'aq');
                const score = idx?.value ?? null;
                const bandColor = scoreBandColor(score);
                return (
                  <td key={cand.sessionId} className="p-4 border-l border-cockpit-border-subtle">
                    <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-bold ${bandColor}`}>
                      {getCompositeScoreLabel(score)}
                    </span>
                    <span className="block text-[10px] text-cockpit-dim mt-1 font-mono">Range: {scoreToRange(score)}</span>
                  </td>
                );
              })}
            </tr>

            {/* Row: Quick Session View Link */}
            <tr className="bg-cockpit-bg/25">
              <td className="p-4 font-semibold text-cockpit-text-muted">Review Profile</td>
              {candidates.map((cand) => (
                <td key={cand.sessionId} className="p-4 border-l border-cockpit-border-subtle">
                  <button
                    onClick={() => navigate(`/review/${cand.sessionId}`)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-4 py-2 font-bold text-white hover:bg-primary-700 active:scale-95 transition-all text-xs"
                  >
                    <span>Open Full Report</span>
                    <ChevronRight className="h-4.5 w-4.5" />
                  </button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

