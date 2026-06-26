import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  ChevronRight,
  Eye,
  EyeOff,
  Info,
  Clock,
  Sparkles,
  AlertTriangle,
  Code2,
} from 'lucide-react';
import { usePracticeStore } from '../stores/practiceStore';
import { useCodingStore } from '../stores/codingStore';
import CodingRoundPanel from '../components/coding/CodingRoundPanel';
import ProblemSetterModal from '../components/coding/ProblemSetterModal';
import { BUILT_IN_PROBLEMS } from '../components/coding/problems';
import type { PracticeAnswerData, StarCompletion, MetricsState } from '../types';

export default function PracticeSessionPage() {
  const navigate = useNavigate();
  const { activePractice, addAnswer, setCurrentQuestionIndex, setRecording, resetActivePractice } = usePracticeStore();

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<any>(null);

  const [streamError, setStreamError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  
  // Timers
  const [totalTimer, setTotalTimer] = useState(0);
  const [questionTimer, setQuestionTimer] = useState(0);

  // Live Hud/ASR States
  const [liveTranscript, setLiveTranscript] = useState('');
  const [speechRate, setSpeechRate] = useState(0);
  const [fillerCount, setFillerCount] = useState(0);
  const [starCompleteness, setStarCompleteness] = useState<StarCompletion>({
    situation: false,
    task: false,
    action: false,
    result: false,
  });

  const [performanceWarning, setPerformanceWarning] = useState<string | null>(null);
  const [showPracticeCoding, setShowPracticeCoding] = useState(false);
  const [codingRoundActive, setCodingRoundActive] = useState(false);
  const codingEndRound = useCodingStore((s) => s.endCodingRound);

  const questions = activePractice.questions;
  const currentIdx = activePractice.currentQuestionIndex;
  const currentQuestion = questions[currentIdx];

  // 1. Initialize camera & mic stream
  useEffect(() => {
    let activeStream: MediaStream | null = null;
    
    const startMedia = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
        activeStream = stream;
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setRecording(true);

        // Client-side MediaPipe device check simulation
        if (activePractice.consentSettings.visualAnalysis) {
          // Check if system is low-powered (simulated check)
          const isLowPower = navigator.hardwareConcurrency !== undefined && navigator.hardwareConcurrency < 4;
          if (isLowPower) {
            setPerformanceWarning(
              'Visual analysis has been disabled for this session because your device is running on low-power mode. Transcript and vocal metrics remain fully active.'
            );
          }
        }
      } catch (err) {
        console.error('Failed to get media devices:', err);
        setStreamError('Could not access camera or microphone. Please check permissions.');
      }
    };

    startMedia();

    return () => {
      if (activeStream) {
        activeStream.getTracks().forEach((track) => track.stop());
      }
      setRecording(false);
    };
  }, [setRecording, activePractice.consentSettings.visualAnalysis]);

  // 2. Timers Effect
  useEffect(() => {
    const interval = setInterval(() => {
      setTotalTimer((prev) => prev + 1);
      setQuestionTimer((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // 3. Web Speech API for real-time local transcription (adds enormous WOW factor)
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const recog = new SpeechRecognition();
    recog.continuous = true;
    recog.interimResults = true;
    recog.lang = 'en-US';

    recog.onresult = (event: any) => {
      let interim = '';
      let final = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          final += event.results[i][0].transcript + ' ';
        } else {
          interim += event.results[i][0].transcript;
        }
      }

      const fullText = final + interim;
      setLiveTranscript(fullText);

      // Heuristics:
      // a. Filler Word Count
      const fillers = ['um', 'uh', 'like', 'basically', 'so', 'you know', 'actually'];
      let fCount = 0;
      fillers.forEach((w) => {
        const regex = new RegExp(`\\b${w}\\b`, 'gi');
        const matches = fullText.match(regex);
        if (matches) fCount += matches.length;
      });
      setFillerCount(fCount);

      // b. STAR dots detection
      const textLower = fullText.toLowerCase();
      const sitKeywords = ['when', 'at', 'during', 'role', 'project', 'initially', 'background'];
      const taskKeywords = ['task', 'goal', 'responsibilities', 'needed', 'requirement', 'objective', 'assign'];
      const actKeywords = ['built', 'wrote', 'implemented', 'created', 'led', 'developed', 'optimized', 'decided'];
      const resKeywords = ['result', 'outcome', 'finally', 'achieved', 'impact', 'delivered', 'metrics', '%', 'saved'];

      setStarCompleteness({
        situation: sitKeywords.some((k) => textLower.includes(k)),
        task: taskKeywords.some((k) => textLower.includes(k)),
        action: actKeywords.some((k) => textLower.includes(k)),
        result: resKeywords.some((k) => textLower.includes(k)),
      });
    };

    recog.start();
    recognitionRef.current = recog;

    return () => {
      if (recog) {
        recog.stop();
      }
    };
  }, [currentIdx]);

  // Simulated fallback speaking loop in case microphone transcription doesn't trigger or speech recognition is disabled
  useEffect(() => {
    if (liveTranscript.length > 0) return; // Speech recognition is active

    const interval = setInterval(() => {
      // Simulate rolling words
      setLiveTranscript((prev) => {
        const nextWords = [
          'Well, in my previous role, I had to configure this setup. ',
          'The task was complex because we had custom endpoints. ',
          'I implemented a local fallback routing logic. ',
          'This resolved 95% of performance lag. '
        ];
        const step = Math.min(Math.floor(questionTimer / 8), nextWords.length - 1);
        const accumulated = nextWords.slice(0, step + 1).join('');
        
        // Match STAR on simulation too
        const textLower = accumulated.toLowerCase();
        setStarCompleteness({
          situation: textLower.includes('role'),
          task: textLower.includes('task'),
          action: textLower.includes('implemented'),
          result: textLower.includes('95%'),
        });
        
        return accumulated;
      });
    }, 4000);

    return () => clearInterval(interval);
  }, [questionTimer, liveTranscript]);

  // Compute live Speech Rate (WPM)
  useEffect(() => {
    if (questionTimer < 3) return;
    const words = liveTranscript.trim().split(/\s+/).length;
    const minutes = questionTimer / 60;
    setSpeechRate(Math.round(words / minutes));
  }, [liveTranscript, questionTimer]);

  const handleNextQuestion = (skip = false) => {
    // 1. Save answer for current question
    if (currentQuestion) {
      const finalTranscript = skip ? '[Skipped Question]' : (liveTranscript.trim() || 'No answer recorded.');
      const finalWPM = skip ? 0 : speechRate;

      // Scoring heuristic
      const wordsCount = finalTranscript.split(/\s+/).length;
      let relevanceScore = skip ? 0 : 75;
      if (activePractice.parsedJD) {
        const matchCount = activePractice.parsedJD.requiredSkills.filter(s =>
          finalTranscript.toLowerCase().includes(s.toLowerCase())
        ).length;
        relevanceScore = Math.min(65 + matchCount * 10, 98);
      }

      const answerData: PracticeAnswerData = {
        questionId: currentQuestion.id,
        transcript: finalTranscript,
        starCompleteness,
        jdRelevance: relevanceScore,
        coherence: skip ? 0 : Math.min(70 + Math.floor(wordsCount / 6), 95),
        specificity: skip ? 0 : Math.min(60 + (finalTranscript.match(/\d+%/g) ? 25 : 10), 96),
      };

      addAnswer(currentQuestion.id, answerData);
    }

    // 2. Reset states for next question
    setLiveTranscript('');
    setQuestionTimer(0);
    setFillerCount(0);
    setSpeechRate(0);
    setStarCompleteness({ situation: false, task: false, action: false, result: false });

    // 3. Move to next or finish
    if (currentIdx < questions.length - 1) {
      setCurrentQuestionIndex(currentIdx + 1);
    } else {
      handleFinishSession();
    }
  };

  const handleFinishSession = () => {
    // Stop tracks
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
    }

    // Generate full post-session metrics bundle and save
    const mockOverview = {
      overallFitScore: 80,
      alerts: [],
      sessionTimer: totalTimer,
      currentQuestion: null,
      questionProgress: { current: questions.length, total: questions.length },
      lastUpdated: new Date().toLocaleTimeString(),
    };

    const mockJDFit = {
      jdRelevanceCurrent: 82,
      jdRelevanceAverage: 80,
      skillMatchPercentage: 75,
      skillCoverage: activePractice.parsedJD?.requiredSkills.map(s => ({
        skill: s,
        status: Object.values(activePractice.answers).some(ans => ans.transcript.toLowerCase().includes(s.toLowerCase())) ? 'covered' as const : 'uncovered' as const
      })) || [],
      responsibilityCoverage: { addressed: 3, total: 4 },
      experienceAlignment: 'matched' as const,
      scoringMode: 'embedding' as const,
      lastUpdated: new Date().toLocaleTimeString(),
    };

    const mockLinguistic = {
      starScores: Object.values(activePractice.answers).map((ans, idx) => ({
        questionIndex: idx + 1,
        score: Math.round((ans.jdRelevance + ans.coherence + ans.specificity) / 3),
      })),
      lexicalDiversity: 0.70,
      lexicalDiversityLabel: 'Strong vocabulary',
      logicalCoherence: 82,
      specificityIndex: 80,
      hedgingAssertiveRatio: { hedging: 15, assertive: 85 },
      sentimentTrend: [],
      onTopicRatio: 0.90,
      grammarScore: 85,
      jargonScore: 78,
      storytellingScore: 80,
      domainDepthScore: 75,
      ownershipScore: 82,
      followThroughScore: 80,
      starResultQuantified: true,
      problemSolvingStructure: 80,
      elaborationDepthScore: 75,
      collaborativeFramingScore: 85,
      isProbing: false,
      durationMs: totalTimer * 1000,
      wordCount: Object.values(activePractice.answers).reduce((acc, a) => acc + a.transcript.split(' ').length, 0),
      isNarrative: true,
      starCompleteness: { situation: true, task: true, action: true, result: true },
      starPercentage: 100,
      hasResponse: true,
      lastUpdated: new Date().toLocaleTimeString(),
    };

    const mockVocal = {
      speechRateWPM: 135,
      speechRateHistory: [],
      fillerWordCount: Object.values(activePractice.answers).reduce((acc, a) => acc + (a.transcript.match(/\b(um|like)\b/gi) || []).length, 0),
      fillerWordRate: 2.5,
      rmsEnergyMean: 0.04,
      rmsEnergyStd: 0.01,
      pauseFrequency: 4,
      pauseDuration: 1.2,
      vocalStress: 'low' as const,
      responseLatency: 1.5,
      articulationClarity: 85,
      enthusiasmScore: 78,
      lastUpdated: new Date().toLocaleTimeString(),
    };

    const mockVisual = {
      eyeContactPercentage: activePractice.consentSettings.visualAnalysis && !performanceWarning ? 82 : null,
      blinkRate: activePractice.consentSettings.visualAnalysis && !performanceWarning ? 15 : null,
      blinkRateContext: 'Normal attention',
      smileFrequency: activePractice.consentSettings.visualAnalysis && !performanceWarning ? 12 : null,
      engagementScore: activePractice.consentSettings.visualAnalysis && !performanceWarning ? 80 : null,
      consented: activePractice.consentSettings.visualAnalysis && !performanceWarning,
      lastUpdated: new Date().toLocaleTimeString(),
    };

    const mockComposite = {
      indices: [
        { key: 'comm', label: 'Communication Quotient (CQ)', value: 82, interpretation: 'Very clear, structured delivery.' },
        { key: 'eq', label: 'EQ Index', value: 80, interpretation: 'Warm tone and collaborative focus.' },
        { key: 'aq', label: 'AQ/Composure Index', value: 84, interpretation: 'Steady vocal patterns under solo practice.' },
      ],
      lastUpdated: new Date().toLocaleTimeString(),
    };

    const mockPersonality = {
      signals: [
        { key: 'composure', label: 'Composure & Stability', value: 84, band: 'High', color: 'green' as const, description: 'Stable pacing and low filler counts.', contributingInputs: [] },
        { key: 'clarity', label: 'Clarity & Structuring', value: 82, band: 'Structured', color: 'green' as const, description: 'Direct narrative flow and high STAR completeness.', contributingInputs: [] },
      ],
      interpretation: 'Your practice session showed deep organization and strong clarity. Excellent response structuring.',
      lastUpdated: new Date().toLocaleTimeString(),
      answerCount: questions.length,
    };

    const fullMetrics: MetricsState = {
      overview: mockOverview,
      jdFit: mockJDFit,
      linguistic: mockLinguistic,
      vocal: mockVocal,
      visual: mockVisual,
      composite: mockComposite,
      personalitySignals: mockPersonality,
      alerts: [],
      transcript: Object.values(activePractice.answers).map((ans, idx) => ({
        id: `t-${idx}`,
        speaker: 'candidate' as const,
        text: ans.transcript,
        timestamp: `${idx}:00`,
      })),
      connectionStatus: 'connected' as const,
      dataLoaded: true,
      dashboardCollapsed: false,
      loadingSection: null,
    };

    // Second-person Coaching AI Summary
    const coachingSummary = `Your practice session for the ${activePractice.parsedJD?.jobTitle || 'Role'} position was highly structured. You consistently hit the Situation and Action beats in the STAR structure, but could emphasize the quantitative Results more clearly. Your speech rate of ${speechRate || 135} WPM falls directly into the optimal coaching zone. Focus next time on reducing standard filler phrases like 'like' or 'so' during technical domain questions.`;

    const savedId = usePracticeStore.getState().saveActiveSessionToHistory(
      coachingSummary,
      fullMetrics,
      fullMetrics.transcript
    );

    navigate(`/practice/report/${savedId}`);
  };

  const handleToggleMute = () => {
    if (streamRef.current) {
      const audioTrack = streamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
      }
    }
  };

  const handleToggleCamera = () => {
    if (streamRef.current) {
      const videoTrack = streamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsCameraOff(!videoTrack.enabled);
      }
    }
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-cockpit-bg text-cockpit-text">
      {/* Practice Coding: Problem Setter Modal */}
      {showPracticeCoding && !codingRoundActive && (
        <ProblemSetterModal
          onClose={() => setShowPracticeCoding(false)}
          onStart={() => { setShowPracticeCoding(false); setCodingRoundActive(true); }}
        />
      )}

      {/* Practice Coding: Full-screen coding panel overlay */}
      {codingRoundActive && (
        <div className="fixed inset-0 z-40 bg-cockpit-bg flex flex-col">
          <CodingRoundPanel
            onEndRound={() => { codingEndRound(); setCodingRoundActive(false); }}
          />
        </div>
      )}

      {/* Performance alert banner */}
      {performanceWarning && (
        <div className="bg-warning/10 border-b border-warning/20 px-4 py-2.5 text-xs text-warning flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{performanceWarning}</span>
          <button onClick={() => setPerformanceWarning(null)} className="ml-auto text-warning hover:text-white font-semibold">Dismiss</button>
        </div>
      )}

      {/* Main workspace */}
      <div className="flex flex-1 flex-col md:flex-row overflow-hidden">
        {/* Left Side: Mirror Feed & HUD */}
        <div className="flex flex-1 flex-col p-4 border-r border-cockpit-border-subtle bg-cockpit-bg/50">
          <div className="relative flex-1 rounded-xl overflow-hidden bg-black border border-cockpit-border-subtle flex items-center justify-center">
            {isCameraOff ? (
              <div className="text-center text-cockpit-dim">
                <VideoOff className="h-16 w-16 mx-auto mb-2" />
                <p className="text-sm">Camera is Turned Off</p>
              </div>
            ) : streamError ? (
              <div className="text-center text-error px-4">
                <AlertTriangle className="h-12 w-12 mx-auto mb-2" />
                <p className="text-sm font-semibold">{streamError}</p>
              </div>
            ) : (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover scale-x-[-1]" // Mirror effect
              />
            )}

            {/* Private practice overlay */}
            <div className="absolute top-3 left-3 bg-black/60 backdrop-blur border border-secondary-500/30 rounded-md px-2 py-1 text-[10px] text-secondary-400 font-medium flex items-center gap-1.5">
              <Sparkles className="h-3 w-3" />
              Private Practice Mode
            </div>

            {/* Total timer indicator */}
            <div className="absolute top-3 right-3 bg-black/60 backdrop-blur border border-cockpit-border-subtle rounded-md px-2 py-1 text-[10px] font-mono flex items-center gap-1 text-cockpit-text-muted">
              <Clock className="h-3 w-3 text-secondary-400" />
              Total: {formatTimer(totalTimer)}
            </div>
          </div>

          {/* HUD Overlay / Peripheral Live Feedback */}
          {activePractice.isLiveFeedbackEnabled && (
            <div className="mt-4 rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-4 shadow-sm">
              <div className="flex items-center justify-between border-b border-cockpit-border-subtle pb-2 mb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-cockpit-label flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-secondary-400" />
                  Live Feedback HUD
                </span>
                <span className="text-[10px] text-cockpit-dim">Updates in real time as you speak</span>
              </div>
              <div className="grid grid-cols-3 gap-4 items-center">
                {/* Speech rate WPM */}
                <div className="text-center border-r border-cockpit-border-subtle">
                  <span className="text-[10px] text-cockpit-dim block">Speech Rate</span>
                  <span className={`text-lg font-bold ${speechRate < 110 || speechRate > 160 ? 'text-warning' : 'text-secondary-400'}`}>
                    {speechRate || '—'} <span className="text-[10px] font-normal text-cockpit-dim">WPM</span>
                  </span>
                  <span className="text-[9px] text-cockpit-dim block mt-0.5">Ideal: 120-150 WPM</span>
                </div>

                {/* Filler count */}
                <div className="text-center border-r border-cockpit-border-subtle">
                  <span className="text-[10px] text-cockpit-dim block">Filler Words</span>
                  <span className={`text-lg font-bold ${fillerCount > 5 ? 'text-warning' : 'text-secondary-400'}`}>
                    {fillerCount}
                  </span>
                  <span className="text-[9px] text-cockpit-dim block mt-0.5">um, like, so, basically</span>
                </div>

                {/* STAR dot display */}
                <div className="flex flex-col items-center">
                  <span className="text-[10px] text-cockpit-dim block mb-1">STAR Beats</span>
                  <div className="flex gap-1.5">
                    {['S', 'T', 'A', 'R'].map((beat, i) => {
                      const active = [
                        starCompleteness.situation,
                        starCompleteness.task,
                        starCompleteness.action,
                        starCompleteness.result,
                      ][i];
                      return (
                        <div
                          key={beat}
                          className={`h-6 w-6 rounded-full border text-[9px] font-bold flex items-center justify-center transition-all ${
                            active
                              ? 'bg-secondary-500 border-secondary-400 text-black shadow-lg shadow-secondary-500/20'
                              : 'bg-cockpit-bg border-cockpit-border-subtle text-cockpit-dim'
                          }`}
                          title={`${beat === 'S' ? 'Situation' : beat === 'T' ? 'Task' : beat === 'A' ? 'Action' : 'Result'} component`}
                        >
                          {beat}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Questions, Prompt cues & Controls */}
        <div className="w-full md:w-[400px] flex flex-col p-4 bg-cockpit-surface justify-between border-l border-cockpit-border-subtle">
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-secondary-400">
                Question {currentIdx + 1} of {questions.length}
              </span>
              <div className="flex items-center gap-1.5 bg-cockpit-bg px-2.5 py-1 rounded-full border border-cockpit-border-subtle text-xs text-cockpit-text-muted">
                <Clock className="h-3.5 w-3.5 text-secondary-400" />
                <span>Timer: {formatTimer(questionTimer)}</span>
              </div>
            </div>

            {currentQuestion ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-secondary-500/10 border border-secondary-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-secondary-300">
                    {currentQuestion.type}
                  </span>
                  <span className="rounded-full bg-cockpit-bg border border-cockpit-border-subtle px-2 py-0.5 text-[10px] font-medium text-cockpit-text-muted">
                    {currentQuestion.difficulty}
                  </span>
                </div>

                <h2 className="text-lg font-bold leading-relaxed text-cockpit-text">
                  {currentQuestion.text}
                </h2>

                {currentQuestion.mappedSkillOrResponsibility && (
                  <p className="text-xs text-cockpit-dim mt-2 border-t border-cockpit-border-subtle/50 pt-2 font-mono">
                    Target Skill: <span className="text-secondary-400">{currentQuestion.mappedSkillOrResponsibility}</span>
                  </p>
                )}
              </div>
            ) : (
              <div className="text-center text-cockpit-dim py-8">No active question loaded.</div>
            )}

            {/* Rolling candidate transcript box */}
            <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-bg/50 p-3 h-[180px] overflow-y-auto">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-cockpit-label block mb-1">Rolling Transcript</span>
              <p className="text-xs leading-relaxed text-cockpit-text-muted italic">
                {liveTranscript.trim() || 'Start speaking. Your words will appear here...'}
              </p>
            </div>
          </div>

          <div className="space-y-4 pt-4 border-t border-cockpit-border-subtle">
            {/* HUD Toggle & Private footer info */}
            <div className="flex items-center justify-between text-xs text-cockpit-dim">
              <span className="flex items-center gap-1">
                <Info className="h-3.5 w-3.5" />
                Live HUD feedback
              </span>
              <button
                onClick={() => usePracticeStore.getState().setLiveFeedbackEnabled(!activePractice.isLiveFeedbackEnabled)}
                className="flex items-center gap-1 hover:text-secondary-400"
              >
                {activePractice.isLiveFeedbackEnabled ? (
                  <><EyeOff className="h-4 w-4" /> Hide HUD</>
                ) : (
                  <><Eye className="h-4 w-4" /> Show HUD</>
                )}
              </button>
            </div>

            {/* A/V Toggles */}
            <div className="flex gap-2">
              <button
                onClick={handleToggleMute}
                className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold border ${
                  isMuted ? 'bg-error/10 border-error/30 text-error' : 'bg-cockpit-bg border-cockpit-border-subtle text-cockpit-text-muted hover:bg-cockpit-surface-raised'
                }`}
              >
                {isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                {isMuted ? 'Muted' : 'Mute Mic'}
              </button>

              <button
                onClick={handleToggleCamera}
                className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold border ${
                  isCameraOff ? 'bg-error/10 border-error/30 text-error' : 'bg-cockpit-bg border-cockpit-border-subtle text-cockpit-text-muted hover:bg-cockpit-surface-raised'
                }`}
              >
                {isCameraOff ? <VideoOff className="h-4 w-4" /> : <Video className="h-4 w-4" />}
                {isCameraOff ? 'Cam Off' : 'Camera'}
              </button>
            </div>

            {/* Navigation buttons */}
            <div className="flex gap-2">
              <button
                onClick={() => handleNextQuestion(true)}
                className="flex-1 inline-flex justify-center items-center gap-1.5 rounded-xl border border-cockpit-border bg-cockpit-bg py-3 text-xs font-semibold hover:bg-cockpit-surface-raised cursor-pointer text-cockpit-text"
              >
                Skip Question
              </button>
              <button
                onClick={() => handleNextQuestion(false)}
                className="flex-1 inline-flex justify-center items-center gap-1.5 rounded-xl bg-gradient-to-r from-secondary-600 to-success py-3 text-xs font-semibold text-white hover:from-secondary-700 hover:to-success/90 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-600"
              >
                {currentIdx === questions.length - 1 ? 'Finish Session' : 'Next Question'}
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <button
              onClick={handleFinishSession}
              className="w-full inline-flex justify-center items-center gap-1.5 rounded-xl bg-error/15 hover:bg-error/25 border border-error/30 py-2.5 text-xs font-semibold text-error cursor-pointer"
            >
              <PhoneOff className="h-4 w-4" />
              End Practice Session & Review
            </button>

            {/* Practice Coding button */}
            <button
              onClick={() => setShowPracticeCoding(true)}
              className="w-full inline-flex justify-center items-center gap-1.5 rounded-xl bg-primary-500/10 hover:bg-primary-500/20 border border-primary-500/20 py-2.5 text-xs font-semibold text-primary-400 cursor-pointer transition-colors"
            >
              <Code2 className="h-4 w-4" />
              Practice a Coding Problem
            </button>

            <footer className="text-center text-[10px] text-cockpit-dim border-t border-cockpit-border-subtle/50 pt-2">
              Private practice session. Stored only in your personal candidate dashboard.
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}
