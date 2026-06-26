import { create } from 'zustand';
import type { ParsedJD, CandidateInfo, ConsentSettings, DevicePermissions, PermissionStatus } from '../types';

interface SessionStore {
  sessionId: string | null;
  parsedJD: ParsedJD | null;
  candidateInfo: CandidateInfo;
  consentSettings: ConsentSettings;
  devicePermissions: DevicePermissions;
  jdParsing: boolean;
  jdParsed: boolean;
  interviewActive: boolean;
  unsavedJDChanges: boolean;
  skillProbingMode: boolean;

  setSessionId: (id: string) => void;
  setParsedJD: (jd: ParsedJD) => void;
  setJDParsing: (parsing: boolean) => void;
  setJDParsed: (parsed: boolean) => void;
  setCandidateInfo: (info: Partial<CandidateInfo>) => void;
  setConsentSettings: (settings: Partial<ConsentSettings>) => void;
  setDevicePermission: (device: 'camera' | 'microphone', status: PermissionStatus) => void;
  setInterviewActive: (active: boolean) => void;
  setUnsavedJDChanges: (unsaved: boolean) => void;
  setSkillProbingMode: (mode: boolean) => void;
  reset: () => void;
}

const initialState = {
  sessionId: null,
  parsedJD: null,
  candidateInfo: { name: '', email: '', roleApplyingFor: '' },
  consentSettings: { videoRecording: false, aiAnalysis: false, visualAnalysis: false, consentInteracted: false },
  devicePermissions: { camera: 'checking' as PermissionStatus, microphone: 'checking' as PermissionStatus },
  jdParsing: false,
  jdParsed: false,
  interviewActive: false,
  unsavedJDChanges: false,
  skillProbingMode: false,
};

export const useSessionStore = create<SessionStore>((set) => ({
  ...initialState,
  setSessionId: (id) => set({ sessionId: id }),
  setParsedJD: (jd) => set({ parsedJD: jd }),
  setJDParsing: (parsing) => set({ jdParsing: parsing }),
  setJDParsed: (parsed) => set({ jdParsed: parsed }),
  setCandidateInfo: (info) =>
    set((s) => ({ candidateInfo: { ...s.candidateInfo, ...info } })),
  setConsentSettings: (settings) =>
    set((s) => ({ consentSettings: { ...s.consentSettings, ...settings } })),
  setDevicePermission: (device, status) =>
    set((s) => ({ devicePermissions: { ...s.devicePermissions, [device]: status } })),
  setInterviewActive: (active) => set({ interviewActive: active }),
  setUnsavedJDChanges: (unsaved) => set({ unsavedJDChanges: unsaved }),
  setSkillProbingMode: (mode) => set({ skillProbingMode: mode }),
  reset: () => set(initialState),
}));
