import { create } from 'zustand';
import type { ParsedJD, ConsentSettings, PracticeQuestion, PracticeAnswerData, PracticeSession, MetricsState, TranscriptEntry } from '../types';

interface PracticeActiveState {
  parsedJD: ParsedJD | null;
  questions: PracticeQuestion[];
  currentQuestionIndex: number;
  answers: Record<string, PracticeAnswerData>;
  consentSettings: ConsentSettings;
  regenerationsCount: number;
  isLiveFeedbackEnabled: boolean;
  isRecording: boolean;
}

interface PracticeStore {
  activePractice: PracticeActiveState;
  practiceSessions: PracticeSession[];
  
  // Active session actions
  setParsedJD: (jd: ParsedJD | null) => void;
  setQuestions: (questions: PracticeQuestion[]) => void;
  setConsentSettings: (settings: Partial<ConsentSettings>) => void;
  setCurrentQuestionIndex: (index: number) => void;
  addAnswer: (questionId: string, answer: PracticeAnswerData) => void;
  incrementRegenerations: () => void;
  setLiveFeedbackEnabled: (enabled: boolean) => void;
  setRecording: (recording: boolean) => void;
  resetActivePractice: () => void;

  // History actions
  saveActiveSessionToHistory: (aiSummary: string, metrics: MetricsState, transcript: TranscriptEntry[]) => string;
  clearPracticeHistory: () => void;
}

const initialActiveState: PracticeActiveState = {
  parsedJD: null,
  questions: [],
  currentQuestionIndex: 0,
  answers: {},
  consentSettings: {
    videoRecording: false,
    aiAnalysis: true,
    visualAnalysis: false,
    consentInteracted: false,
  },
  regenerationsCount: 0,
  isLiveFeedbackEnabled: true,
  isRecording: false,
};

const STORAGE_HISTORY_KEY = 'candidate_practice_history';

const loadHistory = (): PracticeSession[] => {
  try {
    const data = localStorage.getItem(STORAGE_HISTORY_KEY);
    return data ? JSON.parse(data) : [];
  } catch (e) {
    console.error('Failed to load practice history:', e);
    return [];
  }
};

const saveHistory = (sessions: PracticeSession[]) => {
  try {
    localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(sessions));
  } catch (e) {
    console.error('Failed to save practice history:', e);
  }
};

export const usePracticeStore = create<PracticeStore>((set, get) => ({
  activePractice: { ...initialActiveState },
  practiceSessions: loadHistory(),

  setParsedJD: (jd) =>
    set((s) => ({ activePractice: { ...s.activePractice, parsedJD: jd } })),

  setQuestions: (questions) =>
    set((s) => ({ activePractice: { ...s.activePractice, questions } })),

  setConsentSettings: (settings) =>
    set((s) => ({
      activePractice: {
        ...s.activePractice,
        consentSettings: { ...s.activePractice.consentSettings, ...settings },
      },
    })),

  setCurrentQuestionIndex: (index) =>
    set((s) => ({ activePractice: { ...s.activePractice, currentQuestionIndex: index } })),

  addAnswer: (questionId, answer) =>
    set((s) => ({
      activePractice: {
        ...s.activePractice,
        answers: { ...s.activePractice.answers, [questionId]: answer },
      },
    })),

  incrementRegenerations: () =>
    set((s) => ({
      activePractice: {
        ...s.activePractice,
        regenerationsCount: s.activePractice.regenerationsCount + 1,
      },
    })),

  setLiveFeedbackEnabled: (enabled) =>
    set((s) => ({ activePractice: { ...s.activePractice, isLiveFeedbackEnabled: enabled } })),

  setRecording: (recording) =>
    set((s) => ({ activePractice: { ...s.activePractice, isRecording: recording } })),

  resetActivePractice: () =>
    set((s) => ({ activePractice: { ...initialActiveState } })),

  saveActiveSessionToHistory: (aiSummary, metrics, transcript) => {
    const { activePractice, practiceSessions } = get();
    const sessionId = `prac-${Date.now()}`;

    let totalScore = 0;
    let scoredAnswers = 0;

    Object.values(activePractice.answers).forEach((ans) => {
      const avgAnswerScore = Math.round((ans.jdRelevance + ans.coherence + ans.specificity) / 3);
      totalScore += avgAnswerScore;
      scoredAnswers++;
    });

    const overallFitScore = scoredAnswers > 0 ? Math.round(totalScore / scoredAnswers) : null;

    const newSession: PracticeSession = {
      id: sessionId,
      role: activePractice.parsedJD?.jobTitle || 'General Practice',
      date: new Date().toISOString().split('T')[0] ?? '',
      overallFitScore,
      questionsCount: activePractice.questions.length,
      completedCount: Object.keys(activePractice.answers).length,
      skippedCount: activePractice.questions.length - Object.keys(activePractice.answers).length,
      questions: activePractice.questions,
      metrics: {
        ...metrics,
        overview: {
          ...metrics.overview,
          overallFitScore,
          sessionTimer: metrics.overview.sessionTimer,
          currentQuestion: null,
          questionProgress: { current: activePractice.questions.length, total: activePractice.questions.length },
          lastUpdated: new Date().toLocaleTimeString(),
        },
        transcript,
      },
      transcript,
      answers: activePractice.answers,
      aiSummary,
    };

    const updatedSessions = [newSession, ...practiceSessions];
    set({ practiceSessions: updatedSessions });
    saveHistory(updatedSessions);
    return sessionId;
  },

  clearPracticeHistory: () => {
    set({ practiceSessions: [] });
    localStorage.removeItem(STORAGE_HISTORY_KEY);
  },
}));
