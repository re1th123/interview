import type { ParsedJD, CandidateInfo, ConsentSettings, OverviewMetrics, JDFitMetrics, LinguisticMetrics, VocalMetrics, VisualMetrics, CompositeIndices, PersonalitySignals, AlertEntry, TranscriptEntry } from '../types';
import { MOCK_PARSED_JD } from './mockData';

export interface CompletedSessionDataExtended {
  sessionId: string;
  candidateInfo: CandidateInfo;
  parsedJD: ParsedJD;
  consentSettings: ConsentSettings;
  overview: OverviewMetrics;
  jdFit: JDFitMetrics;
  linguistic: LinguisticMetrics;
  vocal: VocalMetrics;
  visual: VisualMetrics;
  composite: CompositeIndices;
  personalitySignals: PersonalitySignals;
  alerts: AlertEntry[];
  transcript: TranscriptEntry[];
  interviewerName: string;
  sessionDuration: number;
  jdVersion: string;
  completeness: number; // 0 - 100
  completenessNote?: string;
  summaryStatus?: 'generating' | 'completed';
  aiSummary: string;
}

const DESIGNER_JD: ParsedJD = {
  jobTitle: 'Product Designer',
  department: 'Design',
  seniorityLevel: 'Mid-Senior',
  requiredSkills: ['Figma', 'User Research', 'Prototyping', 'Design Systems', 'UI Animation'],
  niceToHaveSkills: ['Webflow', 'HTML/CSS', 'Illustrator'],
  requiredExperienceYears: '4+',
  keyResponsibilities: [
    'Create intuitive, user-friendly mobile and web designs',
    'Conduct user testing and synthesize feedback',
    'Maintain and scale the corporate design system',
    'Collaborate with engineering on developer handoffs'
  ],
  cultureValues: ['user empathy', 'iterative improvement', 'radical transparency'],
  competencyCategories: {
    'Design Execution': ['Figma', 'UI Animation'],
    'Research & Strategy': ['User Research', 'Prototyping'],
    'Collaboration & Process': ['Design Systems']
  }
};

const MODIFIED_FRONTEND_JD: ParsedJD = {
  ...MOCK_PARSED_JD,
  jobTitle: 'Senior Frontend Engineer (v1.1 - Core/Node)',
  requiredSkills: [...MOCK_PARSED_JD.requiredSkills, 'Node.js', 'Web3'],
  competencyCategories: {
    ...MOCK_PARSED_JD.competencyCategories,
    'Backend Integration': ['Node.js', 'Web3']
  }
};

export const COMPLETED_SESSIONS_DB: Record<string, CompletedSessionDataExtended> = {
  'sess-001': {
    sessionId: 'sess-001',
    candidateInfo: {
      name: 'Sarah Chen',
      email: 'sarah.chen@example.com',
      roleApplyingFor: 'Senior Frontend Engineer'
    },
    parsedJD: MOCK_PARSED_JD,
    consentSettings: {
      videoRecording: true,
      aiAnalysis: true,
      visualAnalysis: true,
      consentInteracted: true
    },
    overview: {
      overallFitScore: 82,
      alerts: [
        { id: 'a1', timestamp: '04:50', type: 'silence', message: 'Extended silence detected — may indicate processing time or uncertainty', acknowledged: false },
        { id: 'a2', timestamp: '09:12', type: 'vocal_stress', message: 'Sustained elevated vocal stress observed — consider context', acknowledged: true }
      ],
      sessionTimer: 2700,
      currentQuestion: null,
      questionProgress: { current: 10, total: 10 },
      lastUpdated: '14:35:00'
    },
    jdFit: {
      jdRelevanceCurrent: 85,
      jdRelevanceAverage: 81,
      skillMatchPercentage: 88,
      skillCoverage: [
        { skill: 'React', status: 'covered' },
        { skill: 'TypeScript', status: 'covered' },
        { skill: 'System Design', status: 'covered' },
        { skill: 'Performance Optimization', status: 'covered' },
        { skill: 'Testing', status: 'partial' },
        { skill: 'CI/CD', status: 'covered' },
        { skill: 'Accessibility', status: 'partial' },
        { skill: 'GraphQL', status: 'uncovered' }
      ],
      responsibilityCoverage: { addressed: 6, total: 7 },
      experienceAlignment: 'matched',
      cultureValuesCoverage: [
        { phrase: 'ownership mindset', status: 'covered', similarity: 0.88, substantiatingSegmentId: 'seg-0001' },
        { phrase: 'collaborative culture', status: 'covered', similarity: 0.82, substantiatingSegmentId: 'seg-0002' },
        { phrase: 'fast-paced environment', status: 'partial', similarity: 0.62, substantiatingSegmentId: 'seg-0003' },
        { phrase: 'data-driven decision making', status: 'covered', similarity: 0.85, substantiatingSegmentId: 'seg-0004' }
      ],
      domainKnowledgeDepthCurrent: 85,
      domainKnowledgeDepthAverage: 80,
      scoringMode: 'embedding',
      lastUpdated: '14:35:00'
    },
    linguistic: {
      starScores: [
        { questionIndex: 1, score: 90 },
        { questionIndex: 2, score: 85 },
        { questionIndex: 3, score: 75 },
        { questionIndex: 4, score: 80 }
      ],
      lexicalDiversity: 0.72,
      lexicalDiversityLabel: 'Strong vocabulary range',
      logicalCoherence: 84,
      specificityIndex: 82,
      hedgingAssertiveRatio: { hedging: 20, assertive: 80 },
      sentimentTrend: [
        { question: 1, score: 75 },
        { question: 2, score: 80 },
        { question: 3, score: 68 },
        { question: 4, score: 85 }
      ],
      onTopicRatio: 0.92,
      grammarScore: 88,
      jargonScore: 85,
      storytellingScore: 80,
      domainDepthScore: 82,
      ownershipScore: 85,
      followThroughScore: 80,
      starResultQuantified: true,
      problemSolvingStructure: 85,
      elaborationDepthScore: 80,
      collaborativeFramingScore: 90,
      isProbing: false,
      durationMs: 32000,
      wordCount: 140,
      isNarrative: true,
      starCompleteness: { situation: true, task: true, action: true, result: true },
      starPercentage: 100,
      hasResponse: true,
      lastUpdated: '14:35:00'
    },
    vocal: {
      speechRateWPM: 138,
      speechRateHistory: [
        { time: '1:00', wpm: 125 },
        { time: '2:00', wpm: 132 },
        { time: '3:00', wpm: 140 },
        { time: '4:00', wpm: 138 },
        { time: '5:00', wpm: 145 }
      ],
      fillerWordCount: 12,
      fillerWordRate: 2.8,
      rmsEnergyMean: 0.045,
      rmsEnergyStd: 0.012,
      pauseFrequency: 6,
      pauseDuration: 1.2,
      vocalStress: 'low',
      responseLatency: 1.8,
      articulationClarity: 85,
      enthusiasmScore: 78,
      lastUpdated: '14:35:00'
    },
    visual: {
      eyeContactPercentage: 83,
      blinkRate: 16,
      blinkRateContext: 'Normal attention',
      smileFrequency: 15,
      engagementScore: 82,
      consented: true,
      lastUpdated: '14:35:00'
    },
    composite: {
      indices: [
        { key: 'comm', label: 'Communication Quotient (CQ)', value: 85, interpretation: 'Highly articulate, structures thoughts logically with minimal filler rate.', contributingInputs: ['Lexical Diversity', 'Logical Coherence', 'Specificity'] },
        { key: 'eq', label: 'EQ Index', value: 80, interpretation: 'High emotional stability. Assertive tone with active listening indicators.', contributingInputs: ['Assertive Ratio', 'Smile Frequency', 'Modulation'] },
        { key: 'aq', label: 'AQ/Composure Index', value: 78, interpretation: 'Maintains steady speech patterns and brief pauses under pressure.', contributingInputs: ['Vocal Stress', 'Response Latency', 'Speech Rate Stability'] },
        { key: 'cq', label: 'Curiosity Quotient', value: 84, interpretation: 'Asked clarifying technical questions and elaborated on edge cases.', contributingInputs: ['Questions Asked', 'Elaboration Depth'] },
        { key: 'conf', label: 'Confidence Index', value: 82, interpretation: 'Speaks with high assertiveness and vocal energy.', contributingInputs: ['Assertive Language', 'Energy Mean', 'Vocal Clues'] },
        { key: 'iq_proxy', label: 'IQ Proxy (Reasoning Structure)', value: 85, interpretation: 'Demonstrated outstanding structured problem solving and critical analysis.', contributingInputs: ['Problem Solving Structure', 'Logical Coherence'] }
      ],
      lastUpdated: '14:35:00'
    },
    personalitySignals: {
      signals: [
        { key: 'composure', label: 'Composure & Stability', value: 82, band: 'High Composure', color: 'green', description: 'Exceptional pitch stability and low conversational filler rate under technical probing.', contributingInputs: ['vocalStress', 'segmentedFillerRate', 'isProbing'] },
        { key: 'clarity', label: 'Clarity & Structuring', value: 88, band: 'Highly Structured', color: 'green', description: 'Logical narrative flow, high STAR completeness, and low density of hedging phrases.', contributingInputs: ['logicalCoherence', 'hedgingAssertiveRatio', 'starCompleteness'] },
        { key: 'engagement', label: 'Engagement & Adaptability', value: 80, band: 'High Engagement', color: 'green', description: 'Strong vocal modulation, dynamic pitch range, and consistent screen attention.', contributingInputs: ['enthusiasmScore', 'eyeContactPercentage', 'rmsEnergyStd'] }
      ],
      interpretation: 'Sarah exhibits a structured, confident communication style. She remains composed during challenging technical questions and actively collaborates with the interviewer.',
      lastUpdated: '14:35:00',
      answerCount: 6
    },
    alerts: [
      { id: 'a1', timestamp: '04:50', type: 'silence', message: 'Extended silence detected — may indicate processing time or uncertainty', acknowledged: false },
      { id: 'a2', timestamp: '09:12', type: 'vocal_stress', message: 'Sustained elevated vocal stress observed — consider context', acknowledged: true }
    ],
    transcript: [
      { id: 't1', speaker: 'interviewer', timestamp: '00:05', text: 'Hi Sarah, welcome! Let\'s start by talking about React and how you\'ve handled architecture in your past projects.' },
      { id: 't2', speaker: 'candidate', timestamp: '00:25', text: 'Thanks! At my previous role at Acme Corp, I led our migration from a legacy single bundle to a micro-frontend architecture using React, Webpack Module Federation, and TypeScript. We had to support 15 independent product squads, so we built a custom CLI generator to scaffold federated components with pre-configured routing and state patterns.' },
      { id: 't3', speaker: 'interviewer', timestamp: '01:50', text: 'That sounds like a major undertaking. How did you handle state management across those micro-frontends?' },
      { id: 't4', speaker: 'candidate', timestamp: '02:15', text: 'We established a rule: micro-frontends should be decoupled and share minimal state. For local slice management, we used Zustand since it has a very small footprint and excellent TypeScript support. For global shared state, like user sessions and active accounts, we used a lightweight event bus on the window object combined with Custom Events, which kept our build pipelines completely independent.' },
      { id: 't5', speaker: 'interviewer', timestamp: '03:40', text: 'Can you give an example of a difficult performance trade-off you had to make?' },
      { id: 't6', speaker: 'candidate', timestamp: '04:02', text: 'Yes, we had a page rendering complex charting dashboards. The client wanted real-time rendering. We tried React Virtualized and SVG renders, but the CPU load was too high on lower-end devices. I had to make the trade-off of reducing real-time polling from 1s to 5s, and batching canvas updates instead of full React re-renders. This dropped memory usage by 60% at the cost of a slightly delayed UI update, which we communicated clearly with loader skeletons.' }
    ],
    interviewerName: 'Alex Rivera',
    sessionDuration: 2700,
    jdVersion: 'v1.0',
    completeness: 100,
    aiSummary: 'Sarah Chen is an exceptional Senior Frontend candidate who demonstrated deep technical knowledge in React, micro-frontends, and system performance. Her communication is highly structured and professional, scoring near the top of the band for logical coherence. She has excellent teamwork capabilities and uses metrics to drive engineering decisions.'
  },
  'sess-002': {
    sessionId: 'sess-002',
    candidateInfo: {
      name: 'Marcus Johnson',
      email: 'marcus.j@example.com',
      roleApplyingFor: 'Product Designer'
    },
    parsedJD: DESIGNER_JD,
    consentSettings: {
      videoRecording: false,
      aiAnalysis: true,
      visualAnalysis: false,
      consentInteracted: true
    },
    overview: {
      overallFitScore: 67,
      alerts: [
        { id: 'a3', timestamp: '12:30', type: 'low_relevance', message: 'Low JD relevance detected — may warrant follow-up questions', acknowledged: false }
      ],
      sessionTimer: 2400,
      currentQuestion: null,
      questionProgress: { current: 8, total: 8 },
      lastUpdated: '11:20:00'
    },
    jdFit: {
      jdRelevanceCurrent: 68,
      jdRelevanceAverage: 65,
      skillMatchPercentage: 70,
      skillCoverage: [
        { skill: 'Figma', status: 'covered' },
        { skill: 'User Research', status: 'covered' },
        { skill: 'Prototyping', status: 'partial' },
        { skill: 'Design Systems', status: 'covered' },
        { skill: 'UI Animation', status: 'uncovered' }
      ],
      responsibilityCoverage: { addressed: 3, total: 4 },
      experienceAlignment: 'matched',
      cultureValuesCoverage: [
        { phrase: 'user empathy', status: 'covered', similarity: 0.89, substantiatingSegmentId: 'seg-0010' },
        { phrase: 'iterative improvement', status: 'partial', similarity: 0.58, substantiatingSegmentId: 'seg-0011' },
        { phrase: 'radical transparency', status: 'uncovered', similarity: 0.35, substantiatingSegmentId: null }
      ],
      domainKnowledgeDepthCurrent: 70,
      domainKnowledgeDepthAverage: 68,
      scoringMode: 'embedding',
      lastUpdated: '11:20:00'
    },
    linguistic: {
      starScores: [
        { questionIndex: 1, score: 70 },
        { questionIndex: 2, score: 65 },
        { questionIndex: 3, score: 60 }
      ],
      lexicalDiversity: 0.65,
      lexicalDiversityLabel: 'Moderate vocabulary range',
      logicalCoherence: 70,
      specificityIndex: 68,
      hedgingAssertiveRatio: { hedging: 40, assertive: 60 },
      sentimentTrend: [
        { question: 1, score: 60 },
        { question: 2, score: 68 },
        { question: 3, score: 70 }
      ],
      onTopicRatio: 0.80,
      grammarScore: 82,
      jargonScore: 68,
      storytellingScore: 78,
      domainDepthScore: 68,
      ownershipScore: 70,
      followThroughScore: 68,
      starResultQuantified: false,
      problemSolvingStructure: 68,
      elaborationDepthScore: 70,
      collaborativeFramingScore: 85,
      isProbing: false,
      durationMs: 35000,
      wordCount: 110,
      isNarrative: true,
      starCompleteness: { situation: true, task: true, action: true, result: false },
      starPercentage: 75,
      hasResponse: true,
      lastUpdated: '11:20:00'
    },
    vocal: {
      speechRateWPM: 145,
      speechRateHistory: [
        { time: '1:00', wpm: 135 },
        { time: '2:00', wpm: 152 },
        { time: '3:00', wpm: 148 },
        { time: '4:00', wpm: 145 }
      ],
      fillerWordCount: 22,
      fillerWordRate: 5.5,
      rmsEnergyMean: 0.038,
      rmsEnergyStd: 0.008,
      pauseFrequency: 8,
      pauseDuration: 1.9,
      vocalStress: 'medium',
      responseLatency: 2.5,
      articulationClarity: 74,
      enthusiasmScore: 65,
      lastUpdated: '11:20:00'
    },
    visual: {
      eyeContactPercentage: null,
      blinkRate: null,
      blinkRateContext: null,
      smileFrequency: null,
      engagementScore: null,
      consented: false,
      lastUpdated: null
    },
    composite: {
      indices: [
        { key: 'comm', label: 'Communication Quotient (CQ)', value: 68, interpretation: 'Friendly and collaborative tone, but uses more hedging phrases and filler words than average.', contributingInputs: ['Lexical Diversity', 'Logical Coherence', 'Specificity'] },
        { key: 'eq', label: 'EQ Index', value: 78, interpretation: 'High empathy signals and collaborative language. Focused on user research and feelings.', contributingInputs: ['Assertive Ratio', 'Smile Frequency', 'Modulation'] },
        { key: 'aq', label: 'AQ/Composure Index', value: 65, interpretation: 'Slightly elevated stress metrics and hesitation during layout critique questions.', contributingInputs: ['Vocal Stress', 'Response Latency', 'Speech Rate Stability'] },
        { key: 'cq', label: 'Curiosity Quotient', value: 78, interpretation: 'Expressed interest in design workflows and team operations.', contributingInputs: ['Questions Asked', 'Elaboration Depth'] },
        { key: 'conf', label: 'Confidence Index', value: 60, interpretation: 'Uses more passive language (e.g. "we decided", "they asked me to").', contributingInputs: ['Assertive Language', 'Energy Mean', 'Vocal Clues'] },
        { key: 'iq_proxy', label: 'IQ Proxy (Reasoning Structure)', value: 65, interpretation: 'Competent problem solver, but design trade-offs were explained intuitively rather than structured.', contributingInputs: ['Problem Solving Structure', 'Logical Coherence'] }
      ],
      lastUpdated: '11:20:00'
    },
    personalitySignals: {
      signals: [
        { key: 'composure', label: 'Composure & Stability', value: 62, band: 'Moderate Composure', color: 'amber', description: 'Moderate filler word count and pitch fluctuations when describing user research challenges.', contributingInputs: ['vocalStress', 'segmentedFillerRate', 'isProbing'] },
        { key: 'clarity', label: 'Clarity & Structuring', value: 68, band: 'Moderately Structured', color: 'neutral', description: 'Coherent storytelling with minor detours; slightly lower reliance on strict STAR guidelines.', contributingInputs: ['logicalCoherence', 'hedgingAssertiveRatio', 'starCompleteness'] },
        { key: 'engagement', label: 'Engagement & Adaptability', value: 75, band: 'Warm Engagement', color: 'green', description: 'Warm vocal tone with good vocal modulation, though eye tracking was not consented.', contributingInputs: ['enthusiasmScore', 'eyeContactPercentage', 'rmsEnergyStd'] }
      ],
      interpretation: 'Marcus has a highly empathetic and collaborative style, focusing on user needs and design systems. His verbal structuring is slightly loose but highly engaging.',
      lastUpdated: '11:20:00',
      answerCount: 4
    },
    alerts: [
      { id: 'a3', timestamp: '12:30', type: 'low_relevance', message: 'Low JD relevance detected — may warrant follow-up questions', acknowledged: false }
    ],
    transcript: [
      { id: 'tm1', speaker: 'interviewer', timestamp: '00:10', text: 'Hi Marcus, nice to meet you. Let\'s review your design process when taking on a new product feature.' },
      { id: 'tm2', speaker: 'candidate', timestamp: '00:35', text: 'Nice to meet you too. I usually start with user research. I want to look at our data dashboards, run user interviews, and compile personas. Once we understand the core pain points, I start sketching wireframes in Figma and building interactive prototypes. We test these with 5-10 users to iterate on the design before doing developer handoff.' },
      { id: 'tm3', speaker: 'interviewer', timestamp: '02:00', text: 'How do you handle disagreements with engineering about what can actually be built?' },
      { id: 'tm4', speaker: 'candidate', timestamp: '02:22', text: 'Well, you know, it happens a lot. I think developer collaboration is super key. I like to bring engineers in very early, like in the wireframing stage, so they can tell me if a layout is too expensive to build. If they disagree, I usually ask them to explain the technical limit and then try to find a simpler UX that achieves the same user goal without causing double the dev time.' }
    ],
    interviewerName: 'Sarah Jenkins',
    sessionDuration: 2400,
    jdVersion: 'v1.0',
    completeness: 100,
    aiSummary: 'Marcus Johnson is a solid Product Designer with high empathy and collaborative skills. He has strong UI design principles in Figma and User Research. He communicates intuitively rather than with strict analytical structuring, showing a warm and team-oriented personality.'
  },
  'sess-004': {
    sessionId: 'sess-004',
    candidateInfo: {
      name: 'David Kim',
      email: 'david.k@example.com',
      roleApplyingFor: 'Senior Frontend Engineer'
    },
    parsedJD: MODIFIED_FRONTEND_JD,
    consentSettings: {
      videoRecording: true,
      aiAnalysis: true,
      visualAnalysis: true,
      consentInteracted: true
    },
    overview: {
      overallFitScore: 91,
      alerts: [],
      sessionTimer: 3000,
      currentQuestion: null,
      questionProgress: { current: 12, total: 12 },
      lastUpdated: '16:05:00'
    },
    jdFit: {
      jdRelevanceCurrent: 92,
      jdRelevanceAverage: 89,
      skillMatchPercentage: 94,
      skillCoverage: [
        { skill: 'React', status: 'covered' },
        { skill: 'TypeScript', status: 'covered' },
        { skill: 'System Design', status: 'covered' },
        { skill: 'Performance Optimization', status: 'covered' },
        { skill: 'Testing', status: 'covered' },
        { skill: 'CI/CD', status: 'covered' },
        { skill: 'Accessibility', status: 'covered' },
        { skill: 'GraphQL', status: 'covered' },
        { skill: 'Node.js', status: 'covered' },
        { skill: 'Web3', status: 'covered' }
      ],
      responsibilityCoverage: { addressed: 7, total: 7 },
      experienceAlignment: 'matched',
      cultureValuesCoverage: [
        { phrase: 'ownership mindset', status: 'covered', similarity: 0.92, substantiatingSegmentId: 'seg-0021' },
        { phrase: 'collaborative culture', status: 'covered', similarity: 0.88, substantiatingSegmentId: 'seg-0022' },
        { phrase: 'fast-paced environment', status: 'covered', similarity: 0.84, substantiatingSegmentId: 'seg-0023' },
        { phrase: 'data-driven decision making', status: 'covered', similarity: 0.90, substantiatingSegmentId: 'seg-0024' }
      ],
      domainKnowledgeDepthCurrent: 92,
      domainKnowledgeDepthAverage: 90,
      scoringMode: 'embedding',
      lastUpdated: '16:05:00'
    },
    linguistic: {
      starScores: [
        { questionIndex: 1, score: 95 },
        { questionIndex: 2, score: 90 },
        { questionIndex: 3, score: 92 },
        { questionIndex: 4, score: 90 }
      ],
      lexicalDiversity: 0.78,
      lexicalDiversityLabel: 'Expert vocabulary range',
      logicalCoherence: 92,
      specificityIndex: 90,
      hedgingAssertiveRatio: { hedging: 10, assertive: 90 },
      sentimentTrend: [
        { question: 1, score: 80 },
        { question: 2, score: 85 },
        { question: 3, score: 88 },
        { question: 4, score: 90 }
      ],
      onTopicRatio: 0.96,
      grammarScore: 94,
      jargonScore: 92,
      storytellingScore: 88,
      domainDepthScore: 90,
      ownershipScore: 90,
      followThroughScore: 92,
      starResultQuantified: true,
      problemSolvingStructure: 92,
      elaborationDepthScore: 88,
      collaborativeFramingScore: 88,
      isProbing: false,
      durationMs: 38000,
      wordCount: 170,
      isNarrative: true,
      starCompleteness: { situation: true, task: true, action: true, result: true },
      starPercentage: 100,
      hasResponse: true,
      lastUpdated: '16:05:00'
    },
    vocal: {
      speechRateWPM: 130,
      speechRateHistory: [
        { time: '1:00', wpm: 120 },
        { time: '2:00', wpm: 128 },
        { time: '3:00', wpm: 132 },
        { time: '4:00', wpm: 130 },
        { time: '5:00', wpm: 135 }
      ],
      fillerWordCount: 5,
      fillerWordRate: 1.1,
      rmsEnergyMean: 0.052,
      rmsEnergyStd: 0.015,
      pauseFrequency: 4,
      pauseDuration: 1.0,
      vocalStress: 'low',
      responseLatency: 1.5,
      articulationClarity: 90,
      enthusiasmScore: 82,
      lastUpdated: '16:05:00'
    },
    visual: {
      eyeContactPercentage: 88,
      blinkRate: 14,
      blinkRateContext: 'Steady attention',
      smileFrequency: 18,
      engagementScore: 88,
      consented: true,
      lastUpdated: '16:05:00'
    },
    composite: {
      indices: [
        { key: 'comm', label: 'Communication Quotient (CQ)', value: 92, interpretation: 'Extremely clear, authoritative, and direct. Ideal vocal rhythm.', contributingInputs: ['Lexical Diversity', 'Logical Coherence', 'Specificity'] },
        { key: 'eq', label: 'EQ Index', value: 85, interpretation: 'Very high emotional control. Speaks with confidence and listens attentively.', contributingInputs: ['Assertive Ratio', 'Smile Frequency', 'Modulation'] },
        { key: 'aq', label: 'AQ/Composure Index', value: 88, interpretation: 'Superb stress resistance. Latency and speech rate remain flat under questioning.', contributingInputs: ['Vocal Stress', 'Response Latency', 'Speech Rate Stability'] },
        { key: 'cq', label: 'Curiosity Quotient', value: 86, interpretation: 'Actively inquired about frontend performance strategies and backend plans.', contributingInputs: ['Questions Asked', 'Elaboration Depth'] },
        { key: 'conf', label: 'Confidence Index', value: 90, interpretation: 'Speaks with high assertiveness and vocal energy.', contributingInputs: ['Assertive Language', 'Energy Mean', 'Vocal Clues'] },
        { key: 'iq_proxy', label: 'IQ Proxy (Reasoning Structure)', value: 91, interpretation: 'Excellent abstract analysis and structured systems design capability.', contributingInputs: ['Problem Solving Structure', 'Logical Coherence'] }
      ],
      lastUpdated: '16:05:00'
    },
    personalitySignals: {
      signals: [
        { key: 'composure', label: 'Composure & Stability', value: 90, band: 'Very High Composure', color: 'green', description: 'Minimal filler words and stable, calm tone under intensive architectural stress-testing.', contributingInputs: ['vocalStress', 'segmentedFillerRate', 'isProbing'] },
        { key: 'clarity', label: 'Clarity & Structuring', value: 92, band: 'Extremely Structured', color: 'green', description: 'Consistently structures answers with quantitative metrics and explicit STAR contexts.', contributingInputs: ['logicalCoherence', 'hedgingAssertiveRatio', 'starCompleteness'] },
        { key: 'engagement', label: 'Engagement & Adaptability', value: 85, band: 'High Engagement', color: 'green', description: 'Excellent eye contact, steady camera framing, and active visual/vocal listening signs.', contributingInputs: ['enthusiasmScore', 'eyeContactPercentage', 'rmsEnergyStd'] }
      ],
      interpretation: 'David demonstrates an exceptionally high fit. He is technically deep across both full stack and core frontend, speaks with confidence and structure, and stays extremely calm under stress.',
      lastUpdated: '16:05:00',
      answerCount: 8
    },
    alerts: [],
    transcript: [
      { id: 'td1', speaker: 'interviewer', timestamp: '00:05', text: 'Hi David, glad to have you. Let\'s talk about your full stack experience, specifically Node.js and system scaling.' },
      { id: 'td2', speaker: 'candidate', timestamp: '00:30', text: 'Thanks. Over the past four years, I\'ve managed services handling about 50,000 requests per minute. We migrated our API layer from a monolithic Express setup to a distributed NestJS setup on ECS. By implementing Redis caching for product catalogs and database query optimization, we cut our P99 response latency from 450ms down to 80ms.' },
      { id: 'td3', speaker: 'interviewer', timestamp: '02:10', text: 'That is quite a performance boost. How did you handle testing in this microservice environment?' },
      { id: 'td4', speaker: 'candidate', timestamp: '02:35', text: 'We took a contract-testing approach using Pact to ensure that API changes in one service didn\'t break consumers. In addition to that, we set up integration testing pipelines in Docker Compose, spinning up mock databases and caching layers. This allowed us to run complete integration suites locally and in CI/CD without polluting test databases.' }
    ],
    interviewerName: 'Alex Rivera',
    sessionDuration: 3000,
    jdVersion: 'v1.1',
    completeness: 100,
    aiSummary: 'David Kim is a stellar candidate with an exceptionally high fit score (91). He has mastery over both frontend performance and Node.js microservice architectures. He speaks with clarity, structures his answers quantitatively, and demonstrates remarkable composure.'
  },
  'sess-005': {
    sessionId: 'sess-005',
    candidateInfo: {
      name: 'Elena Rodriguez',
      email: 'elena.r@example.com',
      roleApplyingFor: 'Senior Frontend Engineer'
    },
    parsedJD: MOCK_PARSED_JD,
    consentSettings: {
      videoRecording: true,
      aiAnalysis: true,
      visualAnalysis: true,
      consentInteracted: true
    },
    overview: {
      overallFitScore: 74,
      alerts: [
        { id: 'a5', timestamp: '10:05', type: 'vocal_stress', message: 'Vocal stress threshold exceeded during testing discussion', acknowledged: false }
      ],
      sessionTimer: 1080,
      currentQuestion: 'How do you approach testing in large apps?',
      questionProgress: { current: 4, total: 10 },
      lastUpdated: '10:45:00'
    },
    jdFit: {
      jdRelevanceCurrent: null,
      jdRelevanceAverage: 72,
      skillMatchPercentage: 75,
      skillCoverage: [
        { skill: 'React', status: 'covered' },
        { skill: 'TypeScript', status: 'covered' },
        { skill: 'System Design', status: 'partial' },
        { skill: 'Performance Optimization', status: 'uncovered' },
        { skill: 'Testing', status: 'partial' },
        { skill: 'CI/CD', status: 'uncovered' },
        { skill: 'Accessibility', status: 'uncovered' },
        { skill: 'GraphQL', status: 'uncovered' }
      ],
      responsibilityCoverage: { addressed: 3, total: 7 },
      experienceAlignment: 'matched',
      cultureValuesCoverage: [
        { phrase: 'ownership mindset', status: 'covered', similarity: 0.78, substantiatingSegmentId: 'seg-0030' },
        { phrase: 'collaborative culture', status: 'covered', similarity: 0.81, substantiatingSegmentId: 'seg-0031' },
        { phrase: 'fast-paced environment', status: 'uncovered', similarity: 0.28, substantiatingSegmentId: null },
        { phrase: 'data-driven decision making', status: 'uncovered', similarity: 0.31, substantiatingSegmentId: null }
      ],
      domainKnowledgeDepthCurrent: null,
      domainKnowledgeDepthAverage: 70,
      scoringMode: 'embedding',
      lastUpdated: '10:45:00'
    },
    linguistic: {
      starScores: [
        { questionIndex: 1, score: 80 },
        { questionIndex: 2, score: 75 },
        { questionIndex: 3, score: 65 }
      ],
      lexicalDiversity: 0.60,
      lexicalDiversityLabel: 'Moderate vocabulary range',
      logicalCoherence: 78,
      specificityIndex: 72,
      hedgingAssertiveRatio: { hedging: 30, assertive: 70 },
      sentimentTrend: [
        { question: 1, score: 70 },
        { question: 2, score: 72 },
        { question: 3, score: 68 }
      ],
      onTopicRatio: 0.85,
      grammarScore: 80,
      jargonScore: 74,
      storytellingScore: 70,
      domainDepthScore: 70,
      ownershipScore: 78,
      followThroughScore: 72,
      starResultQuantified: false,
      problemSolvingStructure: 72,
      elaborationDepthScore: 75,
      collaborativeFramingScore: 82,
      isProbing: false,
      durationMs: null,
      wordCount: null,
      isNarrative: true,
      starCompleteness: { situation: true, task: true, action: true, result: false },
      starPercentage: 75,
      hasResponse: true,
      lastUpdated: '10:45:00'
    },
    vocal: {
      speechRateWPM: null,
      speechRateHistory: [],
      fillerWordCount: null,
      fillerWordRate: null,
      rmsEnergyMean: null,
      rmsEnergyStd: null,
      pauseFrequency: null,
      pauseDuration: null,
      vocalStress: null,
      responseLatency: null,
      articulationClarity: null,
      enthusiasmScore: null,
      lastUpdated: null
    },
    visual: {
      eyeContactPercentage: null,
      blinkRate: null,
      blinkRateContext: null,
      smileFrequency: null,
      engagementScore: null,
      consented: true,
      lastUpdated: null
    },
    composite: {
      indices: [
        { key: 'comm', label: 'Communication Quotient (CQ)', value: null, interpretation: 'Insufficient segments for final IQ/CQ computation.' },
        { key: 'eq', label: 'EQ Index', value: 76, interpretation: 'Shows steady cooperation signals and active engagement.' },
        { key: 'aq', label: 'AQ/Composure Index', value: 70, interpretation: 'Moderate stress fluctuation detected when describing testing systems.' },
        { key: 'cq', label: 'Curiosity Quotient', value: 72, interpretation: 'Engaging, with moderate elaboration depth.' },
        { key: 'conf', label: 'Confidence Index', value: 72, interpretation: 'Speaks with confidence, moderate assertive structure.' },
        { key: 'iq_proxy', label: 'IQ Proxy (Reasoning Structure)', value: null, interpretation: 'Calculation disabled due to incomplete session.' }
      ],
      lastUpdated: '10:45:00'
    },
    personalitySignals: {
      signals: [],
      interpretation: null,
      lastUpdated: null,
      answerCount: 1
    },
    alerts: [
      { id: 'a5', timestamp: '10:05', type: 'vocal_stress', message: 'Vocal stress threshold exceeded during testing discussion', acknowledged: false }
    ],
    transcript: [
      { id: 'te1', speaker: 'interviewer', timestamp: '00:05', text: 'Hi Elena, welcome. Let\'s talk about your TypeScript experience and how you integrate it into frontend workflows.' },
      { id: 'te2', speaker: 'candidate', timestamp: '00:40', text: 'Hi! I\'ve used TypeScript for about four years. In my last team, we had a large codebase that was only 20% typed. I led the migration team. We set up strict types step-by-step, starting with strictNullChecks turned off and slowly enabling rules. This saved us from a lot of runtime errors and helped onboard new team members faster.' },
      { id: 'te3', speaker: 'interviewer', timestamp: '02:30', text: 'That makes a lot of sense. How do you handle testing in React applications?' },
      { id: 'te4', speaker: 'candidate', timestamp: '02:55', text: 'We mostly focus on integration testing. I use React Testing Library to test component interactions rather than testing internal state. For critical flows like authentication and payments, we also have end-to-end testing with Cypress... [CONNECTION INTERRUPTED]' }
    ],
    interviewerName: 'Sarah Jenkins',
    sessionDuration: 1080,
    jdVersion: 'v1.0',
    completeness: 45,
    completenessNote: 'Session ended early due to sudden candidate-side network loss at minute 18. Gaps in vocal/visual metrics are technical packet loss artifacts.',
    aiSummary: 'Elena Rodriguez is a Senior Frontend candidate with a solid background. Her interview was terminated early due to network failure, so the metrics are based on only 18 minutes of discussion. Early metrics indicate solid technical competency and communication.'
  }
};

const NOTES_KEY_PREFIX = 'hiring_manager_notes_';
const SHARED_KEY_PREFIX = 'hiring_manager_shared_';
const USER_ROLE_KEY = 'user_role';

export function getSessionData(sessionId: string): CompletedSessionDataExtended | null {
  return COMPLETED_SESSIONS_DB[sessionId] || null;
}

export function saveReviewerNotes(sessionId: string, notes: string): void {
  localStorage.setItem(`${NOTES_KEY_PREFIX}${sessionId}`, notes);
}

export function getReviewerNotes(sessionId: string): string {
  return localStorage.getItem(`${NOTES_KEY_PREFIX}${sessionId}`) || '';
}

export function isSessionShared(sessionId: string): boolean {
  const stored = localStorage.getItem(`${SHARED_KEY_PREFIX}${sessionId}`);
  if (stored !== null) {
    return stored === 'true';
  }
  return sessionId === 'sess-001' || sessionId === 'sess-002' || sessionId === 'sess-004';
}

export function setSessionShared(sessionId: string, shared: boolean): void {
  localStorage.setItem(`${SHARED_KEY_PREFIX}${sessionId}`, String(shared));
}

export function getUserRole(): 'interviewer' | 'hiring_manager' {
  return (localStorage.getItem(USER_ROLE_KEY) as 'interviewer' | 'hiring_manager') || 'interviewer';
}

export function setUserRole(role: 'interviewer' | 'hiring_manager'): void {
  localStorage.setItem(USER_ROLE_KEY, role);
}

