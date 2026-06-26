/**
 * Language Personality Signals configuration
 *
 * NOTE: These are observation signals of communication patterns, NOT psychometric trait assessments.
 * Persistent disclaimers must accompany all displays of these metrics.
 */

export const PERSONALITY_SIGNALS_CONFIG = {
  version: '1.0.0',

  minimumAnswersForSignals: 2,

  scoreBands: {
    low: { min: 0, max: 40, label: 'Low signal strength', color: 'neutral' as const },
    moderate: { min: 40, max: 70, label: 'Moderate signal strength', color: 'amber' as const },
    high: { min: 70, max: 100, label: 'High signal strength', color: 'green' as const },
  },

  signals: {
    curiosityExploration: {
      key: 'curiosity_exploration',
      label: 'Curiosity & Exploration signals',
      description: 'Tendency to explore beyond the surface of questions in this interview. Based on language patterns in this interview only — not a personality assessment.',
      inputs: [
        { source: 'composite', field: 'cqIndex', weight: 0.40 },
        { source: 'transcript', field: 'questionAskingFrequency', weight: 0.30 },
        { source: 'linguistic', field: 'elaborationDepthScore', weight: 0.30 }
      ],
      fallbackMessage: 'Insufficient data for Curiosity & Exploration'
    },
    structureReliability: {
      key: 'structure_reliability',
      label: 'Structure & Reliability signals',
      description: 'Tendency toward organized, complete, accountable communication in this interview. Based on language patterns in this interview only — not a personality assessment.',
      inputs: [
        { source: 'composite', field: 'workQuotient', weight: 0.35 },
        { source: 'linguistic', field: 'starPercentage', weight: 0.25 },
        { source: 'linguistic', field: 'onTopicRatio', weight: 0.25 },
        { source: 'linguistic', field: 'grammarScore', weight: 0.15 }
      ],
      fallbackMessage: 'Insufficient data for Structure & Reliability'
    },
    energyEngagement: {
      key: 'energy_engagement',
      label: 'Energy & Engagement signals',
      description: 'Observable energy and engagement level in this interview\'s communication style. Based on language patterns in this interview only — not a personality assessment.',
      inputs: [
        { source: 'vocal', field: 'enthusiasmScore', weight: 0.35 },
        { source: 'vocal', field: 'speechRateRelative', weight: 0.25 },
        { source: 'vocal', field: 'vocalEnergyConsistency', weight: 0.25 },
        { source: 'visual', field: 'smileFrequency', weight: 0.15, optional: true }
      ],
      fallbackMessage: 'Insufficient data for Energy & Engagement',
      renormalizeWhenVisualMissing: true
    },
    collaborativeEmpathetic: {
      key: 'collaborative_empathetic',
      label: 'Collaborative & Empathetic language signals',
      description: 'Collaborative and interpersonally warm communication patterns in this interview. Based on language patterns in this interview only — not a personality assessment.',
      inputs: [
        { source: 'linguistic', field: 'sentimentStability', weight: 0.30 },
        { source: 'linguistic', field: 'collaborativeFramingScore', weight: 0.40 },
        { source: 'linguistic', field: 'hedgingRatio', weight: 0.30 }
      ],
      fallbackMessage: 'Insufficient data for Collaborative & Empathetic'
    },
    composureStability: {
      key: 'composure_stability',
      label: 'Composure & Stability signals',
      description: 'Observable composure and stability patterns under interview pressure. Based on language patterns in this interview only — not a personality assessment.',
      inputs: [
        { source: 'composite', field: 'aqComposureIndex', weight: 0.40 },
        { source: 'vocal', field: 'vocalStress', weight: 0.30 },
        { source: 'vocal', field: 'segmentedFillerRate', weight: 0.30 }
      ],
      fallbackMessage: 'Insufficient data for Composure & Stability'
    }
  },

  weightSumTolerance: 0.001
} as const;

export type SignalKey = keyof typeof PERSONALITY_SIGNALS_CONFIG.signals;

export interface SignalInput {
  readonly source: string;
  readonly field: string;
  readonly weight: number;
  readonly optional?: boolean;
}

export interface SignalDefinition {
  readonly key: string;
  readonly label: string;
  readonly description: string;
  readonly inputs: readonly SignalInput[];
  readonly fallbackMessage: string;
  readonly renormalizeWhenVisualMissing?: boolean;
}

export function validateSignalWeights(): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const tolerance = PERSONALITY_SIGNALS_CONFIG.weightSumTolerance;

  for (const [name, signal] of Object.entries(PERSONALITY_SIGNALS_CONFIG.signals)) {
    const sum = signal.inputs.reduce((acc, input) => acc + input.weight, 0);
    if (Math.abs(sum - 1.0) > tolerance) {
      errors.push(`${name}: weights sum to ${sum.toFixed(4)}, expected 1.0`);
    }
  }

  return { valid: errors.length === 0, errors };
}

export function getSignalBand(score: number): { label: string; color: 'neutral' | 'amber' | 'green' } {
  const bands = PERSONALITY_SIGNALS_CONFIG.scoreBands;

  if (score < 40) return { label: bands.low.label, color: bands.low.color };
  if (score < 70) return { label: bands.moderate.label, color: bands.moderate.color };
  return { label: bands.high.label, color: bands.high.color };
}
