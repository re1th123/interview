export interface ParsedJD {
  jobTitle: string;
  department: string;
  seniorityLevel: string;
  requiredSkills: string[];
  niceToHaveSkills: string[];
  requiredExperienceYears: number | string | null; // Can be number or range like "3-5" or "5+"
  keyResponsibilities: string[];
  cultureValues: string[];
  competencyCategories: Record<string, string[]>;
  parseWarnings?: string[];
  needsManualEntry?: boolean;
}

export interface CandidateInfo {
  name: string;
  email: string;
  roleApplyingFor: string;
}

export interface ConsentSettings {
  videoRecording: boolean;
  aiAnalysis: boolean;
  visualAnalysis: boolean;
  consentInteracted: boolean;
}

export type PermissionStatus = 'checking' | 'granted' | 'denied' | 'no_device';

export interface DevicePermissions {
  camera: PermissionStatus;
  microphone: PermissionStatus;
}

export interface SessionState {
  sessionId: string | null;
  parsedJD: ParsedJD | null;
  candidateInfo: CandidateInfo;
  consentSettings: ConsentSettings;
  devicePermissions: DevicePermissions;
  jdParsing: boolean;
  jdParsed: boolean;
  interviewActive: boolean;
  unsavedJDChanges: boolean;
}

export interface PastSession {
  id: string;
  candidateName: string;
  role: string;
  date: string;
  status: 'completed' | 'in_progress' | 'cancelled';
  overallFitScore: number | null;
}

export interface TranscriptEntry {
  id: string;
  speaker: 'interviewer' | 'candidate';
  text: string;
  timestamp: string;
  isProbing?: boolean;
  durationMs?: number;
}

export interface AlertEntry {
  id: string;
  timestamp: string;
  type: 'silence' | 'contradiction' | 'low_relevance' | 'vocal_stress' | 'engagement_drop';
  message: string;
  acknowledged: boolean;
}

export interface SkillCoverage {
  skill: string;
  status: 'covered' | 'partial' | 'uncovered';
}

export interface StarCompletion {
  situation: boolean;
  task: boolean;
  action: boolean;
  result: boolean;
}

export type ConnectionStatus = 'connected' | 'reconnecting' | 'poor';

export interface OverviewMetrics {
  overallFitScore: number | null;
  alerts: AlertEntry[];
  sessionTimer: number;
  currentQuestion: string | null;
  questionProgress: { current: number; total: number };
  lastUpdated: string | null;
}

export type ScoringMode = 'embedding' | 'chat_fallback' | 'unavailable';

export interface JDFitMetrics {
  jdRelevanceCurrent: number | null;
  jdRelevanceAverage: number | null;
  skillMatchPercentage: number | null;
  skillCoverage: SkillCoverage[];
  responsibilityCoverage: { addressed: number; total: number };
  experienceAlignment: 'under' | 'matched' | 'over' | null;
  cultureValuesCoverage?: { phrase: string; status: 'covered' | 'partial' | 'uncovered'; similarity: number; substantiatingSegmentId: string | null }[];
  domainKnowledgeDepthCurrent?: number | null;
  domainKnowledgeDepthAverage?: number | null;
  scoringMode: ScoringMode;
  lastUpdated: string | null;
}

export interface StarScore {
  questionIndex: number;
  score: number;
}

export interface LinguisticMetrics {
  starScores: StarScore[];
  lexicalDiversity: number | null;
  lexicalDiversityLabel: string | null;
  logicalCoherence: number | null;
  specificityIndex: number | null;
  hedgingAssertiveRatio: { hedging: number; assertive: number } | null;
  sentimentTrend: { question: number; score: number }[];
  onTopicRatio: number | null;
  grammarScore: number | null;
  jargonScore: number | null;
  storytellingScore: number | null;
  domainDepthScore: number | null;
  ownershipScore: number | null;
  followThroughScore: number | null;
  starResultQuantified: boolean | null;
  /**
   * Groq-scored reasoning structure (1-100 scale).
   * NOTE: "IQ Proxy" is a heuristic label for observable reasoning patterns
   * in a specific interview context, NOT a claim about general intelligence
   * or a validated psychometric measure.
   */
  problemSolvingStructure: number | null;
  elaborationDepthScore: number | null;
  collaborativeFramingScore: number | null;
  isProbing: boolean | null;
  durationMs: number | null;
  wordCount: number | null;
  isNarrative: boolean;
  starCompleteness: StarCompletion | null;
  starPercentage: number | null;
  hasResponse: boolean;
  lastUpdated: string | null;
  candidateSegments?: Array<{
    segmentId: string;
    fillerWordCount: number;
    wordCount: number;
    durationMs: number | null;
    isProbing: boolean | null;
  }>;
}

export interface VocalMetrics {
  speechRateWPM: number | null;
  speechRateHistory: { time: string; wpm: number }[];
  fillerWordCount: number | null;
  fillerWordRate: number | null;
  rmsEnergyMean: number | null;
  rmsEnergyStd: number | null;
  pauseFrequency: number | null;
  pauseDuration: number | null;
  vocalStress: 'low' | 'medium' | 'high' | null;
  responseLatency: number | null;
  articulationClarity: number | null;
  enthusiasmScore: number | null;
  lastUpdated: string | null;
}

export interface VisualMetrics {
  eyeContactPercentage: number | null;
  blinkRate: number | null;
  blinkRateContext: string | null;
  smileFrequency: number | null;
  engagementScore: number | null;
  consented: boolean;
  lastUpdated: string | null;
}

export interface CompositeIndex {
  key: string;
  label: string;
  value: number | null;
  interpretation: string | null;
  contributingInputs?: string[];
}

export interface CompositeIndices {
  indices: CompositeIndex[];
  lastUpdated: string | null;
}

export interface MetricsState {
  overview: OverviewMetrics;
  jdFit: JDFitMetrics;
  linguistic: LinguisticMetrics;
  vocal: VocalMetrics;
  visual: VisualMetrics;
  composite: CompositeIndices;
  personalitySignals: PersonalitySignals;
  alerts: AlertEntry[];
  transcript: TranscriptEntry[];
  connectionStatus: ConnectionStatus;
  dataLoaded: boolean;
  dashboardCollapsed: boolean;
  loadingSection: string | null;
}

export interface PersonalitySignal {
  key: string;
  label: string;
  value: number | null;
  band: string;
  color: 'neutral' | 'amber' | 'green';
  description: string;
  contributingInputs: string[];
}

export interface PersonalitySignals {
  signals: PersonalitySignal[];
  interpretation: string | null;
  lastUpdated: string | null;
  answerCount: number;
}

export interface PracticeQuestion {
  id: string;
  text: string;
  type: 'behavioral' | 'technical' | 'situational' | 'culture';
  mappedSkillOrResponsibility: string;
  difficulty: 'warm-up' | 'moderate' | 'challenging';
}

export interface PracticeAnswerData {
  questionId: string;
  transcript: string;
  starCompleteness: StarCompletion;
  jdRelevance: number;
  coherence: number;
  specificity: number;
}

export interface PracticeSession {
  id: string;
  role: string;
  date: string;
  overallFitScore: number | null;
  questionsCount: number;
  completedCount: number;
  skippedCount: number;
  questions: PracticeQuestion[];
  metrics: MetricsState | null;
  transcript: TranscriptEntry[];
  answers: Record<string, PracticeAnswerData>; // questionId -> answer details
  aiSummary: string;
}

// ─── Phase 16: Coding Round Types ─────────────────────────────────────────────

export type CodingLanguage = 'python' | 'javascript' | 'java' | 'cpp';

export interface CodingProblem {
  id: string;
  title: string;
  description: string;
  exampleInput?: string;
  exampleOutput?: string;
  constraints?: string;
  difficulty: 'easy' | 'medium' | 'hard';
  tags: string[];
  starterCode?: Partial<Record<CodingLanguage, string>>;
}

export interface CodeExecutionResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  executionTimeMs: number;
  language: CodingLanguage;
}

export interface CodeAnalysis {
  correctness: number | null;
  timeComplexity: string | null;
  spaceComplexity: string | null;
  approach: string | null;
  codeQuality: number | null;
  suggestions: string[];
  overallScore: number | null;
  analysisText: string | null;
  isAnalyzing: boolean;
}

export interface CodingSubmission {
  id: string;
  timestamp: string;
  code: string;
  language: CodingLanguage;
  executionResult: CodeExecutionResult | null;
  analysis: CodeAnalysis | null;
}

export interface CodingRoundState {
  isActive: boolean;
  problem: CodingProblem | null;
  code: string;
  language: CodingLanguage;
  executionResult: CodeExecutionResult | null;
  isExecuting: boolean;
  executionError: string | null;
  analysis: CodeAnalysis;
  submissions: CodingSubmission[];
  sessionStartTime: number | null;
}

