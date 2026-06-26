import { useCallback, useEffect, useRef } from 'react';
import { useMetricsStore } from '../stores/metricsStore';
import { useSessionStore } from '../stores/sessionStore';
import { ALERT_CONFIG, type AlertType } from '../config/alertConfig';
import type { AlertEntry } from '../types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

interface AlertState {
  lastTranscriptTimestamp: number;
  highStressAnswerCount: number;
  lastStressLevel: string | null;
  engagementBaseline: number | null;
  engagementBaselineSamples: number;
  lowEngagementAnswerCount: number;
  answerCount: number;
  lastRelevanceScore: number | null;
}

interface CooldownEntry {
  lastTriggered: number;
}

export function useAlertDetection() {
  const sessionId = useSessionStore((s) => s.sessionId);
  const skillProbingMode = useSessionStore((s) => s.skillProbingMode);
  const vocal = useMetricsStore((s) => s.vocal);
  const visual = useMetricsStore((s) => s.visual);
  const jdFit = useMetricsStore((s) => s.jdFit);
  const transcript = useMetricsStore((s) => s.transcript);
  const connectionStatus = useMetricsStore((s) => s.connectionStatus);
  const addAlert = useMetricsStore((s) => s.addAlert);
  const alerts = useMetricsStore((s) => s.alerts);

  const stateRef = useRef<AlertState>({
    lastTranscriptTimestamp: Date.now(),
    highStressAnswerCount: 0,
    lastStressLevel: null,
    engagementBaseline: null,
    engagementBaselineSamples: 0,
    lowEngagementAnswerCount: 0,
    answerCount: 0,
    lastRelevanceScore: null,
  });

  const cooldownRef = useRef<Map<AlertType, CooldownEntry>>(new Map());
  const lastTranscriptLengthRef = useRef(0);
  const lastVocalUpdateTimeRef = useRef<string | null>(null);
  const lastVisualUpdateTimeRef = useRef<string | null>(null);

  const canTriggerAlert = useCallback((type: AlertType): boolean => {
    const now = Date.now();
    const cooldown = cooldownRef.current.get(type);

    if (cooldown) {
      if (now - cooldown.lastTriggered < ALERT_CONFIG.cooldownPerTypeMs) {
        return false;
      }
    }

    // Check max active alerts (cap at 3)
    const activeAlerts = alerts.filter((a) => !a.acknowledged);
    if (activeAlerts.length >= ALERT_CONFIG.maxActiveAlerts) {
      return false;
    }

    return true;
  }, [alerts]);

  const triggerAlert = useCallback((type: AlertType, message: string, metadata?: Record<string, unknown>) => {
    if (!canTriggerAlert(type)) return;

    const now = Date.now();
    cooldownRef.current.set(type, { lastTriggered: now });

    const timestamp = new Date().toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    const alert: AlertEntry = {
      id: `alert-${now}`,
      type,
      message,
      timestamp,
      acknowledged: false,
    };

    addAlert(alert);

    // Persist to database
    if (sessionId) {
      fetch(`${SUPABASE_URL}/rest/v1/session_alerts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          session_id: sessionId,
          alert_type: type,
          message,
          metadata: metadata || null,
        }),
      }).catch(() => {});
    }
  }, [canTriggerAlert, addAlert, sessionId]);

  // ===== Detection: Long Silence =====
  const checkSilence = useCallback(() => {
    if (!ALERT_CONFIG.thresholds.longSilence.enabled) return;
    // Suppress during reconnection (ASR lag)
    if (connectionStatus !== 'connected') return;

    const now = Date.now();
    const state = stateRef.current;

    // Update last transcript timestamp if we have new entries
    if (transcript.length > lastTranscriptLengthRef.current) {
      state.lastTranscriptTimestamp = now;
      lastTranscriptLengthRef.current = transcript.length;
      return;
    }

    const silenceDuration = now - state.lastTranscriptTimestamp;
    if (silenceDuration >= ALERT_CONFIG.thresholds.longSilence.durationMs) {
      triggerAlert('silence', ALERT_CONFIG.messageTemplates.silence, {
        durationSeconds: Math.round(silenceDuration / 1000),
      });
      state.lastTranscriptTimestamp = now; // Reset
    }
  }, [transcript.length, connectionStatus, triggerAlert]);

  // ===== Detection: Low JD Relevance (skill-probing questions only) =====
  const checkLowJdRelevance = useCallback(() => {
    if (!ALERT_CONFIG.thresholds.lowJdRelevance.enabled) return;
    // Only alert when in skill-probing mode
    if (!skillProbingMode) return;

    const state = stateRef.current;
    const currentScore = jdFit.jdRelevanceCurrent;

    if (currentScore === null || currentScore === state.lastRelevanceScore) return;
    state.lastRelevanceScore = currentScore;

    if (currentScore < ALERT_CONFIG.thresholds.lowJdRelevance.minScore) {
      triggerAlert('low_relevance', ALERT_CONFIG.messageTemplates.low_relevance, {
        score: currentScore,
      });
    }
  }, [jdFit.jdRelevanceCurrent, skillProbingMode, triggerAlert]);

  // ===== Detection: Elevated Vocal Stress (sustained) =====
  const checkVocalStress = useCallback(() => {
    if (!ALERT_CONFIG.thresholds.elevatedVocalStress.enabled) return;

    const state = stateRef.current;
    const stressLevel = vocal.vocalStress;

    // Only check on vocal metrics update
    if (!vocal.lastUpdated || vocal.lastUpdated === lastVocalUpdateTimeRef.current) return;
    lastVocalUpdateTimeRef.current = vocal.lastUpdated;

    // Track consecutive high-stress answers
    if (stressLevel === 'high') {
      if (state.lastStressLevel !== 'high') {
        state.highStressAnswerCount = 1;
      } else {
        state.highStressAnswerCount++;
      }

      if (state.highStressAnswerCount >= ALERT_CONFIG.thresholds.elevatedVocalStress.consecutiveAnswers) {
        triggerAlert('vocal_stress', ALERT_CONFIG.messageTemplates.vocal_stress, {
          consecutiveAnswers: state.highStressAnswerCount,
        });
        state.highStressAnswerCount = 0; // Reset
      }
    } else if (state.lastStressLevel === 'high') {
      // Stress dropped (now low or medium) - reset counter
      state.highStressAnswerCount = 0;
    }

    state.lastStressLevel = stressLevel;
  }, [vocal.vocalStress, vocal.lastUpdated, triggerAlert]);

  // ===== Detection: Engagement Drop (visual-consent only) =====
  const checkEngagementDrop = useCallback(() => {
    if (!ALERT_CONFIG.thresholds.engagementDrop.enabled) return;
    if (!visual.consented || visual.engagementScore === null) return;

    const state = stateRef.current;

    // Only check on visual metrics update
    if (!visual.lastUpdated || visual.lastUpdated === lastVisualUpdateTimeRef.current) return;
    lastVisualUpdateTimeRef.current = visual.lastUpdated;

    const currentScore = visual.engagementScore;

    // Build baseline
    if (state.engagementBaselineSamples < ALERT_CONFIG.thresholds.engagementDrop.minBaselineSamples) {
      state.engagementBaselineSamples++;
      const prevBaseline = state.engagementBaseline ?? currentScore;
      state.engagementBaseline = prevBaseline + (currentScore - prevBaseline) / state.engagementBaselineSamples;
      return; // Don't alert during baseline building
    }

    const baseline = state.engagementBaseline ?? 0;
    const dropPercent = baseline > 0 ? ((baseline - currentScore) / baseline) * 100 : 0;

    if (dropPercent >= ALERT_CONFIG.thresholds.engagementDrop.dropPercentage) {
      state.lowEngagementAnswerCount++;
      if (state.lowEngagementAnswerCount >= ALERT_CONFIG.thresholds.engagementDrop.sustainedAnswers) {
        triggerAlert('engagement_drop', ALERT_CONFIG.messageTemplates.engagement_drop, {
          baseline,
          current: currentScore,
          dropPercent: Math.round(dropPercent),
        });
        state.lowEngagementAnswerCount = 0;
        // Update baseline to current
        state.engagementBaseline = currentScore;
      }
    } else {
      state.lowEngagementAnswerCount = 0;
    }
  }, [visual.engagementScore, visual.consented, visual.lastUpdated, triggerAlert]);

  // ===== Detection: Contradiction (Groq-based, periodic) =====
  const checkContradiction = useCallback(async () => {
    if (!ALERT_CONFIG.thresholds.contradiction.enabled) return;
    if (!sessionId) return;

    const state = stateRef.current;
    state.answerCount++;

    // Only check every Nth answer
    if (state.answerCount % ALERT_CONFIG.thresholds.contradiction.checkEveryNAnswers !== 0) return;

    // Get recent candidate answers
    const candidateAnswers = transcript
      .filter((t) => t.speaker === 'candidate')
      .slice(-10)
      .map((t) => t.text);

    if (candidateAnswers.length < 2) return;

    const recentAnswer = candidateAnswers[candidateAnswers.length - 1] ?? '';
    const priorAnswers = candidateAnswers.slice(0, -1).join('\n');

    if (!recentAnswer || !priorAnswers) return;

    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/detect-contradiction`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          sessionId,
          recentAnswer,
          priorAnswers,
        }),
      });

      if (!res.ok) return;

      const { contradiction, confidence, message } = await res.json();
      if (contradiction && confidence >= ALERT_CONFIG.thresholds.contradiction.minConfidence) {
        triggerAlert('contradiction', message || ALERT_CONFIG.messageTemplates.contradiction, {
          confidence,
        });
      }
    } catch {
      // Silently fail - don't block on Groq issues
    }
  }, [sessionId, transcript, triggerAlert]);

  // Main detection loop
  useEffect(() => {
    const interval = setInterval(() => {
      checkSilence();
      checkLowJdRelevance();
    }, 2000); // Check every 2 seconds

    return () => clearInterval(interval);
  }, [checkSilence, checkLowJdRelevance]);

  // Vocal stress and engagement checks (on metric updates)
  useEffect(() => {
    checkVocalStress();
  }, [checkVocalStress]);

  useEffect(() => {
    checkEngagementDrop();
  }, [checkEngagementDrop]);

  // Contradiction check on transcript updates
  useEffect(() => {
    if (transcript.length > 0) {
      const lastEntry = transcript[transcript.length - 1];
      if (lastEntry?.speaker === 'candidate') {
        checkContradiction();
      }
    }
  }, [transcript.length, checkContradiction]);

  // Reset silence timer when transcript updates
  useEffect(() => {
    if (transcript.length > 0) {
      stateRef.current.lastTranscriptTimestamp = Date.now();
    }
  }, [transcript.length]);

  return {
    triggerAlert,
  };
}
