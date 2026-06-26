/**
 * Alert detection configuration
 *
 * All thresholds and rate-limiting parameters for real-time alerts.
 * Fair-language constraints enforced: alerts prompt investigation, not conclusions.
 */

export const ALERT_CONFIG = {
  version: '1.0.0',

  // Rate limiting
  maxActiveAlerts: 3,
  deduplicationWindowMs: 30_000,
  cooldownPerTypeMs: 60_000, // 60s cooldown per alert type

  thresholds: {
    // Long silence detection
    longSilence: {
      durationMs: 10_000, // 10 seconds
      enabled: true,
    },

    // Low JD relevance (skill-probing questions only)
    lowJdRelevance: {
      minScore: 40,
      enabled: true,
    },

    // Elevated vocal stress (must be sustained)
    elevatedVocalStress: {
      minLevel: 'high' as const,
      consecutiveAnswers: 2, // Must persist across 2 answers
      enabled: true,
    },

    // Engagement drop (visual-consent sessions only)
    engagementDrop: {
      dropPercentage: 20,
      minBaselineSamples: 5,
      sustainedAnswers: 2,
      enabled: true,
    },

    // Contradiction detection (Groq-based)
    contradiction: {
      checkEveryNAnswers: 4, // Check every 4th answer to stay rate-light
      minConfidence: 70, // Only flag high-confidence contradictions
      enabled: true,
    },
  },

  // Fair language templates - never presume fault/intent
  messageTemplates: {
    silence: 'Extended silence detected — may indicate processing time or uncertainty',
    low_relevance: 'Low JD relevance detected — may warrant follow-up questions',
    vocal_stress: 'Sustained elevated vocal stress observed — consider context and environment',
    engagement_drop: 'Engagement level drop detected — may reflect various factors',
    contradiction: 'Possible inconsistency detected — may warrant clarification',
  },
} as const;

export type AlertType = 'silence' | 'low_relevance' | 'vocal_stress' | 'engagement_drop' | 'contradiction';

export interface AlertRuleConfig {
  type: AlertType;
  message: string;
  severity: 'info' | 'warning';
  metadata?: Record<string, unknown>;
}
