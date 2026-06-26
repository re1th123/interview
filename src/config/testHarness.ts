/**
 * Test harness configuration for mock interview scenarios
 *
 * DEV MODE ONLY - never exposed to interviewer or candidate users
 * Enables automated testing of the full pipeline with scripted inputs
 */

export const TEST_HARNESS_ENABLED = import.meta.env.VITE_TEST_HARNESS === 'true' ||
  window.location.hostname === 'localhost' && new URLSearchParams(window.location.search).has('testMode');

export interface MockScenario {
  id: string;
  name: string;
  description: string;
  transcriptScript: Array<{ speaker: 'interviewer' | 'candidate'; text: string; delayMs: number }>;
  metadata: {
    expectedDurationMinutes: number;
    expectedSkillCoverage: number;
    expectedAlertCount: number;
    hasSelfCorrection: boolean;
    hasContradiction: boolean;
    hasEvasiveAnswers: boolean;
    lowAsrConfidence: boolean;
    visualConsentDenied: boolean;
    networkInterrupted: boolean;
    embeddingFailureSimulated: boolean;
    groqRateLimitExhausted: boolean;
  };
}

export const MOCK_SCENARIOS: MockScenario[] = [
  {
    id: 'baseline-ideal',
    name: 'Baseline: Ideal Candidate',
    description: 'Strong technical answers, good communication, no issues',
    transcriptScript: [
      { speaker: 'interviewer', text: "Tell me about your experience with React and TypeScript.", delayMs: 1000 },
      { speaker: 'candidate', text: "I've been working with React for about five years now, starting with class components and migrating through hooks. At my last company, I led the migration of a large e-commerce platform from a monolithic jQuery application to a React micro-frontend architecture using TypeScript. This reduced our bundle size by 60% and improved time-to-interactive by 3 seconds.", delayMs: 2000 },
      { speaker: 'interviewer', text: "How do you handle state management in large applications?", delayMs: 1500 },
      { speaker: 'candidate', text: "I typically start with React Context for local state and graduate to Zustand or Redux Toolkit when the state becomes complex. For the e-commerce platform, we used Zustand for cart and user state, with React Query for server state. The key is keeping derived state computed rather than duplicated.", delayMs: 2500 },
      { speaker: 'interviewer', text: "Describe a challenging performance issue you solved.", delayMs: 1000 },
      { speaker: 'candidate', text: "We had a product listing page rendering 500 items that was taking 4 seconds to become interactive. I profiled it with React DevTools and found unnecessary re-renders from prop drilling. I implemented a virtualized list with @tanstack/react-virtual, memoized the item components, and moved filtering logic to a Web Worker. The page now renders in under 300ms.", delayMs: 3000 },
      { speaker: 'interviewer', text: "How do you approach testing?", delayMs: 1000 },
      { speaker: 'candidate', text: "I follow the testing trophy philosophy. Unit tests for pure business logic with Jest, integration tests for component interactions with React Testing Library, and end-to-end tests for critical user flows with Playwright. We had 85% coverage on the e-commerce platform, with the most value coming from integration tests that caught regressions early.", delayMs: 2000 },
    ],
    metadata: {
      expectedDurationMinutes: 12,
      expectedSkillCoverage: 75,
      expectedAlertCount: 0,
      hasSelfCorrection: false,
      hasContradiction: false,
      hasEvasiveAnswers: false,
      lowAsrConfidence: false,
      visualConsentDenied: false,
      networkInterrupted: false,
      embeddingFailureSimulated: false,
      groqRateLimitExhausted: false,
    },
  },
  {
    id: 'self-correction',
    name: 'Self-Correcting Candidate',
    description: 'Candidate catches and corrects their own mistakes - should NOT trigger contradiction alert',
    transcriptScript: [
      { speaker: 'interviewer', text: "How many years of experience do you have with Node.js?", delayMs: 1000 },
      { speaker: 'candidate', text: "About 2 years... actually, let me correct that, it's closer to 3 years. I started with Node in 2021 on a side project, and by 2022 I was using it professionally for API development.", delayMs: 2000 },
      { speaker: 'interviewer', text: "Tell me about a bug you debugged.", delayMs: 1500 },
      { speaker: 'candidate', text: "There was a memory leak in our WebSocket handler. I originally thought it was a callback issue, but actually wait, no - it ended up being a lingering event listener that wasn't cleaned up on component unmount. The callback part was fine, I was wrong about that. We fixed it with a useEffect cleanup function.", delayMs: 2500 },
    ],
    metadata: {
      expectedDurationMinutes: 8,
      expectedSkillCoverage: 40,
      expectedAlertCount: 0,
      hasSelfCorrection: true,
      hasContradiction: false,
      hasEvasiveAnswers: false,
      lowAsrConfidence: false,
      visualConsentDenied: false,
      networkInterrupted: false,
      embeddingFailureSimulated: false,
      groqRateLimitExhausted: false,
    },
  },
  {
    id: 'actual-contradiction',
    name: 'Genuine Contradiction',
    description: 'Candidate makes inconsistent factual claims - should trigger contradiction alert',
    transcriptScript: [
      { speaker: 'interviewer', text: "How many years of experience do you have with AWS?", delayMs: 1000 },
      { speaker: 'candidate', text: "I have about 5 years of experience with AWS, working with EC2, S3, Lambda, and CloudFormation since 2019.", delayMs: 2000 },
      { speaker: 'interviewer', text: "Tell me about your cloud architecture experience.", delayMs: 1500 },
      { speaker: 'candidate', text: "I started working with AWS in 2023 when we migrated our on-premise infrastructure. I have about 1 year of hands-on experience with the core services.", delayMs: 2500 },
    ],
    metadata: {
      expectedDurationMinutes: 6,
      expectedSkillCoverage: 30,
      expectedAlertCount: 1,
      hasSelfCorrection: false,
      hasContradiction: true,
      hasEvasiveAnswers: false,
      lowAsrConfidence: false,
      visualConsentDenied: false,
      networkInterrupted: false,
      embeddingFailureSimulated: false,
      groqRateLimitExhausted: false,
    },
  },
  {
    id: 'evasive-low-relevance',
    name: 'Evasive/Low Relevance',
    description: 'Candidate dodges questions and drifts from JD requirements',
    transcriptScript: [
      { speaker: 'interviewer', text: "Tell me about a time you had to make a difficult trade-off between speed and quality.", delayMs: 1000 },
      { speaker: 'candidate', text: "Well, I think the important thing is to really understand the context behind any decision. In my career, I've seen many situations where teams have had to make various choices. It really depends on the specific circumstances.", delayMs: 4000 },
      { speaker: 'interviewer', text: "Can you give me a specific example?", delayMs: 1500 },
      { speaker: 'candidate', text: "There was a project where we had some timelines. The team worked together. We delivered something. It was a learning experience for everyone involved.", delayMs: 3000 },
      { speaker: 'interviewer', text: "What specific trade-off did you make?", delayMs: 1000 },
      { speaker: 'candidate', text: "I believe in balance. Finding the right approach takes time. Collaboration is key. We use agile methodologies to ensure alignment.", delayMs: 5000 },
    ],
    metadata: {
      expectedDurationMinutes: 10,
      expectedSkillCoverage: 10,
      expectedAlertCount: 2,
      hasSelfCorrection: false,
      hasContradiction: false,
      hasEvasiveAnswers: true,
      lowAsrConfidence: false,
      visualConsentDenied: false,
      networkInterrupted: false,
      embeddingFailureSimulated: false,
      groqRateLimitExhausted: false,
    },
  },
  {
    id: 'visual-consent-denied',
    name: 'Visual Consent Denied',
    description: 'Candidate does not consent to video analysis - visual metrics should be entirely unavailable',
    transcriptScript: [
      { speaker: 'interviewer', text: "Tell me about your experience.", delayMs: 1000 },
      { speaker: 'candidate', text: "I have 4 years of experience building full-stack applications with React and Node.js.", delayMs: 1500 },
    ],
    metadata: {
      expectedDurationMinutes: 5,
      expectedSkillCoverage: 30,
      expectedAlertCount: 0,
      hasSelfCorrection: false,
      hasContradiction: false,
      hasEvasiveAnswers: false,
      lowAsrConfidence: false,
      visualConsentDenied: true,
      networkInterrupted: false,
      embeddingFailureSimulated: false,
      groqRateLimitExhausted: false,
    },
  },
  {
    id: 'network-interruption',
    name: 'Network Interruption',
    description: 'Simulates connection drops mid-session',
    transcriptScript: [
      { speaker: 'interviewer', text: "Tell me about your background.", delayMs: 1000 },
      { speaker: 'candidate', text: "I started my career in 2018 as a junior developer...", delayMs: 2000 },
      // Network drop simulated by long delay
      { speaker: 'candidate', text: "...and I've been working with React since 2020.", delayMs: 8000 }, // Long gap
    ],
    metadata: {
      expectedDurationMinutes: 8,
      expectedSkillCoverage: 25,
      expectedAlertCount: 1,
      hasSelfCorrection: false,
      hasContradiction: false,
      hasEvasiveAnswers: false,
      lowAsrConfidence: false,
      visualConsentDenied: false,
      networkInterrupted: true,
      embeddingFailureSimulated: false,
      groqRateLimitExhausted: false,
    },
  },
  {
    id: 'short-rushed',
    name: 'Short/Rushed Interview',
    description: 'Very brief answers, minimal elaboration',
    transcriptScript: [
      { speaker: 'interviewer', text: "Tell me about your experience.", delayMs: 500 },
      { speaker: 'candidate', text: "3 years React.", delayMs: 800 },
      { speaker: 'interviewer', text: "What testing frameworks do you use?", delayMs: 500 },
      { speaker: 'candidate', text: "Jest.", delayMs: 600 },
      { speaker: 'interviewer', text: "Describe your deployment process.", delayMs: 500 },
      { speaker: 'candidate', text: "CI/CD with GitHub Actions.", delayMs: 500 },
    ],
    metadata: {
      expectedDurationMinutes: 3,
      expectedSkillCoverage: 20,
      expectedAlertCount: 2,
      hasSelfCorrection: false,
      hasContradiction: false,
      hasEvasiveAnswers: false,
      lowAsrConfidence: false,
      visualConsentDenied: false,
      networkInterrupted: false,
      embeddingFailureSimulated: false,
      groqRateLimitExhausted: false,
    },
  },
  {
    id: 'openrouter-failure',
    name: 'OpenRouter Embedding Failure',
    description: 'Simulates embedding model failure - should trigger chat fallback',
    transcriptScript: [
      { speaker: 'interviewer', text: "What is your experience with TypeScript?", delayMs: 1000 },
      { speaker: 'candidate', text: "I have been using TypeScript for the past 4 years, starting with version 3.5 and now using 5.x for all new projects.", delayMs: 2000 },
    ],
    metadata: {
      expectedDurationMinutes: 5,
      expectedSkillCoverage: 35,
      expectedAlertCount: 0,
      hasSelfCorrection: false,
      hasContradiction: false,
      hasEvasiveAnswers: false,
      lowAsrConfidence: false,
      visualConsentDenied: false,
      networkInterrupted: false,
      embeddingFailureSimulated: true,
      groqRateLimitExhausted: false,
    },
  },
  {
    id: 'groq-rate-limit',
    name: 'Groq Rate Limit Exhaustion',
    description: 'Simulates high-volume Groq calls exceeding free-tier limits',
    transcriptScript: [
      { speaker: 'interviewer', text: "Let's go through several technical questions quickly.", delayMs: 500 },
      // Multiple rapid Q&A to trigger rate limits
      { speaker: 'candidate', text: "I use React hooks for state management.", delayMs: 300 },
      { speaker: 'candidate', text: "I prefer functional components over class components.", delayMs: 300 },
      { speaker: 'candidate', text: "Context API is useful for global state.", delayMs: 300 },
      { speaker: 'candidate', text: "I've used Redux in large applications.", delayMs: 300 },
      { speaker: 'candidate', text: "Testing is important for reliability.", delayMs: 300 },
      { speaker: 'candidate', text: "CI/CD pipelines automate deployment.", delayMs: 300 },
      { speaker: 'candidate', text: "Code reviews improve code quality.", delayMs: 300 },
      { speaker: 'candidate', text: "Documentation helps team collaboration.", delayMs: 300 },
    ],
    metadata: {
      expectedDurationMinutes: 4,
      expectedSkillCoverage: 45,
      expectedAlertCount: 0,
      hasSelfCorrection: false,
      hasContradiction: false,
      hasEvasiveAnswers: false,
      lowAsrConfidence: false,
      visualConsentDenied: false,
      networkInterrupted: false,
      embeddingFailureSimulated: false,
      groqRateLimitExhausted: true,
    },
  },
  {
    id: 'low-asr-confidence',
    name: 'Low ASR Confidence (Heavy Accent)',
    description: 'Simulates transcription with low confidence scores',
    transcriptScript: [
      { speaker: 'interviewer', text: "Tell me about your project experience.", delayMs: 1000 },
      { speaker: 'candidate', text: "I worked on many projects with microservices architecture using Kubernetes and Docker for containerization. The system handled about million requests per day with horizontal pod autoscaling.", delayMs: 3000 },
    ],
    metadata: {
      expectedDurationMinutes: 6,
      expectedSkillCoverage: 40,
      expectedAlertCount: 0,
      hasSelfCorrection: false,
      hasContradiction: false,
      hasEvasiveAnswers: false,
      lowAsrConfidence: true,
      visualConsentDenied: false,
      networkInterrupted: false,
      embeddingFailureSimulated: false,
      groqRateLimitExhausted: false,
    },
  },
];

/**
 * Test harness state tracking
 */
export interface TestRunResult {
  scenarioId: string;
  runTimestamp: string;
  compositeScores: Record<string, number>;
  overallFitScore: number | null;
  alertCount: number;
  processingLatencyMs: number;
  scoringMode: string;
  modelVersions: {
    groqModel: string;
    embeddingModel: string;
    weightsVersion: string;
  };
  consistencyMetrics?: {
    scoreVariance: number;
    sameInputDifferentOutput: boolean;
  };
}

// Store for consistency testing (comparing multiple runs)
const testRunHistory: TestRunResult[] = [];

export function recordTestRun(result: TestRunResult): void {
  testRunHistory.push(result);
}

export function getTestRunHistory(): TestRunResult[] {
  return [...testRunHistory];
}

export function clearTestRunHistory(): void {
  testRunHistory.length = 0;
}

/**
 * Compare scoring consistency across multiple runs of the same scenario
 */
export function analyzeConsistency(scenarioId: string): {
  runs: TestRunResult[];
  variance: Record<string, number>;
  meanScores: Record<string, number>;
  isConsistent: boolean;
} | null {
  const runs = testRunHistory.filter(r => r.scenarioId === scenarioId);
  if (runs.length < 2) return null;

  // Calculate variance for each composite
  const scoreKeys = Object.keys(runs[0]?.compositeScores || {});
  const variance: Record<string, number> = {};
  const meanScores: Record<string, number> = {};

  for (const key of scoreKeys) {
    const values = runs.map(r => r.compositeScores[key] ?? 0);
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const v = values.reduce((a, val) => a + Math.pow(val - mean, 2), 0) / values.length;
    variance[key] = v;
    meanScores[key] = Math.round(mean);
  }

  // Consider consistent if variance < 25 for all scores (standard deviation < 5)
  const maxVariance = Math.max(...Object.values(variance));
  const isConsistent = maxVariance < 25;

  return { runs, variance, meanScores, isConsistent };
}
