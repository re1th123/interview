/**
 * Composite scoring configuration - derived from composite_scoring_config.json
 *
 * All weight sums must equal 1.0 within each composite.
 * This config is auditable for fairness - weights are documented with reasoning.
 */

export const COMPOSITE_CONFIG = {
  version: '1.0.0',

  // Minimum completed candidate answers before any composite can appear
  minimumAnswersForComposite: 2,

  // Visual signals require this duration of stability before inclusion
  visualStabilityDurationMs: 30000,

  // Debounce for recomputation
  debounceMs: 1500,

  // Debounce for interpretation text generation
  interpretationDebounceMs: 5000,

  scoreBands: {
    veryLow: { min: 0, max: 25, label: 'Very Low', color: 'error' as const },
    low: { min: 25, max: 45, label: 'Low', color: 'warning' as const },
    moderate: { min: 45, max: 60, label: 'Moderate', color: 'primary' as const },
    moderateHigh: { min: 60, max: 75, label: 'Moderate-High', color: 'primary' as const },
    high: { min: 75, max: 90, label: 'High', color: 'success' as const },
    veryHigh: { min: 90, max: 100, label: 'Very High', color: 'success' as const },
  },

  composites: {
    communicationQuotient: {
      key: 'comm',
      label: 'Communication Quotient',
      inputs: [
        { source: 'linguistic', field: 'lexicalDiversity', weight: 0.30 },
        { source: 'linguistic', field: 'logicalCoherence', weight: 0.30 },
        { source: 'linguistic', field: 'specificityIndex', weight: 0.20 },
        { source: 'vocal', field: 'fillerWordRate', weight: 0.20, transform: 'inverse' },
      ],
      fallbackMessage: 'Insufficient linguistic/vocal data for reliable scoring',
    },

    eqIndex: {
      key: 'eq',
      label: 'EQ Index',
      inputs: [
        { source: 'linguistic', field: 'sentimentTrendStability', weight: 0.25 },
        { source: 'linguistic', field: 'hedgingAssertiveRatio', subfield: 'assertive', weight: 0.25 },
        { source: 'visual', field: 'smileFrequency', weight: 0.25, optional: true },
        { source: 'vocal', field: 'vocalStress', weight: 0.25, transform: 'inverse_stress' },
      ],
      fallbackMessage: 'Insufficient data for reliable EQ scoring',
      renormalizeWhenVisualMissing: true,
    },

    aqComposureIndex: {
      key: 'aq',
      label: 'AQ / Composure Index',
      inputs: [
        { source: 'vocal', field: 'vocalStress', weight: 0.40, transform: 'inverse_stress' },
        { source: 'vocal', field: 'responseLatency', weight: 0.30 },
        { source: 'vocal', field: 'speechRateVariability', weight: 0.30, transform: 'inverse' },
      ],
      fallbackMessage: 'Insufficient vocal data for reliable AQ scoring',
    },

    cqIndex: {
      key: 'cq',
      label: 'CQ Index',
      inputs: [
        { source: 'transcript', field: 'questionAskingFrequency', weight: 0.30 },
        { source: 'transcript', field: 'answerElaborationDepth', weight: 0.40 },
        { source: 'linguistic', field: 'specificityIndex', weight: 0.30 },
      ],
      fallbackMessage: 'Insufficient transcript data for reliable CQ scoring',
    },

    confidenceIndex: {
      key: 'conf',
      label: 'Confidence Index',
      inputs: [
        { source: 'linguistic', field: 'hedgingAssertiveRatio', subfield: 'assertive', weight: 0.35 },
        { source: 'vocal', field: 'rmsEnergyMean', weight: 0.25 },
        { source: 'visual', field: 'eyeContactPercentage', weight: 0.25, optional: true },
        { source: 'vocal', field: 'vocalStress', weight: 0.15, transform: 'inverse_stress' },
      ],
      fallbackMessage: 'Insufficient data for reliable confidence scoring',
      renormalizeWhenVisualMissing: true,
    },

    workQuotient: {
      key: 'wq',
      label: 'Work Quotient',
      inputs: [
        { source: 'wq', field: 'ownershipScore', weight: 0.30 },
        { source: 'wq', field: 'followThroughScore', weight: 0.25 },
        { source: 'wq', field: 'starResultQuantified', weight: 0.20 },
        { source: 'wq', field: 'specificityIndex', weight: 0.15 },
        { source: 'wq', field: 'consistencyOfOwnership', weight: 0.10 },
      ],
      fallbackMessage: 'Insufficient data for reliable Work Quotient scoring',
    },

    /**
     * IQ Proxy — Heuristic measure of observable reasoning patterns.
     * DISCLAIMER: "IQ Proxy" is a heuristic label for observable reasoning
     * patterns in a specific interview context, NOT a claim about general
     * intelligence or a validated psychometric measure. This labeling matters
     * both ethically and for any future compliance/fairness audit.
     */
    iqProxy: {
      key: 'iq_proxy',
      label: 'IQ Proxy',
      inputs: [
        { source: 'iq_proxy', field: 'logicalCoherence', weight: 0.30 },
        { source: 'iq_proxy', field: 'specificityIndex', weight: 0.15 },
        { source: 'iq_proxy', field: 'onTopicRatio', weight: 0.15 },
        { source: 'iq_proxy', field: 'responseLatencyStability', weight: 0.10 },
        { source: 'iq_proxy', field: 'problemSolvingStructure', weight: 0.30 },
      ],
      fallbackMessage: 'Insufficient data for reliable IQ Proxy scoring',
    },

    overallFitScore: {
      key: 'overall',
      label: 'Overall Fit Score',
      inputs: [
        { source: 'jdFit', field: 'skillMatchPercentage', weight: 0.40 },
        { source: 'composite', field: 'communicationQuotient', weight: 0.10 },
        { source: 'composite', field: 'eqIndex', weight: 0.08 },
        { source: 'composite', field: 'aqComposureIndex', weight: 0.08 },
        { source: 'composite', field: 'cqIndex', weight: 0.07 },
        { source: 'composite', field: 'confidenceIndex', weight: 0.07 },
        { source: 'composite', field: 'workQuotient', weight: 0.10 },
        { source: 'composite', field: 'iqProxy', weight: 0.10 },
      ],
      fallbackMessage: 'Insufficient data for Overall Fit Score',
      renormalizeWhenCompositesMissing: true,
    },
  },

  weightSumTolerance: 0.001,
} as const;

export type ScoreBand = keyof typeof COMPOSITE_CONFIG.scoreBands;

export interface CompositeInput {
  source: string;
  field: string;
  subfield?: string;
  weight: number;
  transform?: 'inverse' | 'inverse_stress';
  optional?: boolean;
}

export interface CompositeDefinition {
  key: string;
  label: string;
  inputs: readonly CompositeInput[];
  fallbackMessage: string;
  renormalizeWhenVisualMissing?: boolean;
  renormalizeWhenCompositesMissing?: boolean;
}

/**
 * Validate that all weight sums equal 1.0
 * Called at startup - fails loudly if misconfigured
 */
export function validateWeights(): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const tolerance = COMPOSITE_CONFIG.weightSumTolerance;

  for (const [name, composite] of Object.entries(COMPOSITE_CONFIG.composites)) {
    const sum = composite.inputs.reduce((acc, input) => acc + input.weight, 0);
    if (Math.abs(sum - 1.0) > tolerance) {
      errors.push(`${name}: weights sum to ${sum.toFixed(4)}, expected 1.0`);
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Get score band label and color for a numeric score
 */
export function getScoreBand(score: number): { label: string; color: string; range: string } {
  const bands = COMPOSITE_CONFIG.scoreBands;

  if (score < 25) return { label: bands.veryLow.label, color: bands.veryLow.color, range: '0-25' };
  if (score < 45) return { label: bands.low.label, color: bands.low.color, range: '25-45' };
  if (score < 60) return { label: bands.moderate.label, color: bands.moderate.color, range: '45-60' };
  if (score < 75) return { label: bands.moderateHigh.label, color: bands.moderateHigh.color, range: '60-75' };
  if (score < 90) return { label: bands.high.label, color: bands.high.color, range: '75-90' };
  return { label: bands.veryHigh.label, color: bands.veryHigh.color, range: '90-100' };
}

/**
 * Convert score to display range (band with uncertainty)
 */
export function scoreToDisplayRange(score: number | null): string {
  if (score === null) return '—';
  const band = getScoreBand(score);
  return band.range;
}
