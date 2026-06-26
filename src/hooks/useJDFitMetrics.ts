import { useEffect, useCallback, useRef } from 'react';
import { useSessionStore } from '../stores/sessionStore';
import { useMetricsStore } from '../stores/metricsStore';
import type { ScoringMode } from '../types';
import { EXPERIENCE_SCORING_INTERVAL } from '../config/jdFitConfig';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

interface RequirementScore {
  requirement: string;
  type: string;
  similarity: number;
  status: string;
  canFlipToCovered: boolean;
}

interface CoverageResult {
  skills: Array<{ text: string; status: string; similarity: number; substantiatingSegmentId: string | null }>;
  responsibilities: Array<{ text: string; status: string; similarity: number; substantiatingSegmentId: string | null }>;
  culture: Array<{ text: string; status: string; similarity: number; substantiatingSegmentId: string | null }>;
  matchPercentage: number;
  totalRequirements: number;
  coveredCount: number;
}

export function useJDFitMetrics() {
  const sessionId = useSessionStore((s) => s.sessionId);
  const parsedJD = useSessionStore((s) => s.parsedJD);
  const setJDFit = useMetricsStore((s) => s.setJDFit);
  const jdFit = useMetricsStore((s) => s.jdFit);

  const answerCountRef = useRef(0);
  const lastScoredSegmentRef = useRef<string | null>(null);
  const scoringModeRef = useRef<ScoringMode>('embedding');

  // Initialize JD requirements embeddings when JD is set
  const storeJDRequirements = useCallback(async () => {
    if (!sessionId || !parsedJD || !SUPABASE_URL) return;

    const requirements = [
      ...parsedJD.requiredSkills.map((skill) => ({ type: 'skill', text: skill })),
      ...parsedJD.keyResponsibilities.map((resp) => ({ type: 'responsibility', text: resp })),
      ...(parsedJD.cultureValues ?? []).map((val) => ({ type: 'culture', text: val })),
    ];

    if (requirements.length === 0) return;

    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/score-jd-fit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          action: 'store_requirements',
          sessionId,
          requirements,
          parsedJD,
          candidateName: useSessionStore.getState().candidateInfo?.name ?? 'Candidate',
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        console.error('Failed to store JD requirements:', err.error);
      }
    } catch (err) {
      console.error('Error storing JD requirements:', err);
    }
  }, [sessionId, parsedJD]);

  // Score current answer against JD requirements
  const scoreAnswer = useCallback(async (segmentId: string) => {
    if (!sessionId || !SUPABASE_URL) return null;

    // Skip if already scored
    if (lastScoredSegmentRef.current === segmentId) {
      return null;
    }
    lastScoredSegmentRef.current = segmentId;

    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/score-jd-fit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          action: 'score_answer',
          sessionId,
          segmentId,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        console.error('Failed to score answer:', err.error);
        return null;
      }

      const data = await res.json();
      answerCountRef.current++;

      // Update scoring mode if embedding failed
      if (data.mode === 'chat_fallback') {
        scoringModeRef.current = 'chat_fallback';
      }

      return data as {
        scores: RequirementScore[];
        wordCount: number;
        meetsMinWords: boolean;
      };
    } catch (err) {
      console.error('Error scoring answer:', err);
      return null;
    }
  }, [sessionId]);

  // Get current coverage summary
  const getCoverage = useCallback(async (): Promise<CoverageResult | null> => {
    if (!sessionId || !SUPABASE_URL) return null;

    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/score-jd-fit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          action: 'get_coverage',
          sessionId,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        console.error('Failed to get coverage:', err.error);
        return null;
      }

      return await res.json();
    } catch (err) {
      console.error('Error getting coverage:', err);
      return null;
    }
  }, [sessionId]);

  // Score experience level alignment (called every 4 answers)
  const scoreExperienceAlignment = useCallback(
    async (transcriptText: string) => {
      if (!sessionId || !parsedJD || !SUPABASE_URL) return null;

      try {
        const res = await fetch(`${SUPABASE_URL}/functions/v1/score-jd-fit`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            action: 'score_experience',
            sessionId,
            transcriptText,
            requiredLevel: parsedJD.seniorityLevel || 'mid',
            requiredYears: String(parsedJD.requiredExperienceYears || '0'),
          }),
        });

        if (!res.ok) {
          const err = await res.json();
          console.error('Failed to score experience:', err.error);
          return null;
        }

        return await res.json();
      } catch (err) {
        console.error('Error scoring experience:', err);
        return null;
      }
    },
    [sessionId, parsedJD]
  );

  // Initialize when JD changes
  useEffect(() => {
    if (sessionId && parsedJD && parsedJD.requiredSkills.length > 0) {
      storeJDRequirements();
    }
  }, [sessionId, parsedJD, storeJDRequirements]);

  // Update JDFit section with coverage data
  const updateJDFitFromCoverage = useCallback(
    (coverage: CoverageResult | null, experienceAlignment?: string | null) => {
      if (!coverage) return;

      const skillCoverage = coverage.skills.map((s) => ({
        skill: s.text,
        status: s.status === 'covered' ? 'covered' as const : s.status === 'partial' ? 'partial' as const : 'uncovered' as const,
      }));

      const addressedResp = coverage.responsibilities.filter(
        (r) => r.status === 'covered'
      ).length;

      // Map culture values to coverage items
      const cultureValuesCoverage = (coverage.culture ?? []).map((c) => ({
        phrase: c.text,
        status: c.status === 'covered' ? 'covered' as const : c.status === 'partial' ? 'partial' as const : 'uncovered' as const,
        similarity: c.similarity,
        substantiatingSegmentId: c.substantiatingSegmentId ?? null,
      }));

      setJDFit({
        skillMatchPercentage: coverage.matchPercentage,
        skillCoverage,
        responsibilityCoverage: {
          addressed: addressedResp,
          total: coverage.responsibilities.length || coverage.totalRequirements,
        },
        cultureValuesCoverage,
        experienceAlignment: experienceAlignment as 'under' | 'matched' | 'over' | null,
        scoringMode: scoringModeRef.current,
        lastUpdated: new Date().toISOString(),
      });
    },
    [setJDFit]
  );

  // Poll for coverage updates every 5 seconds during active interview
  useEffect(() => {
    if (!sessionId) return;

    const interval = setInterval(async () => {
      const coverage = await getCoverage();
      if (coverage) {
        updateJDFitFromCoverage(coverage, jdFit.experienceAlignment);
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [sessionId, getCoverage, updateJDFitFromCoverage, jdFit.experienceAlignment]);

  // Periodic experience-level alignment scoring
  const lastExperienceScoreTime = useRef(0);
  const scoredAnswerCount = useRef(0);

  const triggerExperienceScoring = useCallback(
    async (transcriptText: string) => {
      const now = Date.now();
      const minInterval = 30000; // Minimum 30s between calls

      if (now - lastExperienceScoreTime.current < minInterval) {
        return null;
      }

      if (scoredAnswerCount.current % EXPERIENCE_SCORING_INTERVAL !== 0) {
        return null;
      }

      lastExperienceScoreTime.current = now;
      const result = await scoreExperienceAlignment(transcriptText);

      if (result && result.alignment) {
        setJDFit({
          experienceAlignment: result.alignment as 'under' | 'matched' | 'over',
        });
      }

      return result;
    },
    [scoreExperienceAlignment, setJDFit]
  );

  // Call this when a new answer is scored
  const onAnswerScored = useCallback(
    (transcriptText: string) => {
      scoredAnswerCount.current++;
      if (scoredAnswerCount.current % EXPERIENCE_SCORING_INTERVAL === 0) {
        triggerExperienceScoring(transcriptText);
      }
    },
    [triggerExperienceScoring]
  );

  return {
    storeJDRequirements,
    scoreAnswer,
    getCoverage,
    scoreExperienceAlignment,
    updateJDFitFromCoverage,
    onAnswerScored,
    triggerExperienceScoring,
    answerCount: answerCountRef.current,
    scoringMode: scoringModeRef.current,
  };
}
