import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Mic, MicOff, Video, VideoOff, PhoneOff, PanelRightOpen,
  Search, X, Monitor, Wifi, WifiOff, AlertTriangle, BarChart3, MonitorPlay,
  ArrowDown, Target, Code2, User, ChevronRight,
} from 'lucide-react';
import ErrorBoundary from '../components/ErrorBoundary';
import AlertBanner from '../components/AlertBanner';
import Button from '../components/Button';
import Tier1Strip from '../components/dashboard/Tier1Strip';
import DashboardTabs from '../components/dashboard/DashboardTabs';
import type { DashboardTab } from '../components/dashboard/DashboardTabs';
import DomainSummaryStrip from '../components/dashboard/DomainSummaryStrip';
import DrillDownPanel from '../components/dashboard/DrillDownPanel';
import JDFitTab from '../components/dashboard/JDFitTab';
import LinguisticTab from '../components/dashboard/LinguisticTab';
import VocalTab from '../components/dashboard/VocalTab';
import VisualTab from '../components/dashboard/VisualTab';
import CompositeTab from '../components/dashboard/CompositeTab';
import AlertsTab from '../components/dashboard/AlertsTab';
import TranscriptTab from '../components/dashboard/TranscriptTab';
import CodingTab from '../components/dashboard/CodingTab';
import CodingRoundPanel from '../components/coding/CodingRoundPanel';
import ProblemSetterModal from '../components/coding/ProblemSetterModal';
import SkeletonLoader from '../components/SkeletonLoader';
import ErrorBanner from '../components/ErrorBanner';
import { useSessionStore } from '../stores/sessionStore';
import { useMetricsStore } from '../stores/metricsStore';
import { useCodingStore } from '../stores/codingStore';
import useVideoCall from '../hooks/useVideoCall';
import useTranscript from '../hooks/useTranscript';
import useLinguisticMetrics from '../hooks/useLinguisticMetrics';
import { useJDFitMetrics } from '../hooks/useJDFitMetrics';
import { useVocalMetrics } from '../hooks/useVocalMetrics';
import { useVisualMetrics } from '../hooks/useVisualMetrics';
import { useCompositeScoring } from '../hooks/useCompositeScoring';
import { useAlertDetection } from '../hooks/useAlertDetection';
import type { ConnectionStatus } from '../types';

// ─── Types ────────────────────────────────────────────────────────────────────

type PipCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

// ─── Connection Indicator ─────────────────────────────────────────────────────

function ConnectionIndicator({ status }: { status: ConnectionStatus }) {
  const config: Record<ConnectionStatus, { icon: typeof Wifi; color: string; text: string }> = {
    connected:    { icon: Wifi,          color: 'text-secondary-400', text: 'Connected' },
    reconnecting: { icon: AlertTriangle, color: 'text-warning',       text: 'Reconnecting' },
    poor:         { icon: WifiOff,       color: 'text-error',         text: 'Poor Connection' },
  };
  const c = config[status];
  const Icon = c.icon;
  return (
    <div className={`flex items-center gap-1.5 text-xs font-medium ${c.color}`} role="status" aria-label={c.text}>
      <Icon className="h-3.5 w-3.5" />
      <span>{c.text}</span>
    </div>
  );
}

// ─── Corner position classes for PiP ─────────────────────────────────────────

const PIP_CORNER_CLASSES: Record<PipCorner, string> = {
  'top-left':     'top-2 left-2',
  'top-right':    'top-2 right-2',
  'bottom-left':  'bottom-16 left-2',
  'bottom-right': 'bottom-16 right-2',
};

// ─── Interview Component ──────────────────────────────────────────────────────

export default function Interview() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const consentSettings = useSessionStore((s) => s.consentSettings);
  const candidateName = useSessionStore((s) => s.candidateInfo.name);
  const skillProbingMode = useSessionStore((s) => s.skillProbingMode);
  const setSkillProbingMode = useSessionStore((s) => s.setSkillProbingMode);
  const metrics = useMetricsStore();

  const videoCall = useVideoCall();
  const transcript = useTranscript();
  const liveLinguistics = useLinguisticMetrics();
  const jdFit = useJDFitMetrics();
  const vocalMetrics = useVocalMetrics();
  const visualMetrics = useVisualMetrics();
  const compositeScoring = useCompositeScoring();
  useAlertDetection();

  // ── Layout state ──────────────────────────────────────────────────────────
  const [dashboardCollapsed, setDashboardCollapsed] = useState(false);
  const [showEndModal, setShowEndModal] = useState(false);
  const [transcriptSearch, setTranscriptSearch] = useState('');
  const [skeletonVisible, setSkeletonVisible] = useState(true);
  const [mobileTab, setMobileTab] = useState<'video' | 'dashboard'>('video');
  const [joined, setJoined] = useState(false);
  const [permissionDismissed, setPermissionDismissed] = useState(false);
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>('composite');
  const [transcriptTabAutoScroll, setTranscriptTabAutoScroll] = useState(true);
  const [showProblemSetter, setShowProblemSetter] = useState(false);

  // ── Panel split resize state ──────────────────────────────────────────────
  const [splitPct, setSplitPct] = useState<number>(() => {
    const saved = localStorage.getItem('interview-split-pct');
    return saved ? parseFloat(saved) : 62;
  });
  const isDraggingRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // ── PiP corner state ──────────────────────────────────────────────────────
  const [pipCorner, setPipCorner] = useState<PipCorner>(() => {
    return (localStorage.getItem('interview-pip-corner') as PipCorner) ?? 'bottom-right';
  });
  const [pipDragging, setPipDragging] = useState(false);
  const pipDragStartRef = useRef<{ x: number; y: number } | null>(null);
  const videoAreaRef = useRef<HTMLDivElement>(null);

  // ── DrillDown panel state ─────────────────────────────────────────────────
  const [drillDown, setDrillDown] = useState<{
    title: string;
    subtitle?: string;
    content: React.ReactNode;
  } | null>(null);

  const handleDrillDown = (title: string, subtitle: string | undefined, content: React.ReactNode) => {
    setDrillDown({ title, subtitle, content });
  };

  const closeDrillDown = () => setDrillDown(null);

  // ── Coding round store ─────────────────────────────────────────────────────
  const codingIsActive = useCodingStore((s) => s.isActive);
  const codingEndRound = useCodingStore((s) => s.endCodingRound);

  const handleCodingStart = () => {
    setShowProblemSetter(false);
    setDashboardTab('coding');
  };

  const handleCodingEnd = () => {
    codingEndRound();
    setDashboardTab('composite');
  };

  // ── Refs ──────────────────────────────────────────────────────────────────
  const transcriptContainerRef = useRef<HTMLDivElement>(null);
  const transcriptTabRef = useRef<HTMLDivElement>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  const parsedJD = useSessionStore((s) => s.parsedJD);

  // ── Join video call on mount ───────────────────────────────────────────────
  useEffect(() => {
    if (!sessionId || joined) return;
    const name = candidateName || 'Candidate';

    const joinCall = async () => {
      await videoCall.join(sessionId, name, 'interviewer');
      if (videoCall.callObject) {
        const local = videoCall.callObject.participants().local;
        const audioTrack = local?.tracks?.audio?.persistentTrack;
        if (audioTrack) {
          const stream = new MediaStream([audioTrack]);
          transcript.startTranscription(sessionId, stream, 'interviewer');
          vocalMetrics.initializeAudio(stream);
        } else {
          transcript.startTranscription(sessionId, null, 'interviewer');
        }
      }
      liveLinguistics.startPolling(sessionId);
      if (parsedJD && parsedJD.requiredSkills.length > 0) {
        jdFit.storeJDRequirements();
      }
      metrics.loadMockData();
      setSkeletonVisible(false);
      setJoined(true);
    };

    joinCall();

    return () => {
      videoCall.leave();
      transcript.stopTranscription();
      liveLinguistics.stopPolling();
      vocalMetrics.stopProcessing();
      visualMetrics.stopProcessing();
    };
  }, [sessionId, parsedJD]);

  // ── Auto-scroll live transcript ────────────────────────────────────────────
  useEffect(() => {
    if (!transcript.autoScroll || !transcriptContainerRef.current) return;
    const el = transcriptContainerRef.current;
    el.scrollTop = el.scrollHeight;
  }, [transcript.entries, transcript.interimEntry, transcript.autoScroll]);

  // ── Sync connection status ─────────────────────────────────────────────────
  useEffect(() => {
    useMetricsStore.setState({ connectionStatus: videoCall.connectionStatus });
  }, [videoCall.connectionStatus]);

  // ── Auto-scroll transcript tab ─────────────────────────────────────────────
  useEffect(() => {
    if (dashboardTab !== 'transcript') return;
    if (!transcriptTabAutoScroll || !transcriptTabRef.current) return;
    const el = transcriptTabRef.current;
    el.scrollTop = el.scrollHeight;
  }, [dashboardTab, transcriptTabAutoScroll, transcript.entries, transcript.interimEntry]);

  // ── Attach video elements ──────────────────────────────────────────────────
  useEffect(() => {
    if (!videoCall.callObject) return;
    const co = videoCall.callObject;
    const attachAll = () => {
      const participants = co.participants();
      const local = (participants as any)?.local;
      const remote = Object.values(participants || {}).find((p: any) => !(p as any)?.local);
      if (localVideoRef.current && (local as any)?.tracks?.video?.persistentTrack) {
        localVideoRef.current.srcObject = new MediaStream([(local as any).tracks.video.persistentTrack]);
      }
      if (remoteVideoRef.current && remote) {
        const r = remote as any;
        const tracks: MediaStreamTrack[] = [];
        if (r?.tracks?.video?.persistentTrack && r.tracks.video.state === 'playable') {
          tracks.push(r.tracks.video.persistentTrack);
        }
        if (r?.tracks?.audio?.persistentTrack && r.tracks.audio.state === 'playable') {
          tracks.push(r.tracks.audio.persistentTrack);
        }
        if (tracks.length > 0) {
          remoteVideoRef.current.srcObject = new MediaStream(tracks);
        }
      }
    };
    const events = ['participant-joined', 'participant-updated', 'track-started', 'track-stopped', 'joined-meeting'];
    events.forEach((e) => co.on(e as never, attachAll));
    setTimeout(attachAll, 1000);
    return () => {
      events.forEach((e) => co.off(e as never, attachAll));
    };
  }, [videoCall.callObject]);

  // ── Start visual metrics ───────────────────────────────────────────────────
  useEffect(() => {
    if (!consentSettings.visualAnalysis || !remoteVideoRef.current || videoCall.remoteDisconnected) {
      return;
    }
    const video = remoteVideoRef.current;
    if (video.readyState >= 2) {
      visualMetrics.startProcessing(video);
    } else {
      const onCanPlay = () => {
        visualMetrics.startProcessing(video);
        video.removeEventListener('canplay', onCanPlay);
      };
      video.addEventListener('canplay', onCanPlay);
      return () => video.removeEventListener('canplay', onCanPlay);
    }
    return () => {
      visualMetrics.stopProcessing();
    };
  }, [consentSettings.visualAnalysis, videoCall.remoteDisconnected, visualMetrics]);

  // ── Keyboard shortcuts (q/w for skill probing mode) ───────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return;
      if (e.key === 'q' || e.key === 'Q') setSkillProbingMode(true);
      if (e.key === 'w' || e.key === 'W') setSkillProbingMode(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [setSkillProbingMode]);

  // ── Panel drag resize ──────────────────────────────────────────────────────
  const handleDragHandleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isDraggingRef.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMouseMove = (ev: MouseEvent) => {
      if (!isDraggingRef.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const rawPct = ((ev.clientX - rect.left) / rect.width) * 100;
      const clamped = Math.min(80, Math.max(40, rawPct));
      setSplitPct(clamped);
    };

    const onMouseUp = (ev: MouseEvent) => {
      isDraggingRef.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const rawPct = ((ev.clientX - rect.left) / rect.width) * 100;
        const clamped = Math.min(80, Math.max(40, rawPct));
        localStorage.setItem('interview-split-pct', String(clamped));
      }
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  }, []);

  // ── PiP drag-to-snap ──────────────────────────────────────────────────────
  const handlePipMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setPipDragging(true);
    pipDragStartRef.current = { x: e.clientX, y: e.clientY };

    const onMouseUp = (ev: MouseEvent) => {
      setPipDragging(false);
      if (!videoAreaRef.current) {
        window.removeEventListener('mouseup', onMouseUp);
        return;
      }
      const rect = videoAreaRef.current.getBoundingClientRect();
      const relX = ev.clientX - rect.left;
      const relY = ev.clientY - rect.top;
      const isLeft = relX < rect.width / 2;
      const isTop = relY < rect.height / 2;
      let corner: PipCorner;
      if (isTop && isLeft) corner = 'top-left';
      else if (isTop && !isLeft) corner = 'top-right';
      else if (!isTop && isLeft) corner = 'bottom-left';
      else corner = 'bottom-right';
      setPipCorner(corner);
      localStorage.setItem('interview-pip-corner', corner);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mouseup', onMouseUp);
  }, []);

  // ── Computed values ────────────────────────────────────────────────────────
  const filteredTranscript = useMemo(() => {
    const allEntries = transcript.entries;
    if (!transcriptSearch.trim()) return allEntries;
    const q = transcriptSearch.toLowerCase();
    return allEntries.filter(
      (t) => t.text.toLowerCase().includes(q) || t.speaker.toLowerCase().includes(q)
    );
  }, [transcript.entries, transcriptSearch]);

  const linguisticData = useMemo(() => {
    if (liveLinguistics.metrics.hasResponse) {
      return liveLinguistics.metrics;
    }
    return metrics.linguistic;
  }, [liveLinguistics.metrics, metrics.linguistic]);

  const activeAlertCount = metrics.alerts.filter((a) => !a.acknowledged).length;

  const lastUpdatedByDomain = {
    jd: metrics.jdFit.lastUpdated,
    linguistic: metrics.linguistic.lastUpdated,
    vocal: metrics.vocal.lastUpdated,
    visual: metrics.visual.lastUpdated,
    composite: metrics.composite.lastUpdated,
  } as const;

  const lastUpdatedTabMap: Partial<Record<DashboardTab, string | null>> = {
    jd: metrics.jdFit.lastUpdated,
    linguistic: metrics.linguistic.lastUpdated,
    vocal: metrics.vocal.lastUpdated,
    visual: metrics.visual.lastUpdated,
    composite: metrics.composite.lastUpdated,
  };

  // Timer color thresholds
  const sessionTimer = metrics.overview.sessionTimer;
  const timerColorClass =
    sessionTimer >= 3600 ? 'text-error' : sessionTimer >= 2700 ? 'text-warning' : 'text-cockpit-text';

  const visualConsented = consentSettings.visualAnalysis;

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleEndSave = () => {
    setShowEndModal(false);
    videoCall.leave();
    transcript.stopTranscription();
    liveLinguistics.stopPolling();
    useSessionStore.getState().setInterviewActive(false);
    navigate(`/summary/${sessionId}`);
  };

  const handleEndNoSave = () => {
    setShowEndModal(false);
    videoCall.leave();
    transcript.stopTranscription();
    liveLinguistics.stopPolling();
    useMetricsStore.getState().reset();
    useSessionStore.getState().setInterviewActive(false);
    navigate('/');
  };

  const handleToggleMute = () => videoCall.toggleMute();
  const handleToggleCamera = () => videoCall.toggleCamera();

  // ── Computed layout widths ────────────────────────────────────────────────
  const videoWidthStyle = dashboardCollapsed ? '100%' : `${splitPct}%`;
  const dashWidthStyle = dashboardCollapsed ? '0%' : `${100 - splitPct}%`;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-cockpit-bg">
      {/* Problem Setter Modal */}
      {showProblemSetter && (
        <ProblemSetterModal
          onClose={() => setShowProblemSetter(false)}
          onStart={handleCodingStart}
        />
      )}

      {/* End Interview Modal */}
      {showEndModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
          <div className="mx-4 w-full max-w-sm rounded-2xl border border-cockpit-border bg-cockpit-surface p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-cockpit-text">End Interview?</h3>
            <p className="mt-1 text-sm text-cockpit-text-muted">
              The interview is still in progress. How would you like to proceed?
            </p>
            <div className="mt-4">
              <AlertBanner
                severity="danger"
                message="Ending without saving will permanently discard all metrics and transcript data."
              />
            </div>
            <div className="mt-4 flex flex-col gap-2">
              <Button onClick={handleEndSave} variant="primary" className="w-full">
                End and Save
              </Button>
              <Button onClick={handleEndNoSave} variant="danger" className="w-full">
                End without Saving
              </Button>
              <Button onClick={() => setShowEndModal(false)} variant="ghost" className="w-full">
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Tab Switcher */}
      <div className="flex border-b border-cockpit-border-subtle bg-cockpit-surface lg:hidden">
        <button
          onClick={() => setMobileTab('video')}
          className={`flex flex-1 items-center justify-center gap-2 py-2.5 text-sm font-medium transition-colors ${
            mobileTab === 'video' ? 'border-b-2 border-primary-400 text-cockpit-text' : 'text-cockpit-dim'
          }`}
          aria-label="Video tab"
        >
          <MonitorPlay className="h-4 w-4" /> Video
        </button>
        <button
          onClick={() => setMobileTab('dashboard')}
          className={`flex flex-1 items-center justify-center gap-2 py-2.5 text-sm font-medium transition-colors ${
            mobileTab === 'dashboard' ? 'border-b-2 border-primary-400 text-cockpit-text' : 'text-cockpit-dim'
          }`}
          aria-label="Dashboard tab"
        >
          <BarChart3 className="h-4 w-4" /> Dashboard
        </button>
      </div>

      {/* Banners */}
      {videoCall.audioOnlyFallback && (
        <AlertBanner
          severity="warning"
          message="Video could not be established — interview continues audio-only."
          className="rounded-none border-x-0 border-t-0"
        />
      )}
      {videoCall.permissionRevoked && !permissionDismissed && (
        <AlertBanner
          severity="danger"
          message="Camera or microphone permission was revoked. Interview may be affected."
          onDismiss={() => setPermissionDismissed(true)}
          className="rounded-none border-x-0 border-t-0"
        />
      )}
      {transcript.isReconnecting && (
        <AlertBanner
          severity="info"
          message="Transcription reconnecting..."
          className="rounded-none border-x-0 border-t-0"
        />
      )}
      {videoCall.error && (
        <ErrorBanner
          message={videoCall.error}
          onRetry={() => {
            if (sessionId) videoCall.join(sessionId, candidateName || 'Candidate', 'interviewer');
          }}
        />
      )}
      {videoCall.connectionStatus === 'poor' && videoCall.reconnectionAttempts >= 2 && (
        <ErrorBanner message="Connection is poor and auto-reconnect failed" onRetry={videoCall.retryConnection} />
      )}

      {/* Main Layout */}
      <div className="flex flex-1 overflow-hidden" ref={containerRef}>

        {/* ── Coding Round Overlay ───────────────────────────────────────── */}
        {codingIsActive && (
          <div
            className={`flex flex-col transition-all duration-300 ${mobileTab === 'video' ? 'flex' : 'hidden lg:flex'} w-full`}
            style={{ width: videoWidthStyle }}
          >
            <CodingRoundPanel onEndRound={handleCodingEnd} />
          </div>
        )}

        {/* ── Video Area ─────────────────────────────────────────────────── */}
        <div
          ref={videoAreaRef}
          className={`flex flex-col transition-all duration-300 ${mobileTab === 'video' ? 'flex' : 'hidden lg:flex'} ${codingIsActive ? 'lg:hidden' : ''}`}
          style={{ width: codingIsActive ? '0' : videoWidthStyle }}
        >
          {/* Tier 1 Strip */}
          <Tier1Strip
            data={metrics.overview}
            answerCount={compositeScoring.answerCount}
            lastUpdated={metrics.overview.lastUpdated}
            lastUpdatedByDomain={lastUpdatedByDomain}
            timerColorClass={timerColorClass}
            onTabNavigate={(tab) => {
              setMobileTab('dashboard');
              setDashboardTab(tab);
              closeDrillDown();
            }}
          />

          {/* Candidate video + PiP self-view */}
          <div className="relative flex-1 overflow-hidden bg-cockpit-bg">
            {/* Candidate video (main) */}
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="h-full w-full object-cover"
            />

            {/* Candidate waiting/disconnected overlay */}
            {videoCall.remoteDisconnected && (
              <div className="absolute inset-0 flex items-center justify-center bg-cockpit-surface-raised">
                <div className="flex flex-col items-center gap-4">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-cockpit-surface border border-cockpit-border">
                    <User className="h-8 w-8 text-cockpit-dim" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-semibold text-cockpit-text">{candidateName || 'Candidate'}</p>
                    <div className="mt-1 flex items-center justify-center gap-2 text-xs text-cockpit-text-muted">
                      <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-warning" />
                      Waiting for candidate to reconnect...
                    </div>
                  </div>
                </div>
              </div>
            )}

            {!videoCall.remoteDisconnected && !remoteVideoRef.current?.srcObject && (
              <div className="absolute inset-0 flex items-center justify-center bg-cockpit-surface-raised">
                <div className="flex flex-col items-center gap-4">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-cockpit-surface border border-cockpit-border">
                    <User className="h-8 w-8 text-cockpit-dim" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-semibold text-cockpit-text">{candidateName || 'Candidate'}</p>
                    <div className="mt-1 flex items-center justify-center gap-2 text-xs text-cockpit-text-muted">
                      <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-primary-400" />
                      Waiting for candidate...
                    </div>
                  </div>
                </div>
              </div>
            )}

            {videoCall.audioOnlyFallback && (
              <span className="absolute top-2 right-2 rounded-full bg-warning px-2.5 py-0.5 text-[10px] font-semibold text-white">
                Audio Only
              </span>
            )}

            {/* Candidate name label */}
            <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2.5 py-0.5 text-xs text-cockpit-text backdrop-blur-sm">
              {candidateName || 'Candidate'}
            </span>

            {/* PiP self-view */}
            <div
              className={`absolute z-10 w-36 h-24 rounded-xl overflow-hidden border-2 transition-all cursor-grab ${
                pipDragging
                  ? 'border-primary-400 shadow-lg shadow-primary-500/30 cursor-grabbing ring-2 ring-primary-400/40'
                  : 'border-cockpit-border shadow-xl'
              } ${PIP_CORNER_CLASSES[pipCorner]}`}
              onMouseDown={handlePipMouseDown}
              title="Drag to reposition"
            >
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-cover mirror"
              />
              {videoCall.isCameraOff && (
                <div className="absolute inset-0 flex items-center justify-center bg-cockpit-surface-raised">
                  <VideoOff className="h-5 w-5 text-cockpit-dim" />
                </div>
              )}
              <span className="absolute bottom-1 left-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[9px] text-cockpit-text backdrop-blur-sm">
                You {videoCall.isMuted ? '(muted)' : ''}
              </span>
            </div>
          </div>

          {/* Call Controls */}
          <div className="flex items-center justify-center gap-3 border-t border-cockpit-border-subtle bg-cockpit-surface px-4 py-2.5">
            <ConnectionIndicator status={videoCall.connectionStatus} />
            <div className="mx-1 h-4 w-px bg-cockpit-border-subtle" />

            {/* Mute */}
            <div className="flex flex-col items-center gap-0.5">
              <button
                onClick={handleToggleMute}
                aria-label={videoCall.isMuted ? 'Unmute' : 'Mute'}
                className={`rounded-full p-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-primary-500 ${
                  videoCall.isMuted
                    ? 'bg-error/10 text-error hover:bg-error/20'
                    : 'bg-cockpit-surface-raised text-cockpit-text-muted hover:bg-cockpit-surface-hover'
                }`}
              >
                {videoCall.isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              <span className="text-[9px] uppercase tracking-wider text-cockpit-dim">
                {videoCall.isMuted ? 'Unmute' : 'Mute'}
              </span>
            </div>

            {/* Camera */}
            <div className="flex flex-col items-center gap-0.5">
              <button
                onClick={handleToggleCamera}
                aria-label={videoCall.isCameraOff ? 'Camera On' : 'Camera Off'}
                className={`rounded-full p-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-primary-500 ${
                  videoCall.isCameraOff
                    ? 'bg-error/10 text-error hover:bg-error/20'
                    : 'bg-cockpit-surface-raised text-cockpit-text-muted hover:bg-cockpit-surface-hover'
                }`}
              >
                {videoCall.isCameraOff ? <VideoOff className="h-4 w-4" /> : <Video className="h-4 w-4" />}
              </button>
              <span className="text-[9px] uppercase tracking-wider text-cockpit-dim">
                {videoCall.isCameraOff ? 'Cam Off' : 'Camera'}
              </span>
            </div>

            {/* Screen share (disabled) */}
            <div className="flex flex-col items-center gap-0.5">
              <button
                className="rounded-full p-2.5 text-cockpit-dim hover:bg-cockpit-surface-raised hover:text-cockpit-text-muted focus-visible:outline-2 focus-visible:outline-primary-500"
                title="Screen share (coming soon)"
                aria-label="Screen share"
                disabled
              >
                <Monitor className="h-4 w-4" />
              </button>
              <span className="text-[9px] uppercase tracking-wider text-cockpit-dim">Share</span>
            </div>

            {/* Coding Round Toggle */}
            <div className="flex flex-col items-center gap-0.5">
              <button
                onClick={() => (codingIsActive ? handleCodingEnd() : setShowProblemSetter(true))}
                title={codingIsActive ? 'End Coding Round' : 'Start Coding Round'}
                aria-label={codingIsActive ? 'End coding round' : 'Start coding round'}
                className={`rounded-full p-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-primary-500 ${
                  codingIsActive
                    ? 'bg-primary-500/20 text-primary-400 hover:bg-primary-500/30'
                    : 'text-cockpit-dim hover:bg-cockpit-surface-raised hover:text-cockpit-text-muted'
                }`}
              >
                <Code2 className="h-4 w-4" />
              </button>
              <span className="text-[9px] uppercase tracking-wider text-cockpit-dim">Code</span>
            </div>

            {/* End */}
            <button
              onClick={() => setShowEndModal(true)}
              className="inline-flex items-center gap-2 rounded-full bg-error px-5 py-2 text-sm font-semibold text-white hover:bg-error/90 focus-visible:outline-2 focus-visible:outline-error transition-colors"
            >
              <PhoneOff className="h-4 w-4" /> End
            </button>

            {/* Dashboard collapse toggle */}
            <div className="ml-2 hidden lg:flex flex-col items-center gap-0.5">
              <button
                onClick={() => setDashboardCollapsed(!dashboardCollapsed)}
                className="rounded-lg p-2 text-cockpit-dim hover:bg-cockpit-surface-raised hover:text-cockpit-text-muted focus-visible:outline-2 focus-visible:outline-primary-500 transition-colors"
                title={dashboardCollapsed ? 'Show Dashboard' : 'Hide Dashboard'}
                aria-label={dashboardCollapsed ? 'Show dashboard' : 'Hide dashboard'}
              >
                {dashboardCollapsed ? <PanelRightOpen className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Live Transcript */}
          <div className="border-t border-cockpit-border-subtle bg-cockpit-surface">
            <div className="flex items-center justify-between border-b border-cockpit-border-subtle px-4 py-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-cockpit-label">
                Live Transcript
              </span>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setSkillProbingMode(!skillProbingMode)}
                  className={`flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium transition-colors ${
                    skillProbingMode
                      ? 'bg-primary-500/10 text-primary-400'
                      : 'bg-cockpit-surface-raised text-cockpit-dim hover:bg-cockpit-surface-hover'
                  }`}
                  aria-pressed={skillProbingMode}
                  title="Keyboard: Q = Skill-Probing, W = Conversational"
                >
                  <Target className="h-3 w-3" />
                  {skillProbingMode ? 'Skill-Probing' : 'Conversational'}
                </button>
                {liveLinguistics.isLive && (
                  <span className="flex items-center gap-1 text-[10px] text-secondary-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-secondary-400" />
                    Live
                  </span>
                )}
                <div className="relative">
                  <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-cockpit-dim" />
                  <input
                    value={transcriptSearch}
                    onChange={(e) => setTranscriptSearch(e.target.value)}
                    placeholder="Search..."
                    className="w-36 rounded-md border border-cockpit-border-subtle bg-cockpit-surface-raised py-1 pl-7 pr-6 text-xs text-cockpit-text placeholder-cockpit-dim focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                    aria-label="Search transcript"
                  />
                  {transcriptSearch && (
                    <button
                      onClick={() => setTranscriptSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-cockpit-dim hover:text-cockpit-text-muted"
                      aria-label="Clear search"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>
            <div
              ref={transcriptContainerRef}
              className="max-h-36 overflow-y-auto px-4 py-2"
              role="log"
              aria-label="Live transcript"
              onScroll={() => {
                if (!transcriptContainerRef.current) return;
                const el = transcriptContainerRef.current;
                const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 30;
                if (!atBottom && transcript.autoScroll) {
                  transcript.setAutoScroll(false);
                }
              }}
            >
              {skeletonVisible ? (
                <div className="space-y-2 py-2">
                  {[1, 2, 3].map((i) => (
                    <SkeletonLoader key={i} className="h-4 w-3/4" />
                  ))}
                </div>
              ) : filteredTranscript.length === 0 && !transcript.interimEntry ? (
                <p className="py-2 text-xs italic text-cockpit-dim">Listening for speech...</p>
              ) : (
                <>
                  {filteredTranscript.map((entry) => (
                    <div key={entry.id} className="flex gap-2 py-1 text-xs">
                      <span className="shrink-0 font-mono tabular-nums text-cockpit-dim">{entry.timestamp}</span>
                      <span
                        className={`shrink-0 font-semibold ${
                          entry.speaker === 'interviewer' ? 'text-primary-400' : 'text-secondary-400'
                        }`}
                      >
                        {entry.speaker === 'interviewer' ? 'Interviewer' : 'Candidate'}:
                      </span>
                      <span className="min-w-0 text-cockpit-text-muted">{entry.text}</span>
                    </div>
                  ))}
                  {transcript.interimEntry && !transcriptSearch && (
                    <div className="flex gap-2 py-1 text-xs italic text-cockpit-dim">
                      <span className="shrink-0 font-semibold text-cockpit-dim">Candidate:</span>
                      <span className="min-w-0">{transcript.interimEntry.text}</span>
                    </div>
                  )}
                </>
              )}
            </div>
            {!transcript.autoScroll && transcript.entries.length > 0 && (
              <div className="border-t border-cockpit-border-subtle px-4 py-1.5">
                <button
                  onClick={() => transcript.setAutoScroll(true)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary-400 hover:text-primary-300 focus-visible:outline-2 focus-visible:outline-primary-500"
                  aria-label="Jump to live transcript"
                >
                  <ArrowDown className="h-3 w-3" /> Jump to live
                </button>
              </div>
            )}
          </div>
        </div>

        {/* ── Drag Handle ────────────────────────────────────────────────── */}
        {!dashboardCollapsed && !codingIsActive && (
          <div
            className="hidden lg:flex w-1.5 shrink-0 cursor-col-resize items-center justify-center bg-cockpit-border-subtle transition-colors hover:bg-primary-600/60 group"
            onMouseDown={handleDragHandleMouseDown}
            role="separator"
            aria-orientation="vertical"
            title="Drag to resize panels"
          >
            <div className="h-8 w-0.5 rounded-full bg-cockpit-dim group-hover:bg-primary-400 transition-colors" />
          </div>
        )}

        {/* ── Metrics Dashboard ───────────────────────────────────────────── */}
        <div
          className={`overflow-hidden border-l border-cockpit-border-subtle bg-cockpit-bg transition-all duration-300 ${
            mobileTab === 'dashboard' ? 'flex flex-col' : 'hidden lg:flex lg:flex-col'
          } ${dashboardCollapsed ? 'lg:w-8' : ''}`}
          style={{ width: dashboardCollapsed ? undefined : dashWidthStyle }}
        >
          {/* Collapsed sidebar with expand button */}
          {dashboardCollapsed ? (
            <div className="hidden lg:flex h-full w-8 flex-col items-center justify-center">
              <button
                onClick={() => setDashboardCollapsed(false)}
                className="flex h-24 w-6 items-center justify-center rounded-lg bg-cockpit-surface-raised text-cockpit-dim hover:bg-cockpit-surface-hover hover:text-cockpit-text transition-colors focus-visible:outline-2 focus-visible:outline-primary-500"
                aria-label="Expand dashboard"
                title="Expand dashboard"
              >
                <PanelRightOpen className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <>
              {/* Dashboard Tabs */}
              <DashboardTabs
                activeTab={dashboardTab}
                onChange={(tab) => {
                  setDashboardTab(tab);
                  closeDrillDown();
                }}
                alertCount={activeAlertCount}
                transcriptCount={transcript.entries.length}
                codingActive={codingIsActive}
                lastUpdatedMap={lastUpdatedTabMap}
              />

              {/* Domain Summary Strip */}
              <DomainSummaryStrip
                activeTab={dashboardTab}
                onTabChange={(tab) => {
                  setDashboardTab(tab);
                  closeDrillDown();
                }}
              />

              {/* Tab Content */}
              <div className="relative flex-1 min-h-0 overflow-hidden">
                <div className="h-full overflow-y-auto">
                  {metrics.connectionStatus === 'poor' && (
                    <div className="px-4 pt-3">
                      <ErrorBanner message="Poor connection — metrics may be delayed" />
                    </div>
                  )}
                  {skeletonVisible ? (
                    <div className="space-y-4 p-4">
                      {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface p-4">
                          <SkeletonLoader className="mb-3 h-4 w-32" />
                          <div className="space-y-2">
                            <SkeletonLoader className="h-3 w-full" />
                            <SkeletonLoader className="h-3 w-3/4" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <ErrorBoundary>
                      {dashboardTab === 'jd' && <JDFitTab data={metrics.jdFit} onDrillDown={handleDrillDown} />}
                      {dashboardTab === 'linguistic' && <LinguisticTab data={linguisticData} onDrillDown={handleDrillDown} />}
                      {dashboardTab === 'vocal' && (
                        <VocalTab
                          data={metrics.vocal}
                          audioEnabled={consentSettings.aiAnalysis}
                          processingDelay={vocalMetrics.processingDelay}
                          onDrillDown={handleDrillDown}
                        />
                      )}
                      {dashboardTab === 'visual' && (
                        <VisualTab
                          data={metrics.visual}
                          visualConsented={visualConsented}
                          noVideoSignal={visualMetrics.noVideoSignal}
                          lowPerformance={visualMetrics.lowPerformance}
                        />
                      )}
                      {dashboardTab === 'composite' && (
                        <CompositeTab data={metrics.composite} answerCount={compositeScoring.answerCount} />
                      )}
                      {dashboardTab === 'alerts' && <AlertsTab alerts={metrics.alerts} />}
                      {dashboardTab === 'transcript' && (
                        <TranscriptTab
                          entries={transcript.entries}
                          interimEntry={transcript.interimEntry}
                          autoScroll={transcriptTabAutoScroll}
                          onSetAutoScroll={setTranscriptTabAutoScroll}
                        />
                      )}
                      {dashboardTab === 'coding' && <CodingTab />}
                    </ErrorBoundary>
                  )}
                </div>

                {/* DrillDown panel */}
                <DrillDownPanel
                  open={drillDown !== null}
                  onClose={closeDrillDown}
                  title={drillDown?.title ?? ''}
                  subtitle={drillDown?.subtitle}
                >
                  {drillDown?.content}
                </DrillDownPanel>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
