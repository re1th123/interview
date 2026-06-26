import { useCallback, useRef } from 'react';
import { useSessionStore } from '../stores/sessionStore';
import { useMetricsStore } from '../stores/metricsStore';
import { COMPOSITE_CONFIG } from './compositeScoringConfig';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

interface AuditEntry {
  session_id: string;
  overall_fit_score: number | null;
  composite_scores: Record<string, number>;
  linguistic_inputs: Record<string, unknown>;
  vocal_inputs: Record<string, unknown>;
  visual_inputs: Record<string, unknown>;
  jd_fit_inputs: Record<string, unknown>;
  inputs_available: string[];
  inputs_degraded: string[];
  inputs_excluded: string[];
  jd_fit_scoring_mode: string;
  used_chat_fallback: boolean;
  groq_model: string;
  embedding_model: string;
  embedding_provider: string;
  weights_version: string;
  config_hash: string;
  answer_count: number;
  session_duration_seconds: number;
}

// Current model versions - should match what's actually used in edge functions
const CURRENT_MODELS = {
  groqModel: 'llama-3.1-8b-instant',
  embeddingModel: 'text-embedding-3-small',
  embeddingProvider: 'openrouter',
  weightsVersion: COMPOSITE_CONFIG.version,
};

/**
 * Generate a hash of the current config for audit trail
 */
function getConfigHash(): string {
  const configStr = JSON.stringify(COMPOSITE_CONFIG.composites);
  // Simple hash for config versioning
  let hash = 0;
  for (let i = 0; i < configStr.length; i++) {
    const char = configStr.charCodeAt(i) ?? 0;
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return hash.toString(16);
}

/**
 * Hook for logging scoring computations to the audit log
 */
export function useScoringAudit() {
  const sessionId = useSessionStore((s) => s.sessionId);
  const metrics = useMetricsStore();
  const sessionStartRef = useRef<Date | null>(null);

  const initializeSession = useCallback(() => {
    sessionStartRef.current = new Date();
  }, []);

  const logScoring = useCallback(async (additionalData?: Partial<AuditEntry>) => {
    if (!sessionId) return;

    const sessionDuration = sessionStartRef.current
      ? Math.round((Date.now() - sessionStartRef.current.getTime()) / 1000)
      : 0;

    // Determine which inputs were available/degraded/excluded
    const inputsAvailable: string[] = [];
    const inputsDegraded: string[] = [];
    const inputsExcluded: string[] = [];

    // Linguistic
    if (metrics.linguistic.hasResponse) {
      if (metrics.linguistic.lexicalDiversity !== null) inputsAvailable.push('lexicalDiversity');
      if (metrics.linguistic.logicalCoherence !== null) inputsAvailable.push('logicalCoherence');
      if (metrics.linguistic.specificityIndex !== null) inputsAvailable.push('specificityIndex');
    } else {
      inputsExcluded.push('linguistic');
    }

    // Vocal
    if (metrics.vocal.speechRateWPM !== null) {
      inputsAvailable.push('speechRateWPM');
      if (metrics.vocal.vocalStress !== null) inputsAvailable.push('vocalStress');
    } else {
      inputsDegraded.push('vocal');
    }

    // Visual (consent-gated)
    if (metrics.visual.consented) {
      if (metrics.visual.engagementScore !== null) {
        inputsAvailable.push('engagementScore');
      } else {
        inputsDegraded.push('visual');
      }
    } else {
      inputsExcluded.push('visual');
    }

    // JD-Fit
    if (metrics.jdFit.skillMatchPercentage !== null) {
      inputsAvailable.push('skillMatchPercentage');
    }

    // Build composite scores record
    const compositeScores: Record<string, number> = {};
    for (const idx of metrics.composite.indices) {
      if (idx.value !== null) {
        compositeScores[idx.key] = idx.value;
      }
    }

    const entry: AuditEntry = {
      session_id: sessionId,
      overall_fit_score: metrics.overview.overallFitScore,
      composite_scores: compositeScores,
      linguistic_inputs: {
        lexicalDiversity: metrics.linguistic.lexicalDiversity,
        logicalCoherence: metrics.linguistic.logicalCoherence,
        specificityIndex: metrics.linguistic.specificityIndex,
        hedgingAssertiveRatio: metrics.linguistic.hedgingAssertiveRatio,
        onTopicRatio: metrics.linguistic.onTopicRatio,
      },
      vocal_inputs: {
        speechRateWPM: metrics.vocal.speechRateWPM,
        vocalStress: metrics.vocal.vocalStress,
        responseLatency: metrics.vocal.responseLatency,
        fillerWordRate: metrics.vocal.fillerWordRate,
      },
      visual_inputs: {
        engagementScore: metrics.visual.engagementScore,
        eyeContactPercentage: metrics.visual.eyeContactPercentage,
        consented: metrics.visual.consented,
      },
      jd_fit_inputs: {
        skillMatchPercentage: metrics.jdFit.skillMatchPercentage,
        jdRelevanceCurrent: metrics.jdFit.jdRelevanceCurrent,
        experienceAlignment: metrics.jdFit.experienceAlignment,
      },
      inputs_available: inputsAvailable,
      inputs_degraded: inputsDegraded,
      inputs_excluded: inputsExcluded,
      jd_fit_scoring_mode: metrics.jdFit.scoringMode,
      used_chat_fallback: metrics.jdFit.scoringMode === 'chat_fallback',
      groq_model: CURRENT_MODELS.groqModel,
      embedding_model: CURRENT_MODELS.embeddingModel,
      embedding_provider: CURRENT_MODELS.embeddingProvider,
      weights_version: CURRENT_MODELS.weightsVersion,
      config_hash: getConfigHash(),
      answer_count: metrics.linguistic.starScores.length,
      session_duration_seconds: sessionDuration,
      ...additionalData,
    };

    try {
      await fetch(`${SUPABASE_URL}/rest/v1/scoring_audit_log`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          Prefer: 'return=minimal',
        },
        body: JSON.stringify(entry),
      });
    } catch (err) {
      // Don't block on audit logging failure
      console.error('Failed to log scoring audit:', err);
    }
  }, [sessionId, metrics]);

  return {
    initializeSession,
    logScoring,
    currentModels: CURRENT_MODELS,
  };
}

/**
 * Admin function to trigger data deletion for a session (GDPR)
 */
export async function deleteSessionData(sessionId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/delete-session-data`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({ sessionId }),
    });

    if (!res.ok) {
      const data = await res.json();
      return { success: false, error: data.error };
    }

    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Unknown error' };
  }
}
