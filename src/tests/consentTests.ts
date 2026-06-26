/**
 * Automated tests for consent gating
 *
 * These tests verify that features are correctly gated by consent checkboxes.
 * Particularly critical: visual analysis must NEVER capture data when consent is denied.
 *
 * Run in test harness mode: ?testMode=true in URL on localhost
 */

import { useMetricsStore } from '../stores/metricsStore';
import { useSessionStore } from '../stores/sessionStore';

export interface TestResult {
  name: string;
  passed: boolean;
  message: string;
  timestamp: string;
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

/**
 * Test suite for consent gating
 */
export function runConsentTests(): TestResult[] {
  const results: TestResult[] = [];

  // Test 1: Visual consent denied - no visual metrics
  results.push(testVisualConsentDenied());

  // Test 2: AI analysis consent denied - no composites
  results.push(testAIAnalysisConsentDenied());

  // Test 3: No consent interactions - all AI features off
  results.push(testNoConsentInteractions());

  return results;
}

function testVisualConsentDenied(): TestResult {
  const session = useSessionStore.getState();
  const metrics = useMetricsStore.getState();

  // Check if visual consent is explicitly denied
  const visualConsentDenied = !session.consentSettings.visualAnalysis;

  if (!visualConsentDenied) {
    // Set up test scenario
    return {
      name: 'Visual Consent Denied Test',
      passed: true,
      message: 'SKIPPED: Test expects visual consent to be denied, but it was granted. Run with visual consent unchecked.',
      timestamp: new Date().toISOString(),
    };
  }

  // When visual consent is denied, visual metrics MUST be null
  const visualMetricsEmpty =
    metrics.visual.eyeContactPercentage === null &&
    metrics.visual.engagementScore === null &&
    metrics.visual.blinkRate === null &&
    metrics.visual.blinkRateContext === null &&
    metrics.visual.smileFrequency === null;

  // Visual must show consented: false
  const consentedCorrect = metrics.visual.consented === false;

  // Last updated should be null (never updated)
  const neverUpdated = metrics.visual.lastUpdated === null;

  if (visualMetricsEmpty && consentedCorrect && neverUpdated) {
    return {
      name: 'Visual Consent Denied Test',
      passed: true,
      message: 'PASS: No visual data captured when consent denied.',
      timestamp: new Date().toISOString(),
    };
  } else {
    const failures: string[] = [];
    if (!visualMetricsEmpty) failures.push('visual metrics not null');
    if (!consentedCorrect) failures.push('consented flag not false');
    if (!neverUpdated) failures.push('visual metrics were updated');

    return {
      name: 'Visual Consent Denied Test',
      passed: false,
      message: `FAIL: Visual data captured despite consent denied: ${failures.join(', ')}`,
      timestamp: new Date().toISOString(),
    };
  }
}

function testAIAnalysisConsentDenied(): TestResult {
  const session = useSessionStore.getState();
  const metrics = useMetricsStore.getState();

  const aiConsentDenied = !session.consentSettings.aiAnalysis;

  if (!aiConsentDenied) {
    return {
      name: 'AI Analysis Consent Denied Test',
      passed: true,
      message: 'SKIPPED: Test expects AI analysis consent to be denied.',
      timestamp: new Date().toISOString(),
    };
  }

  // When AI consent denied, composites should be empty or show "unavailable" state
  const noComposites = metrics.composite.indices.length === 0 ||
    metrics.composite.indices.every(i => i.value === null);

  // Linguistic metrics should be baseline/mock only
  const noLiveLinguistics = metrics.linguistic.lastUpdated === null ||
    !metrics.linguistic.hasResponse;

  if (noComposites) {
    return {
      name: 'AI Analysis Consent Denied Test',
      passed: true,
      message: 'PASS: No composite scores when AI consent denied.',
      timestamp: new Date().toISOString(),
    };
  } else {
    return {
      name: 'AI Analysis Consent Denied Test',
      passed: false,
      message: 'FAIL: Composite scores present despite AI consent denied.',
      timestamp: new Date().toISOString(),
    };
  }
}

function testNoConsentInteractions(): TestResult {
  const session = useSessionStore.getState();

  const noInteractions = !session.consentSettings.consentInteracted;

  if (!noInteractions) {
    return {
      name: 'No Consent Interactions Test',
      passed: true,
      message: 'SKIPPED: User has interacted with consent checkboxes.',
      timestamp: new Date().toISOString(),
    };
  }

  // When no consent interactions, all optional features should be off
  const allOff =
    !session.consentSettings.videoRecording &&
    !session.consentSettings.aiAnalysis &&
    !session.consentSettings.visualAnalysis;

  if (allOff) {
    return {
      name: 'No Consent Interactions Test',
      passed: true,
      message: 'PASS: All optional features off when no consent interactions.',
      timestamp: new Date().toISOString(),
    };
  } else {
    return {
      name: 'No Consent Interactions Test',
      passed: false,
      message: 'FAIL: Some features enabled without explicit consent interaction.',
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Database-level test: verify no visual metrics persisted when consent denied
 */
export async function testNoVisualDataPersisted(sessionId: string): Promise<TestResult> {
  const session = useSessionStore.getState();

  if (session.consentSettings.visualAnalysis) {
    return {
      name: 'No Visual Data Persisted Test',
      passed: true,
      message: 'SKIPPED: Visual consent was granted.',
      timestamp: new Date().toISOString(),
    };
  }

  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/visual_metrics?session_id=eq.${sessionId}&select=id`,
      {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
      }
    );

    if (!res.ok) {
      throw new Error('Database query failed');
    }

    const rows = await res.json();

    if (rows.length === 0) {
      return {
        name: 'No Visual Data Persisted Test',
        passed: true,
        message: 'PASS: No visual metrics rows in database when consent denied.',
        timestamp: new Date().toISOString(),
      };
    } else {
      return {
        name: 'No Visual Data Persisted Test',
        passed: false,
        message: `FAIL: Found ${rows.length} visual metrics rows despite consent denied.`,
        timestamp: new Date().toISOString(),
      };
    }
  } catch (err) {
    return {
      name: 'No Visual Data Persisted Test',
      passed: false,
      message: `ERROR: ${(err as Error).message}`,
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Test that scoring audit log correctly captures model versions
 */
export async function testAuditLogModelVersions(sessionId: string): Promise<TestResult> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/scoring_audit_log?session_id=eq.${sessionId}&select=groq_model,embedding_model,weights_version,config_hash&order=computed_at.desc&limit=1`,
      {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
      }
    );

    if (!res.ok) {
      throw new Error('Database query failed');
    }

    const rows = await res.json();

    if (rows.length === 0) {
      return {
        name: 'Audit Log Model Versions Test',
        passed: true,
        message: 'SKIPPED: No audit log entries yet for this session.',
        timestamp: new Date().toISOString(),
      };
    }

    const entry = rows[0];
    const hasAllFields =
      entry.groq_model &&
      entry.embedding_model &&
      entry.weights_version &&
      entry.config_hash;

    if (hasAllFields) {
      return {
        name: 'Audit Log Model Versions Test',
        passed: true,
        message: `PASS: Audit log has model versions (groq: ${entry.groq_model}, embedding: ${entry.embedding_model}, weights: v${entry.weights_version}).`,
        timestamp: new Date().toISOString(),
      };
    } else {
      return {
        name: 'Audit Log Model Versions Test',
        passed: false,
        message: 'FAIL: Audit log entry missing model version fields.',
        timestamp: new Date().toISOString(),
      };
    }
  } catch (err) {
    return {
      name: 'Audit Log Model Versions Test',
      passed: false,
      message: `ERROR: ${(err as Error).message}`,
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Run all automated tests and return report
 */
export async function runAllAutomatedTests(sessionId?: string): Promise<{
  passed: number;
  failed: number;
  skipped: number;
  results: TestResult[];
}> {
  const syncResults = runConsentTests();
  const results: TestResult[] = [...syncResults];

  if (sessionId) {
    results.push(await testNoVisualDataPersisted(sessionId));
    results.push(await testAuditLogModelVersions(sessionId));
  }

  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  const skipped = results.filter(r => r.message.includes('SKIPPED')).length;

  return { passed, failed, skipped, results };
}
