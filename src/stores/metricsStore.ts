import { create } from 'zustand';
import type { MetricsState, TranscriptEntry, AlertEntry, ConnectionStatus, JDFitMetrics, VocalMetrics, VisualMetrics, OverviewMetrics, CompositeIndices, PersonalitySignals } from '../types';
import { createMockMetrics } from '../utils/mockData';

interface MetricsStore extends MetricsState {
  setDashboardCollapsed: (collapsed: boolean) => void;
  setTranscript: (transcript: TranscriptEntry[]) => void;
  addTranscriptEntry: (entry: TranscriptEntry) => void;
  setAlerts: (alerts: AlertEntry[]) => void;
  addAlert: (alert: AlertEntry) => void;
  acknowledgeAlert: (alertId: string) => void;
  setConnectionStatus: (status: ConnectionStatus) => void;
  setLoadingSection: (section: string | null) => void;
  setOverview: (overview: Partial<OverviewMetrics>) => void;
  setJDFit: (jdFit: Partial<JDFitMetrics>) => void;
  setVocal: (vocal: Partial<VocalMetrics>) => void;
  setVisual: (visual: Partial<VisualMetrics>) => void;
  setComposite: (composite: Partial<CompositeIndices>) => void;
  setPersonalitySignals: (signals: Partial<PersonalitySignals>) => void;
  loadMockData: () => void;
  loadMockDataWithLoadingSection: (section: string) => void;
  reset: () => void;
}

const initialState: MetricsState = {
  overview: {
    overallFitScore: null,
    alerts: [],
    sessionTimer: 0,
    currentQuestion: null,
    questionProgress: { current: 0, total: 0 },
    lastUpdated: null,
  },
  jdFit: {
    jdRelevanceCurrent: null,
    jdRelevanceAverage: null,
    skillMatchPercentage: null,
    skillCoverage: [],
    responsibilityCoverage: { addressed: 0, total: 0 },
    experienceAlignment: null,
    cultureValuesCoverage: [],
    domainKnowledgeDepthCurrent: null,
    domainKnowledgeDepthAverage: null,
    scoringMode: 'embedding',
    lastUpdated: null,
  },
  linguistic: {
    starScores: [],
    lexicalDiversity: null,
    lexicalDiversityLabel: null,
    logicalCoherence: null,
    specificityIndex: null,
    hedgingAssertiveRatio: null,
    sentimentTrend: [],
    onTopicRatio: null,
    grammarScore: null,
    jargonScore: null,
    storytellingScore: null,
    domainDepthScore: null,
    ownershipScore: null,
    followThroughScore: null,
    starResultQuantified: null,
    problemSolvingStructure: null,
    elaborationDepthScore: null,
    collaborativeFramingScore: null,
    isProbing: null,
    durationMs: null,
    wordCount: null,
    candidateSegments: [],
    isNarrative: false,
    starCompleteness: null,
    starPercentage: null,
    hasResponse: false,
    lastUpdated: null,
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
    lastUpdated: null,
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
    indices: [],
    lastUpdated: null,
  },
  personalitySignals: {
    signals: [],
    interpretation: null,
    lastUpdated: null,
    answerCount: 0,
  },
  alerts: [],
  transcript: [],
  connectionStatus: 'connected',
  dataLoaded: false,
  dashboardCollapsed: false,
  loadingSection: null,
};

export const useMetricsStore = create<MetricsStore>((set) => ({
  ...initialState,
  setDashboardCollapsed: (collapsed) => set({ dashboardCollapsed: collapsed }),
  setTranscript: (transcript) => set({ transcript }),
  addTranscriptEntry: (entry) =>
    set((s) => ({ transcript: [...s.transcript, entry] })),
  setAlerts: (alerts) => set({ alerts }),
  addAlert: (alert) =>
    set((s) => ({ alerts: [...s.alerts, alert] })),
  acknowledgeAlert: (alertId) =>
    set((s) => ({
      alerts: s.alerts.map((a) => (a.id === alertId ? { ...a, acknowledged: true } : a)),
    })),
  setConnectionStatus: (status) => set({ connectionStatus: status }),
  setLoadingSection: (section) => set({ loadingSection: section }),
  setOverview: (overviewUpdate) =>
    set((s) => ({ overview: { ...s.overview, ...overviewUpdate } })),
  setJDFit: (jdFitUpdate) =>
    set((s) => ({ jdFit: { ...s.jdFit, ...jdFitUpdate } })),
  setVocal: (vocalUpdate) =>
    set((s) => ({ vocal: { ...s.vocal, ...vocalUpdate } })),
  setVisual: (visualUpdate) =>
    set((s) => ({ visual: { ...s.visual, ...visualUpdate } })),
  setComposite: (compositeUpdate) =>
    set((s) => ({ composite: { ...s.composite, ...compositeUpdate } })),
  setPersonalitySignals: (signalsUpdate) =>
    set((s) => ({ personalitySignals: { ...s.personalitySignals, ...signalsUpdate } })),
  loadMockData: () => {
    const mock = createMockMetrics();
    set({ ...mock, dataLoaded: true });
  },
  loadMockDataWithLoadingSection: (section) => {
    set({ loadingSection: section });
    const mock = createMockMetrics();
    setTimeout(() => {
      set({ ...mock, dataLoaded: true, loadingSection: null });
    }, 3000);
  },
  reset: () => set(initialState),
}));
