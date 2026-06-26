import { useEffect, useRef, useCallback, useMemo } from 'react';
import { useMetricsStore } from '../stores/metricsStore';
import { useSessionStore } from '../stores/sessionStore';
import {
  PERSONALITY_SIGNALS_CONFIG,
  getSignalBand,
  SignalDefinition,
  SignalInput,
} from '../config/personalitySignalsConfig';
import type { PersonalitySignal, PersonalitySignals } from '../types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Throttling config for interpretation calls
const INTERPRETATION_DEBOUNCE_MS = 5000;

interface ExtractedInput {
  value: number | null;
  available: boolean;
}

export default function usePersonalitySignals(): {
  signals: PersonalitySignals;
  isLoading: boolean;
} {
  const metrics = useMetricsStore((s) => s);
  const visualConsented = metrics.visual?.consented === true;
  const setPersonalitySignals = useMetricsStore((s) => s.setPersonalitySignals);

  const answerCountRef = useRef(0);
  const lastInterpretationTimeRef = useRef(0);
  const lastBandsHashRef = useRef('');
  const computationLockRef = useRef(false);

  // Extract a specific sub-metric value for signal computation
  const extractSignalInput = useCallback((
    source: string,
    field: string,
    metricsState: typeof metrics
  ): ExtractedInput => {
    let value: number | null = null;
    let available = false;

    try {
      const linguistic = metricsState.linguistic;
      const vocal = metricsState.vocal;
      const visual = metricsState.visual;
      const composites = metricsState.composite.indices || [];
      const transcript = metricsState.transcript || [];
      const candidateAnswers = transcript.filter((e) => e.speaker === 'candidate');

      switch (source) {
        case 'composite': {
          const comp = composites.find((c) => c.key === field);
          value = comp?.value ?? null;
          available = value !== null;
          break;
        }

        case 'transcript':
          if (field === 'questionAskingFrequency') {
            const questions = candidateAnswers.filter((e) =>
              e.text.includes('?') || /^(what|how|why|when|where|can|could|would|do|is|are)/i.test(e.text.trim())
            );
            const qCount = questions.length;
            const answers = Math.max(1, candidateAnswers.length);
            value = Math.min(100, Math.max(0, (qCount / answers) * 50 + 50));
            available = candidateAnswers.length > 0;
          }
          break;

        case 'linguistic':
          if (field === 'elaborationDepthScore') {
            value = linguistic?.elaborationDepthScore ?? null;
            available = value !== null;
          } else if (field === 'starPercentage') {
            value = linguistic?.starPercentage ?? null;
            available = value !== null;
          } else if (field === 'onTopicRatio') {
            const ratio = linguistic?.onTopicRatio;
            value = ratio != null ? ratio * 100 : null;
            available = value !== null;
          } else if (field === 'grammarScore') {
            value = linguistic?.grammarScore ?? null;
            available = value !== null;
          } else if (field === 'collaborativeFramingScore') {
            value = linguistic?.collaborativeFramingScore ?? null;
            available = value !== null;
          } else if (field === 'sentimentStability') {
            const trend = linguistic?.sentimentTrend || [];
            if (trend.length >= 2) {
              const scores = trend.map((t) => t.score);
              const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
              const variance = scores.reduce((sum, s) => sum + Math.pow(s - mean, 2), 0) / scores.length;
              const stdDev = Math.sqrt(variance);
              value = Math.max(0, Math.min(100, 100 - stdDev * 5));
              available = true;
            }
          } else if (field === 'hedgingRatio') {
            const ratio = linguistic?.hedgingAssertiveRatio;
            if (ratio && ratio.hedging !== undefined) {
              // Moderate hedging is collaborative and warm.
              // Reward balanced language (ideal hedging is ~40%).
              const diff = Math.abs(ratio.hedging - 40);
              value = Math.max(0, Math.min(100, 100 - diff * 2.5));
              available = true;
            }
          }
          break;

        case 'vocal':
          if (field === 'enthusiasmScore') {
            const val = vocal?.enthusiasmScore;
            value = val != null ? val * 10 : null; // scale 1-10 to 10-100
            available = value !== null;
          } else if (field === 'speechRateRelative') {
            const currentWpm = vocal?.speechRateWPM;
            if (currentWpm) {
              // Calculate relative to baseline of first 2 answers
              const history = linguistic?.candidateSegments || [];
              let baseline = 135; // typical conversational default
              const validBaselineSegments = history.slice(0, 2);
              if (validBaselineSegments.length > 0) {
                const totalBaselineWpm = validBaselineSegments.reduce((sum, s) => {
                  // Derive WPM if speech_rate_wpm exists
                  const durMin = (s.durationMs || 0) / 60000;
                  return sum + (durMin > 0 ? (s.wordCount / durMin) : 135);
                }, 0);
                baseline = totalBaselineWpm / validBaselineSegments.length;
              }
              const diff = Math.abs(currentWpm - baseline);
              value = Math.max(0, Math.min(100, 100 - diff * 1.5));
              available = true;
            }
          } else if (field === 'vocalEnergyConsistency') {
            const mean = vocal?.rmsEnergyMean;
            const std = vocal?.rmsEnergyStd;
            if (mean != null && std != null && mean > 0) {
              value = Math.max(0, Math.min(100, 100 - (std / mean) * 100));
              available = true;
            }
          } else if (field === 'vocalStress') {
            const stress = vocal?.vocalStress;
            if (stress === 'low') value = 90;
            else if (stress === 'medium') value = 50;
            else if (stress === 'high') value = 20;
            available = value !== null;
          } else if (field === 'segmentedFillerRate') {
            const history = linguistic?.candidateSegments || [];
            const probingSegments = history.filter((s) => s.isProbing === true);
            
            if (probingSegments.length > 0) {
              const totalFillers = probingSegments.reduce((sum, s) => sum + s.fillerWordCount, 0);
              const totalDurationMs = probingSegments.reduce((sum, s) => sum + (s.durationMs || 0), 0);
              const totalDurationMin = totalDurationMs / 60000;
              const rate = totalDurationMin > 0 ? totalFillers / totalDurationMin : 0;
              value = Math.max(0, Math.min(100, 100 - rate * 10)); // typical rate is 0-10 WPM
              available = true;
            } else {
              // Fall back to unsegmented session-wide filler rate
              const rate = vocal?.fillerWordRate;
              if (rate != null) {
                value = Math.max(0, Math.min(100, 100 - rate * 10));
                available = true;
              }
            }
          }
          break;

        case 'visual':
          if (field === 'smileFrequency') {
            value = visual?.smileFrequency ?? null;
            available = value !== null && visualConsented;
          }
          break;
      }
    } catch (e) {
      console.warn('Failed to extract input:', field, e);
    }

    return { value, available };
  }, [visualConsented]);

  // Compute a single signal score
  const computeSignal = useCallback((
    definition: SignalDefinition
  ): { score: number | null; contributing: string[]; insufficient: boolean } => {
    const inputs: Array<{ input: SignalInput; extracted: ExtractedInput }> = [];
    const contributing: string[] = [];

    // Check visual stability
    const visualStable = metrics.visual?.lastUpdated &&
      (Date.now() - new Date(metrics.visual.lastUpdated).getTime()) < 30000;

    for (const input of definition.inputs) {
      const extracted = extractSignalInput(input.source, input.field, metrics);

      if (input.optional && !extracted.available) {
        continue;
      }

      if (input.source === 'visual' && (!visualConsented || !visualStable)) {
        continue;
      }

      inputs.push({ input, extracted });
      if (extracted.available) {
        contributing.push(input.source);
      }
    }

    const availableCount = inputs.filter((i) => i.extracted.available).length;
    const totalCount = inputs.length;

    if (totalCount === 0 || (availableCount / totalCount) < 0.5) {
      return { score: null, contributing: [], insufficient: true };
    }

    const availableInputs = inputs.filter((i) => i.extracted.available);
    const totalWeight = availableInputs.reduce((sum, i) => sum + i.input.weight, 0);

    if (totalWeight === 0) {
      return { score: null, contributing: [], insufficient: true };
    }

    let scoreSum = 0;
    for (const { input, extracted } of availableInputs) {
      const normalizedWeight = input.weight / totalWeight;
      scoreSum += (extracted.value || 0) * normalizedWeight;
    }

    return {
      score: Math.round(scoreSum),
      contributing,
      insufficient: false,
    };
  }, [metrics, extractSignalInput, visualConsented]);

  // Combined score computation loop
  useEffect(() => {
    const transcript = metrics.transcript || [];
    const candidateAnswers = transcript.filter((e) => e.speaker === 'candidate');
    answerCountRef.current = candidateAnswers.length;

    if (answerCountRef.current < PERSONALITY_SIGNALS_CONFIG.minimumAnswersForSignals) {
      if (metrics.personalitySignals.signals.length > 0) {
        setPersonalitySignals({
          signals: [],
          interpretation: null,
          lastUpdated: null,
          answerCount: answerCountRef.current,
        });
      }
      return;
    }

    if (computationLockRef.current) return;
    computationLockRef.current = true;

    try {
      const signalsList: PersonalitySignal[] = [];

      for (const [key, definition] of Object.entries(PERSONALITY_SIGNALS_CONFIG.signals)) {
        const computed = computeSignal(definition);
        const bandInfo = computed.score !== null ? getSignalBand(computed.score) : { label: '—', color: 'neutral' as const };

        signalsList.push({
          key: definition.key,
          label: definition.label,
          value: computed.score,
          band: bandInfo.label,
          color: bandInfo.color,
          description: definition.description,
          contributingInputs: computed.contributing,
        });
      }

      setPersonalitySignals({
        signals: signalsList,
        lastUpdated: new Date().toISOString(),
        answerCount: answerCountRef.current,
      });

      // Request combined interpretation from Groq if bands change
      triggerAsyncInterpretation(signalsList);

    } finally {
      computationLockRef.current = false;
    }
  }, [metrics, computeSignal, setPersonalitySignals]);

  // Request async combined interpretation
  const triggerAsyncInterpretation = useCallback(async (signals: PersonalitySignal[]) => {
    const validSignals = signals.filter((s) => s.value !== null);
    if (validSignals.length < 3) return;

    // Check if enough time has passed or if bands changed
    const now = Date.now();
    const elapsed = now - lastInterpretationTimeRef.current;
    const bandsHash = signals.map((s) => `${s.key}:${s.band}`).join('|');

    if (lastBandsHashRef.current === bandsHash) return; // no band change
    if (elapsed < INTERPRETATION_DEBOUNCE_MS && lastInterpretationTimeRef.current > 0) return; // rate limit

    lastInterpretationTimeRef.current = now;
    lastBandsHashRef.current = bandsHash;

    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;

    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/generate-interpretation`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          compositeKey: 'personality_signals',
          signals: validSignals.map((s) => ({
            name: s.label,
            score: s.value,
            band: s.band,
          })),
        }),
      });

      if (!res.ok) return;
      const data = await res.json();
      if (data.interpretation) {
        setPersonalitySignals({
          interpretation: data.interpretation,
        });
      }
    } catch (e) {
      console.warn('Failed to fetch personality signals interpretation:', e);
    }
  }, [setPersonalitySignals]);

  return {
    signals: metrics.personalitySignals,
    isLoading: answerCountRef.current < PERSONALITY_SIGNALS_CONFIG.minimumAnswersForSignals,
  };
}
