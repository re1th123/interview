/**
 * useCompositeScoring - Computes composite quotients from underlying metrics
 *
 * All computation is PURE LOCAL ARITHMETIC - zero cost, no API calls.
 * Interpretation text generation uses existing Groq client sparingly
 * (only on meaningful score-band changes, not continuously).
 *
 * Graceful degradation: when inputs are missing (especially visual), weights
 * are re-normalized proportionally. If >50% inputs missing, shows
 * "Insufficient data" instead of a fabricated score.
 */

import { useEffect, useRef, useCallback, useMemo } from 'react';
import { useSessionStore } from '../stores/sessionStore';
import { useMetricsStore } from '../stores/metricsStore';
import {
  COMPOSITE_CONFIG,
  validateWeights,
  getScoreBand,
  CompositeDefinition,
  CompositeInput,
} from '../config/compositeScoringConfig';
import type { CompositeIndex, CompositeIndices } from '../types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

interface InputValue {
  value: number | null;
  available: boolean;
  source: string;
}

interface CompositeResult {
  score: number | null;
  displayRange: string;
  band: { label: string; color: string } | null;
  contributingInputs: string[];
  insufficientData: boolean;
  lastUpdated: string | null;
}

interface InterpretationCache {
  scoreBand: string | null;
  text: string | null;
  timestamp: number;
}

/**
 * Transform input value based on config
 */
function transformValue(value: number | null, transform?: string): number | null {
  if (value === null) return null;

  switch (transform) {
    case 'inverse':
      // For values where lower is better (filler rate, variability)
      // Normalize to 0-100 scale, then invert
      return Math.max(0, 100 - value * 10);
    case 'inverse_stress':
      // Convert stress label to score
      // low = 90, medium = 50, high = 20
      return value; // This is handled specially below
    default:
      return value;
  }
}

/**
 * Get vocal stress as numeric score
 */
function getVocalStressScore(stress: 'low' | 'medium' | 'high' | null): number | null {
  if (stress === null) return null;
  switch (stress) {
    case 'low': return 90;
    case 'medium': return 50;
    case 'high': return 20;
    default: return null;
  }
}

/**
 * Get stability of sentiment trend (lower variance = more stable = higher score)
 */
function getSentimentStabilityScore(sentimentTrend: { question: number; score: number }[]): number | null {
  if (!sentimentTrend || sentimentTrend.length < 2) return null;

  const scores = sentimentTrend.map(s => s.score);
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  const variance = scores.reduce((sum, s) => sum + Math.pow(s - mean, 2), 0) / scores.length;
  const stdDev = Math.sqrt(variance);

  // Lower stdDev = more stable = higher score
  // Map 0-20 stdDev range to 100-0 score
  return Math.max(0, Math.min(100, 100 - stdDev * 5));
}

/**
 * Extract input value from metrics store
 */
function extractInputValue(
  source: string,
  field: string,
  subfield: string | undefined,
  metrics: any,
  transcript: any[],
  composites: Map<string, number | null>
): InputValue {
  let value: number | null = null;
  let available = false;

  try {
    switch (source) {
      case 'linguistic':
        if (field === 'sentimentTrendStability') {
          value = getSentimentStabilityScore(metrics.linguistic?.sentimentTrend || []);
          available = value !== null;
        } else if (field === 'hedgingAssertiveRatio' && subfield) {
          const ratio = metrics.linguistic?.hedgingAssertiveRatio;
          if (ratio && ratio[subfield] !== undefined) {
            value = ratio[subfield];
            available = true;
          }
        } else {
          value = metrics.linguistic?.[field] ?? null;
          // Scale lexicalDiversity from 0-1 to 0-100
          if (field === 'lexicalDiversity' && value !== null) {
            value = value * 100;
          }
          available = value !== null && value !== undefined;
        }
        break;

      case 'vocal':
        if (field === 'vocalStress') {
          value = getVocalStressScore(metrics.vocal?.vocalStress);
          available = value !== null;
        } else if (field === 'fillerWordRate') {
          // fillerWordRate is per minute, lower is better
          value = metrics.vocal?.fillerWordRate ?? null;
          available = value !== null;
        } else if (field === 'responseLatency') {
          // Response latency in seconds, normalize
          const latency = metrics.vocal?.responseLatency;
          if (latency !== null && latency !== undefined) {
            // 1-3s is good (100-70), >5s is poor (50-0)
            value = Math.max(0, Math.min(100, 100 - (latency - 1) * 20));
            available = true;
          }
        } else if (field === 'speechRateVariability') {
          // Compute from speech rate history
          const history = metrics.vocal?.speechRateHistory || [];
          if (history.length >= 2) {
            const rates = history.map((h: any) => h.wpm);
            const mean = rates.reduce((a: number, b: number) => a + b, 0) / rates.length;
            const variance = rates.reduce((sum: number, r: number) => sum + Math.pow(r - mean, 2), 0) / rates.length;
            value = Math.sqrt(variance);
            available = true;
          }
        } else if (field === 'rmsEnergyMean') {
          // Normalize RMS energy (typically -60 to 0 dB or 0-1 range)
          value = metrics.vocal?.rmsEnergyMean ?? null;
          if (value !== null) {
            // Scale assuming typical range 0.001-0.1
            value = Math.min(100, Math.max(0, value * 1000));
          }
          available = value !== null;
        } else {
          value = metrics.vocal?.[field] ?? null;
          available = value !== null && value !== undefined;
        }
        break;

      case 'visual':
        if (field === 'smileFrequency') {
          value = metrics.visual?.smileFrequency ?? null;
          available = value !== null && metrics.visual?.consented === true;
        } else if (field === 'eyeContactPercentage') {
          value = metrics.visual?.eyeContactPercentage ?? null;
          available = value !== null && metrics.visual?.consented === true;
        } else {
          value = metrics.visual?.[field] ?? null;
          available = value !== null && value !== undefined;
        }
        break;

      case 'transcript':
        if (field === 'questionAskingFrequency') {
          // Count candidate questions in transcript
          const candidateEntries = transcript.filter((e: any) => e.speaker === 'candidate');
          const questions = candidateEntries.filter((e: any) =>
            e.text.includes('?') || /^(what|how|why|when|where|can|could|would|do|is|are)/i.test(e.text.trim())
          );
          // Normalize: 0-3 questions across answers = 100-50
          const qCount = questions.length;
          const answerCount = Math.max(1, candidateEntries.length);
          const qRate = qCount / answerCount;
          value = Math.min(100, Math.max(0, qRate * 50 + 50));
          available = transcript.length > 0;
        } else if (field === 'answerElaborationDepth') {
          // Average answer length relative to expected
          const candidateAnswers = transcript.filter((e: any) => e.speaker === 'candidate');
          if (candidateAnswers.length > 0) {
            const avgLength = candidateAnswers.reduce((sum: number, e: any) => sum + e.text.split(' ').length, 0) / candidateAnswers.length;
            // 30+ words = good (80+), < 10 words = poor (40-)
            value = Math.min(100, Math.max(40, avgLength * 2 + 20));
            available = true;
          }
        } else {
          value = null;
          available = false;
        }
        break;

      case 'jdFit':
        value = metrics.jdFit?.[field] ?? null;
        available = value !== null && value !== undefined;
        break;

      case 'composite':
        value = composites.get(field) ?? null;
        available = value !== null;
        break;

      case 'wq':
        // Work Quotient sub-metrics
        if (field === 'ownershipScore') {
          value = metrics.linguistic?.ownershipScore ?? null;
          available = value !== null;
        } else if (field === 'followThroughScore') {
          value = metrics.linguistic?.followThroughScore ?? null;
          available = value !== null;
        } else if (field === 'starResultQuantified') {
          const starBool = metrics.linguistic?.starResultQuantified;
          if (starBool !== null && starBool !== undefined) {
            value = starBool ? 100 : 0;
            available = true;
          }
        } else if (field === 'specificityIndex') {
          value = metrics.linguistic?.specificityIndex ?? null;
          available = value !== null;
        } else if (field === 'consistencyOfOwnership') {
          // Check for contradiction alerts involving ownership keywords
          const alerts = metrics.alerts || [];
          const ownershipContradiction = alerts.some(
            (a: any) => a.type === 'contradiction' &&
              (a.message?.toLowerCase().includes('ownership') ||
               a.message?.toLowerCase().includes('responsible') ||
               a.message?.toLowerCase().includes('led'))
          );
          value = ownershipContradiction ? 30 : 100;
          available = true;
        } else {
          value = null;
          available = false;
        }
        break;

      case 'iq_proxy':
        // IQ Proxy sub-metrics
        // NOTE: "IQ Proxy" is a heuristic label for observable reasoning patterns
        // in a specific interview context, NOT a claim about general intelligence
        // or a validated psychometric measure.
        if (field === 'logicalCoherence') {
          value = metrics.linguistic?.logicalCoherence ?? null;
          available = value !== null;
        } else if (field === 'specificityIndex') {
          value = metrics.linguistic?.specificityIndex ?? null;
          available = value !== null;
        } else if (field === 'onTopicRatio') {
          const ratio = metrics.linguistic?.onTopicRatio;
          if (ratio !== null && ratio !== undefined) {
            // Scale 0-1 to 0-100
            value = ratio * 100;
            available = true;
          }
        } else if (field === 'responseLatencyStability') {
          // Derive stability from response latency — consistent latency = higher score
          const latency = metrics.vocal?.responseLatency;
          if (latency !== null && latency !== undefined) {
            // 1-3s is good (90-70), 3-5s is moderate (70-40), >5s is poor (<40)
            value = Math.max(0, Math.min(100, 100 - (latency - 1) * 15));
            available = true;
          }
        } else if (field === 'problemSolvingStructure') {
          value = metrics.linguistic?.problemSolvingStructure ?? null;
          available = value !== null;
        } else {
          value = null;
          available = false;
        }
        break;

      default:
        value = null;
        available = false;
    }
  } catch {
    value = null;
    available = false;
  }

  return { value, available, source };
}

/**
 * Compute a single composite score
 */
function computeComposite(
  definition: CompositeDefinition,
  metrics: any,
  transcript: any[],
  composites: Map<string, number | null>,
  visualConsented: boolean
): CompositeResult {
  const inputs: Array<{ input: CompositeInput; value: InputValue }> = [];
  const contributingInputs: string[] = [];

  // Check visual stability - don't include if consented but data unstable
  const visualStable = metrics.visual?.lastUpdated &&
    (Date.now() - new Date(metrics.visual.lastUpdated).getTime()) < COMPOSITE_CONFIG.visualStabilityDurationMs;

  for (const input of definition.inputs) {
    const value = extractInputValue(input.source, input.field, input.subfield, metrics, transcript, composites);

    // Skip optional inputs that aren't available
    if (input.optional && !value.available) {
      continue;
    }

    // Skip visual inputs if not consented or not stable
    if (input.source === 'visual' && (!visualConsented || !visualStable)) {
      continue;
    }

    inputs.push({ input, value });
    if (value.available) {
      contributingInputs.push(input.source);
    }
  }

  // Check if we have enough inputs
  const availableCount = inputs.filter(i => i.value.available).length;
  const totalInputs = inputs.length;

  // If >50% missing, insufficient data
  if (availableCount / totalInputs < 0.5) {
    return {
      score: null,
      displayRange: '—',
      band: null,
      contributingInputs: [],
      insufficientData: true,
      lastUpdated: null,
    };
  }

  // Re-normalize weights for available inputs
  const availableInputs = inputs.filter(i => i.value.available);
  const totalWeight = availableInputs.reduce((sum, i) => sum + i.input.weight, 0);

  if (totalWeight === 0) {
    return {
      score: null,
      displayRange: '—',
      band: null,
      contributingInputs: [],
      insufficientData: true,
      lastUpdated: null,
    };
  }

  // Compute weighted average
  let score = 0;
  for (const { input, value } of availableInputs) {
    const normalizedWeight = input.weight / totalWeight;
    let transformedValue = transformValue(value.value, input.transform);

    // Handle inverse_stress specially (vocal stress is label, not number)
    if (input.transform === 'inverse_stress' && input.source === 'vocal' && input.field === 'vocalStress') {
      transformedValue = getVocalStressScore(metrics.vocal?.vocalStress);
    }

    if (transformedValue !== null) {
      score += transformedValue * normalizedWeight;
    }
  }

  // Clamp to 0-100
  score = Math.max(0, Math.min(100, score));

  const band = getScoreBand(score);

  return {
    score,
    displayRange: band.range,
    band: { label: band.label, color: band.color },
    contributingInputs: [...new Set(contributingInputs)], // Dedupe
    insufficientData: false,
    lastUpdated: new Date().toISOString(),
  };
}

/**
 * Generate interpretation text via Groq
 */
async function generateInterpretation(
  compositeKey: string,
  score: number,
  band: string,
  contributingInputs: string[]
): Promise<string | null> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;

  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/generate-interpretation`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({
        compositeKey,
        score,
        band,
        contributingInputs,
      }),
    });

    if (!res.ok) return null;

    const data = await res.json();
    return data.interpretation ?? null;
  } catch {
    return null;
  }
}

export function useCompositeScoring() {
  const sessionId = useSessionStore((s) => s.sessionId);
  const visualConsented = useSessionStore((s) => s.consentSettings.visualAnalysis);
  const metrics = useMetricsStore();
  const setComposite = useMetricsStore((s) => s.setComposite);
  const setOverview = useMetricsStore((s) => s.setOverview);

  // Track completed candidate answers
  const answerCountRef = useRef(0);
  const computationLockRef = useRef(false);
  const pendingComputationRef = useRef(false);
  const lastInputHashRef = useRef<string>('');
  const lastCompositeResultsRef = useRef<Map<string, CompositeResult>>(new Map());
  const interpretationCacheRef = useRef<Map<string, InterpretationCache>>(new Map());

  // Validate weights at startup
  useEffect(() => {
    const { valid, errors } = validateWeights();
    if (!valid) {
      console.error('Invalid composite scoring weights:', errors);
      throw new Error(`Invalid composite scoring config: ${errors.join('; ')}`);
    }
    console.log('Composite scoring config validated - weights sum to 1.0');
  }, []);

  /**
   * Compute all composite scores
   */
  const computeAllComposites = useCallback(() => {
    if (computationLockRef.current) {
      pendingComputationRef.current = true;
      return;
    }

    computationLockRef.current = true;

    try {
      const transcript = metrics.transcript || [];
      const composites = new Map<string, number | null>();

      // Count candidate answers
      const candidateAnswers = transcript.filter((e: any) => e.speaker === 'candidate');
      answerCountRef.current = candidateAnswers.length;

      // Check minimum answers
      if (answerCountRef.current < COMPOSITE_CONFIG.minimumAnswersForComposite) {
        setComposite({
          indices: [],
          lastUpdated: null,
        });
        setOverview({
          overallFitScore: null,
          lastUpdated: null,
        });
        return;
      }

      // Compute composites in order (some depend on others)
      const computedResults = new Map<string, CompositeResult>();
      const compositeIndices: CompositeIndex[] = [];

      // First pass: compute independent composites
      for (const [name, definition] of Object.entries(COMPOSITE_CONFIG.composites)) {
        if (name === 'overallFitScore') continue;

        const result = computeComposite(definition, metrics, transcript, composites, visualConsented);
        computedResults.set(name, result);

        if (result.score !== null && !result.insufficientData) {
          composites.set(name, result.score);
        }
      }

      // Second pass: compute Overall Fit Score (depends on other composites)
      const overallDefinition = COMPOSITE_CONFIG.composites.overallFitScore;
      const overallResult = computeComposite(overallDefinition, metrics, transcript, composites, visualConsented);
      computedResults.set('overallFitScore', overallResult);

      // Build composite indices for display
      for (const [name, result] of computedResults) {
        if (name === 'overallFitScore') continue;

        const definition = COMPOSITE_CONFIG.composites[name as keyof typeof COMPOSITE_CONFIG.composites];

        compositeIndices.push({
          key: definition.key,
          label: definition.label,
          value: result.score,
          interpretation: null, // Will be populated async
        });
      }

      // Update store
      setComposite({
        indices: compositeIndices,
        lastUpdated: new Date().toISOString(),
      });

      // Update overall fit score
      if (overallResult.score !== null && !overallResult.insufficientData) {
        setOverview({
          overallFitScore: overallResult.score,
          lastUpdated: overallResult.lastUpdated,
        });
      } else {
        setOverview({
          overallFitScore: null,
          lastUpdated: null,
        });
      }

      // Store results for interpretation generation
      lastCompositeResultsRef.current = computedResults;

      // Generate interpretations for changed score bands
      generateInterpretationsForChangedBands(computedResults);
    } finally {
      computationLockRef.current = false;

      // Process pending computation if requested during lock
      if (pendingComputationRef.current) {
        pendingComputationRef.current = false;
        setTimeout(computeAllComposites, 100);
      }
    }
  }, [metrics, visualConsented, setComposite, setOverview]);

  /**
   * Generate interpretation text for composites whose band changed
   */
  const generateInterpretationsForChangedBands = useCallback(async (results: Map<string, CompositeResult>) => {
    for (const [name, result] of results) {
      if (result.score === null || result.insufficientData) continue;

      const band = result.band?.label;
      if (!band) continue;

      const cache = interpretationCacheRef.current.get(name);
      const definition = COMPOSITE_CONFIG.composites[name as keyof typeof COMPOSITE_CONFIG.composites];

      // Only generate if band changed
      if (cache?.scoreBand !== band) {
        const interpretation = await generateInterpretation(
          definition.key,
          result.score,
          band,
          result.contributingInputs
        );

        interpretationCacheRef.current.set(name, {
          scoreBand: band,
          text: interpretation,
          timestamp: Date.now(),
        });

        // Update the composite index with interpretation
        if (interpretation) {
          const currentIndices = useMetricsStore.getState().composite.indices;
          const updatedIndices = currentIndices.map(idx => {
            if (idx.key === definition.key) {
              return { ...idx, interpretation };
            }
            return idx;
          });

          setComposite({ indices: updatedIndices });
        }
      }
    }
  }, [setComposite]);

  /**
   * Create hash of current inputs for change detection
   */
  const createInputHash = useCallback(() => {
    const parts: string[] = [];

    // Include key metrics
    parts.push(`ling:${metrics.linguistic?.lastUpdated || 'none'}`);
    parts.push(`vocal:${metrics.vocal?.lastUpdated || 'none'}`);
    parts.push(`visual:${metrics.visual?.lastUpdated || 'none'}`);
    parts.push(`jdFit:${metrics.jdFit?.lastUpdated || 'none'}`);
    parts.push(`transcript:${metrics.transcript?.length || 0}`);
    parts.push(`consent:${visualConsented}`);

    return parts.join('|');
  }, [metrics, visualConsented]);

  /**
   * Recompute when inputs change (debounced)
   */
  useEffect(() => {
    const currentHash = createInputHash();

    // Skip if nothing changed
    if (currentHash === lastInputHashRef.current) return;

    lastInputHashRef.current = currentHash;

    // Debounce
    const timeout = setTimeout(() => {
      computeAllComposites();
    }, COMPOSITE_CONFIG.debounceMs);

    return () => clearTimeout(timeout);
  }, [createInputHash, computeAllComposites]);

  return {
    computeAllComposites,
    answerCount: answerCountRef.current,
  };
}
