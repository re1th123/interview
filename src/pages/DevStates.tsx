import { useState } from 'react';
import AccordionSection from '../components/AccordionSection';
import OverviewSection from '../components/dashboard/OverviewSection';
import JDFitSection from '../components/dashboard/JDFitSection';
import LinguisticSection from '../components/dashboard/LinguisticSection';
import VocalSection from '../components/dashboard/VocalSection';
import VisualSection from '../components/dashboard/VisualSection';
import CompositeSection from '../components/dashboard/CompositeSection';
import AlertsLogSection from '../components/dashboard/AlertsLogSection';
import ErrorBanner from '../components/ErrorBanner';
import GaugeCircle from '../components/GaugeCircle';
import type { OverviewMetrics, JDFitMetrics, LinguisticMetrics, VocalMetrics, VisualMetrics, CompositeIndices, AlertEntry, ConnectionStatus } from '../types';

type StatePreset = 'full' | 'empty' | 'loading' | 'error' | 'disabled';

const emptyOverview: OverviewMetrics = {
  overallFitScore: null,
  alerts: [],
  sessionTimer: 0,
  currentQuestion: null,
  questionProgress: { current: 0, total: 10 },
  lastUpdated: null,
};

const emptyJDFit: JDFitMetrics = {
  jdRelevanceCurrent: null,
  jdRelevanceAverage: null,
  skillMatchPercentage: null,
  skillCoverage: [],
  responsibilityCoverage: { addressed: 0, total: 0 },
  experienceAlignment: null,
  scoringMode: 'embedding',
  lastUpdated: null,
};

const emptyLinguistic: LinguisticMetrics = {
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
  isNarrative: false,
  starCompleteness: null,
  starPercentage: null,
  hasResponse: false,
  lastUpdated: null,
};

const emptyVocal: VocalMetrics = {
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
};

const emptyVisual: VisualMetrics = {
  eyeContactPercentage: null,
  blinkRate: null,
  blinkRateContext: null,
  smileFrequency: null,
  engagementScore: null,
  consented: false,
  lastUpdated: null,
};

const emptyComposite: CompositeIndices = {
  indices: [],
  lastUpdated: null,
};

const fullOverview: OverviewMetrics = {
  overallFitScore: 72,
  alerts: [
    { id: 'a1', timestamp: '04:50', type: 'silence', message: 'Extended silence detected', acknowledged: false },
    { id: 'a2', timestamp: '09:12', type: 'vocal_stress', message: 'Elevated vocal stress observed', acknowledged: false },
  ],
  sessionTimer: 355,
  currentQuestion: 'How do you approach mentoring?',
  questionProgress: { current: 4, total: 10 },
  lastUpdated: '14:35:22',
};

const fullJDFit: JDFitMetrics = {
  jdRelevanceCurrent: 78,
  jdRelevanceAverage: 71,
  skillMatchPercentage: 62,
  skillCoverage: [
    { skill: 'React', status: 'covered' },
    { skill: 'TypeScript', status: 'covered' },
    { skill: 'System Design', status: 'partial' },
    { skill: 'Testing', status: 'partial' },
    { skill: 'CI/CD', status: 'uncovered' },
  ],
  responsibilityCoverage: { addressed: 3, total: 7 },
  experienceAlignment: 'matched',
  scoringMode: 'embedding',
  lastUpdated: '14:35:22',
};

const fullLinguistic: LinguisticMetrics = {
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
  lastUpdated: '14:35:22',
};

const fullVocal: VocalMetrics = {
  speechRateWPM: 142,
  speechRateHistory: [
    { time: '0:30', wpm: 130 },
    { time: '1:00', wpm: 138 },
    { time: '2:00', wpm: 145 },
    { time: '3:00', wpm: 142 },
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
  lastUpdated: '14:35:22',
};

const fullVisual: VisualMetrics = {
  eyeContactPercentage: 68,
  blinkRate: 18,
  blinkRateContext: 'Normal range',
  smileFrequency: 12,
  engagementScore: 74,
  consented: true,
  lastUpdated: '14:35:22',
};

const fullComposite: CompositeIndices = {
  indices: [
    { key: 'eq', label: 'EQ Index', value: 71, interpretation: 'Strong empathy signals' },
    { key: 'aq', label: 'AQ/Composure Index', value: 65, interpretation: 'Slight dip under pressure' },
    { key: 'cq', label: 'CQ Index', value: 73, interpretation: 'Clear communication style' },
    { key: 'comm', label: 'Communication Quotient', value: 76, interpretation: 'Articulate with occasional hedging' },
    { key: 'conf', label: 'Confidence Index', value: 62, interpretation: 'Moderate confidence' },
    { key: 'wq', label: 'Work Quotient', value: 74, interpretation: 'Strong ownership and results orientation' },
    { key: 'iq_proxy', label: 'IQ Proxy', value: 68, interpretation: 'Good analytical reasoning patterns' },
  ],
  lastUpdated: '14:35:22',
};

const fullAlerts: AlertEntry[] = [
  { id: 'a1', timestamp: '04:50', type: 'silence', message: 'Extended silence detected — may indicate processing time or uncertainty', acknowledged: false },
  { id: 'a2', timestamp: '09:12', type: 'contradiction', message: 'Possible inconsistency detected — may warrant clarification', acknowledged: false },
  { id: 'a3', timestamp: '12:30', type: 'low_relevance', message: 'Low JD relevance detected — may warrant follow-up', acknowledged: true },
];

export default function DevStates() {
  const [preset, setPreset] = useState<StatePreset>('full');

  const isFull = preset === 'full';
  const isEmpty = preset === 'empty';
  const isLoading = preset === 'loading';
  const isError = preset === 'error';
  const isDisabled = preset === 'disabled';

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold text-cockpit-text">Dev States Preview</h1>
      <p className="mt-1 text-sm text-cockpit-text-muted">Toggle between states to preview all dashboard sections.</p>

      <div className="mt-4 flex gap-2">
        {(['full', 'empty', 'loading', 'error', 'disabled'] as const).map((s) => (
          <button
            key={s}
            onClick={() => setPreset(s)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary-500 ${
              preset === s ? 'bg-primary-600 text-white' : 'bg-cockpit-surface-raised text-cockpit-text-muted hover:bg-cockpit-surface-hover'
            }`}
          >
            {s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      {isError && (
        <div className="mt-4">
          <ErrorBanner message="Connection lost — metrics may be stale" onRetry={() => setPreset('full')} />
        </div>
      )}

      {/* Connection Status Preview */}
      <div className="mt-4 rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-4">
        <h3 className="text-sm font-semibold text-cockpit-text">Connection Status</h3>
        <div className="mt-2 flex gap-3">
          {(['connected', 'reconnecting', 'poor'] as ConnectionStatus[]).map((s) => (
            <span key={s} className={`rounded-full px-3 py-1 text-xs font-medium ${
              s === 'connected' ? 'bg-secondary-400/10 text-secondary-400' : s === 'reconnecting' ? 'bg-warning/10 text-warning' : 'bg-error/10 text-error'
            }`}>
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </span>
          ))}
        </div>
      </div>

      {/* Gauge States */}
      <div className="mt-4 rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-4">
        <h3 className="text-sm font-semibold text-cockpit-text">Gauge Score States</h3>
        <div className="mt-3 flex flex-wrap gap-6">
          <GaugeCircle value={35} label="Low (<40)" />
          <GaugeCircle value={55} label="Moderate (40-70)" />
          <GaugeCircle value={85} label="Strong (>70)" />
          <GaugeCircle value={null} label="No Data" />
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {/* Overview */}
        <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface px-4 py-3">
          <h3 className="mb-3 text-sm font-semibold text-cockpit-text">Overview</h3>
          <OverviewSection data={isFull ? fullOverview : emptyOverview} />
        </div>

        <AccordionSection title="JD-Fit Metrics" lastUpdated={isFull ? fullJDFit.lastUpdated : null} loading={isLoading}>
          <JDFitSection data={isFull ? fullJDFit : emptyJDFit} />
        </AccordionSection>

        <AccordionSection title="Linguistic Metrics" lastUpdated={isFull ? fullLinguistic.lastUpdated : null} loading={isLoading}>
          <LinguisticSection data={isFull ? fullLinguistic : emptyLinguistic} />
        </AccordionSection>

        <AccordionSection title="Vocal Metrics" lastUpdated={isFull ? fullVocal.lastUpdated : null} loading={isLoading} disabled={isDisabled} disabledMessage="Audio analysis disabled for this session">
          <VocalSection data={isFull ? fullVocal : emptyVocal} audioEnabled={!isDisabled} />
        </AccordionSection>

        <AccordionSection title="Visual Metrics" lastUpdated={isFull && fullVisual.consented ? fullVisual.lastUpdated : null} loading={isLoading} disabled={isDisabled || !fullVisual.consented} disabledMessage="Visual analysis disabled — not consented">
          <VisualSection data={isFull ? fullVisual : emptyVisual} visualConsented={isFull && fullVisual.consented && !isDisabled} />
        </AccordionSection>

        <AccordionSection title="Composite Quotients" lastUpdated={isFull ? fullComposite.lastUpdated : null} loading={isLoading}>
          <CompositeSection data={isFull ? fullComposite : emptyComposite} />
        </AccordionSection>

        <AccordionSection title="Session Alerts & Flags" defaultOpen={false}>
          <AlertsLogSection alerts={isFull ? fullAlerts : []} />
        </AccordionSection>
      </div>
    </div>
  );
}
