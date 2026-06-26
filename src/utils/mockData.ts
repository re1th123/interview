import type {
  ParsedJD,
  PastSession,
  TranscriptEntry,
  AlertEntry,
  SkillCoverage,
  MetricsState,
} from '../types';

export const MOCK_PARSED_JD: ParsedJD = {
  jobTitle: 'Senior Frontend Engineer',
  department: 'Engineering',
  seniorityLevel: 'Senior',
  requiredSkills: [
    'React',
    'TypeScript',
    'System Design',
    'Performance Optimization',
    'Testing',
    'CI/CD',
    'Accessibility',
    'GraphQL',
  ],
  niceToHaveSkills: ['Next.js', 'WebSockets', 'Figma'],
  requiredExperienceYears: '5+',
  keyResponsibilities: [
    'Lead frontend architecture decisions',
    'Mentor junior developers',
    'Implement performance monitoring',
    'Drive accessibility compliance',
    'Collaborate with product on technical feasibility',
    'Own component library and design system',
    'Conduct code reviews and set standards',
  ],
  cultureValues: [
    'ownership mindset',
    'collaborative culture',
    'fast-paced environment',
    'data-driven decision making',
  ],
  competencyCategories: {
    'Core Frontend': ['React', 'TypeScript', 'Accessibility'],
    'Architecture & Performance': ['System Design', 'Performance Optimization', 'CI/CD'],
    'Data & Integration': ['GraphQL'],
    'Quality & Process': ['Testing'],
  },
};

export const MOCK_PAST_SESSIONS: PastSession[] = [
  {
    id: 'sess-001',
    candidateName: 'Sarah Chen',
    role: 'Senior Frontend Engineer',
    date: '2026-06-14',
    status: 'completed',
    overallFitScore: 82,
  },
  {
    id: 'sess-002',
    candidateName: 'Marcus Johnson',
    role: 'Product Designer',
    date: '2026-06-13',
    status: 'completed',
    overallFitScore: 67,
  },
  {
    id: 'sess-003',
    candidateName: 'Aisha Patel',
    role: 'Backend Engineer',
    date: '2026-06-12',
    status: 'cancelled',
    overallFitScore: null,
  },
  {
    id: 'sess-004',
    candidateName: 'David Kim',
    role: 'Full Stack Developer',
    date: '2026-06-11',
    status: 'completed',
    overallFitScore: 91,
  },
  {
    id: 'sess-005',
    candidateName: 'Elena Rodriguez',
    role: 'Senior Frontend Engineer',
    date: '2026-06-10',
    status: 'completed',
    overallFitScore: 74,
  },
];

export const MOCK_SKILL_COVERAGE: SkillCoverage[] = [
  { skill: 'React', status: 'covered' },
  { skill: 'TypeScript', status: 'covered' },
  { skill: 'System Design', status: 'partial' },
  { skill: 'Performance Optimization', status: 'uncovered' },
  { skill: 'Testing', status: 'partial' },
  { skill: 'CI/CD', status: 'uncovered' },
  { skill: 'Accessibility', status: 'uncovered' },
  { skill: 'GraphQL', status: 'uncovered' },
];

export const MOCK_TRANSCRIPT: TranscriptEntry[] = [
  { id: '1', speaker: 'interviewer', text: "Welcome! Let's start by discussing your experience with React and large-scale applications.", timestamp: '00:00:15' },
  { id: '2', speaker: 'candidate', text: "Thank you. I've been working with React for about six years now, most recently at Acme Corp where I led the migration from a monolithic jQuery app to a micro-frontend architecture using React and TypeScript.", timestamp: '00:00:32' },
  { id: '3', speaker: 'interviewer', text: "That sounds impressive. Can you walk me through how you handled state management in that migration?", timestamp: '00:01:05' },
  { id: '4', speaker: 'candidate', text: "Certainly. We evaluated several options — Redux, MobX, and Zustand — and ultimately chose Zustand for its simplicity and TypeScript support. For cross-cutting concerns like authentication and feature flags, we used React Context at the shell level.", timestamp: '00:01:28' },
  { id: '5', speaker: 'interviewer', text: "How did you ensure performance wasn't impacted during the transition?", timestamp: '00:02:10' },
  { id: '6', speaker: 'candidate', text: "We established performance budgets — each micro-frontend had to stay under 150KB gzipped. I set up Lighthouse CI in our pipeline to catch regressions. We also used React.lazy and Suspense for code splitting, which reduced our initial bundle by about 40%.", timestamp: '00:02:35' },
  { id: '7', speaker: 'interviewer', text: "Let's talk about testing. What was your testing strategy?", timestamp: '00:03:15' },
  { id: '8', speaker: 'candidate', text: "We followed the testing trophy pattern — mostly integration tests with Testing Library, unit tests for utilities, and a thin layer of E2E with Playwright. I believe in testing behavior, not implementation details.", timestamp: '00:03:42' },
  { id: '9', speaker: 'interviewer', text: "Can you give me an example of a time you had to make a difficult technical trade-off?", timestamp: '00:04:20' },
  { id: '10', speaker: 'candidate', text: "Hmm, well... there was this one time when we had to decide between shipping quickly with a known accessibility issue versus delaying the release. I think we ended up doing something in the middle — we shipped but with a plan to fix it in the next sprint.", timestamp: '00:04:50' },
  { id: '11', speaker: 'interviewer', text: "How do you approach mentoring junior developers?", timestamp: '00:05:30' },
  { id: '12', speaker: 'candidate', text: "I pair program with them regularly and conduct structured code reviews focused on learning, not just catching bugs. I also created an internal tech talk series where team members present topics they're learning.", timestamp: '00:05:55' },
];

export const MOCK_ALERTS: AlertEntry[] = [
  { id: 'a1', timestamp: '04:50', type: 'silence', message: 'Extended silence detected — may indicate processing time or uncertainty', acknowledged: false },
  { id: 'a2', timestamp: '04:55', type: 'vocal_stress', message: 'Sustained elevated vocal stress observed — consider context and environment', acknowledged: false },
  { id: 'a3', timestamp: '09:12', type: 'contradiction', message: 'Possible inconsistency detected — may warrant clarification', acknowledged: false },
  { id: 'a4', timestamp: '12:30', type: 'low_relevance', message: 'Low JD relevance detected — may warrant follow-up questions', acknowledged: true },
];

function nowTime(): string {
  return new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function createMockMetrics(): MetricsState {
  const now = nowTime();
  return {
    overview: {
      overallFitScore: 72,
      alerts: MOCK_ALERTS.slice(0, 2),
      sessionTimer: 355,
      currentQuestion: 'How do you approach mentoring junior developers?',
      questionProgress: { current: 4, total: 10 },
      lastUpdated: now,
    },
    jdFit: {
      jdRelevanceCurrent: 78,
      jdRelevanceAverage: 71,
      skillMatchPercentage: 62,
      skillCoverage: MOCK_SKILL_COVERAGE,
      responsibilityCoverage: { addressed: 3, total: 7 },
      experienceAlignment: 'matched',
      cultureValuesCoverage: [
        { phrase: 'ownership mindset', status: 'covered', similarity: 0.81, substantiatingSegmentId: 'seg-0004' },
        { phrase: 'collaborative culture', status: 'partial', similarity: 0.61, substantiatingSegmentId: 'seg-0002' },
        { phrase: 'fast-paced environment', status: 'uncovered', similarity: 0.38, substantiatingSegmentId: null },
        { phrase: 'data-driven decision making', status: 'covered', similarity: 0.79, substantiatingSegmentId: 'seg-0006' },
      ],
      domainKnowledgeDepthCurrent: 70,
      domainKnowledgeDepthAverage: 67,
      scoringMode: 'embedding',
      lastUpdated: now,
    },
    linguistic: {
      starScores: [
        { questionIndex: 1, score: 85 },
        { questionIndex: 2, score: 70 },
        { questionIndex: 3, score: 55 },
        { questionIndex: 4, score: 40 },
      ],
      lexicalDiversity: 0.68,
      lexicalDiversityLabel: 'Strong vocabulary range',
      logicalCoherence: 74,
      specificityIndex: 74,
      hedgingAssertiveRatio: { hedging: 32, assertive: 68 },
      sentimentTrend: [
        { question: 1, score: 65 },
        { question: 2, score: 70 },
        { question: 3, score: 72 },
        { question: 4, score: 55 },
      ],
      onTopicRatio: 0.82,
      grammarScore: 78,
      jargonScore: 72,
      storytellingScore: 65,
      domainDepthScore: 70,
      ownershipScore: 80,
      followThroughScore: 75,
      starResultQuantified: false,
      problemSolvingStructure: 68,
      elaborationDepthScore: 72,
      collaborativeFramingScore: 80,
      isProbing: false,
      durationMs: 45000,
      wordCount: 120,
      isNarrative: true,
      starCompleteness: { situation: true, task: true, action: true, result: false },
      starPercentage: 75,
      hasResponse: true,
      lastUpdated: now,
    },
    vocal: {
      speechRateWPM: 142,
      speechRateHistory: [
        { time: '0:30', wpm: 130 },
        { time: '1:00', wpm: 138 },
        { time: '2:00', wpm: 145 },
        { time: '3:00', wpm: 142 },
        { time: '4:00', wpm: 128 },
        { time: '5:00', wpm: 135 },
      ],
      fillerWordCount: 7,
      fillerWordRate: 3.2,
      rmsEnergyMean: 0.045,
      rmsEnergyStd: 0.012,
      pauseFrequency: 4,
      pauseDuration: 1.8,
      vocalStress: 'medium',
      responseLatency: 2.3,
      articulationClarity: 68,
      enthusiasmScore: 55,
      lastUpdated: now,
    },
    visual: {
      eyeContactPercentage: null,
      blinkRate: null,
      blinkRateContext: null,
      smileFrequency: null,
      engagementScore: null,
      consented: false,
      lastUpdated: null,
    },
    composite: {
      indices: [
        { key: 'eq', label: 'EQ Index', value: 71, interpretation: 'Strong empathy signals in collaborative questions' },
        { key: 'aq', label: 'AQ/Composure Index', value: 65, interpretation: 'Slight dip under pressure questions' },
        { key: 'cq', label: 'CQ Index', value: 73, interpretation: 'Clear and structured communication style' },
        { key: 'comm', label: 'Communication Quotient', value: 76, interpretation: 'Articulate with occasional hedging' },
        { key: 'conf', label: 'Confidence Index', value: 62, interpretation: 'Moderate confidence; hedging on trade-off questions' },
      ],
      lastUpdated: now,
    },
    personalitySignals: {
      signals: [
        { key: 'composure', label: 'Composure & Stability', value: 71, band: 'Moderate Composure', color: 'amber', description: 'Pitch stability and conversational filler rate under pressure.', contributingInputs: ['vocalStress', 'segmentedFillerRate'] },
        { key: 'clarity', label: 'Clarity & Structuring', value: 75, band: 'Structured', color: 'green', description: 'Logical narrative flow and STAR completeness.', contributingInputs: ['logicalCoherence', 'starCompleteness'] },
        { key: 'engagement', label: 'Engagement & Adaptability', value: 73, band: 'Warm Engagement', color: 'green', description: 'Vocal modulation and screen attention.', contributingInputs: ['enthusiasmScore', 'eyeContactPercentage'] }
      ],
      interpretation: 'Demonstrates a structured, collaborative communication style with solid clarity.',
      lastUpdated: now,
      answerCount: 4
    },
    alerts: MOCK_ALERTS,
    transcript: MOCK_TRANSCRIPT,
    connectionStatus: 'connected',
    dataLoaded: false,
    dashboardCollapsed: false,
    loadingSection: null,
  };
}
