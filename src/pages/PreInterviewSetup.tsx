import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Video,
  Mic,
  CheckCircle,
  XCircle,
  Loader2,
  AlertCircle,
  ArrowLeft,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useSessionStore } from '../stores/sessionStore';
import type { PermissionStatus } from '../types';
import Input from '../components/Input';
import Button from '../components/Button';
import Chip from '../components/Chip';

// ─── Step Progress Header ─────────────────────────────────────────────────────

function StepProgress() {
  return (
    <div className="mb-8">
      <div className="flex items-center justify-between relative">
        {/* connecting lines */}
        <div className="absolute left-[calc(16.666%)] right-[calc(16.666%)] top-4 h-px bg-cockpit-border-subtle" aria-hidden="true" />

        {/* Step 1 — Job Details (completed) */}
        <div className="relative flex flex-col items-center gap-1.5 z-10">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-success/20 text-success text-sm font-bold ring-1 ring-success/30">
            ✓
          </div>
          <span className="text-[10px] font-medium tracking-wider uppercase text-success">Job Details</span>
        </div>

        {/* Step 2 — Interview Setup (active) */}
        <div className="relative flex flex-col items-center gap-1.5 z-10">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-600 text-white text-sm font-bold ring-2 ring-primary-500/40 ring-offset-2 ring-offset-cockpit-bg shadow-lg shadow-primary-600/30">
            2
          </div>
          <span className="text-[10px] font-semibold tracking-wider uppercase text-primary-400">Interview Setup</span>
        </div>

        {/* Step 3 — Live Interview (upcoming) */}
        <div className="relative flex flex-col items-center gap-1.5 z-10">
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-cockpit-border text-cockpit-dim text-sm font-bold bg-cockpit-surface">
            3
          </div>
          <span className="text-[10px] font-medium tracking-wider uppercase text-cockpit-dim">Live Interview</span>
        </div>
      </div>
    </div>
  );
}

// ─── Permission Row ───────────────────────────────────────────────────────────

function PermissionRow({
  label,
  status,
  onRetry,
  onTestCamera,
}: {
  label: string;
  status: PermissionStatus;
  onRetry: () => void;
  onTestCamera?: () => void;
}) {
  const DeviceIcon = label === 'Camera' ? Video : Mic;

  const statusConfig: Record<PermissionStatus, { icon: typeof CheckCircle; color: string; text: string }> = {
    checking:  { icon: Loader2,       color: 'text-primary-400', text: 'Checking...' },
    granted:   { icon: CheckCircle,   color: 'text-success',     text: 'Ready' },
    denied:    { icon: XCircle,       color: 'text-error',       text: 'Permission required' },
    no_device: { icon: AlertCircle,   color: 'text-warning',     text: 'No device found' },
  };

  const sc = statusConfig[status];
  const StatusIcon = sc.icon;
  const browserTip =
    status === 'denied'
      ? 'Click the lock icon in your browser address bar to allow access.'
      : null;

  return (
    <div className="flex items-center justify-between rounded-xl border border-cockpit-border-subtle bg-cockpit-surface-raised p-4 transition-colors hover:border-cockpit-border">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cockpit-bg">
          <DeviceIcon className="h-5 w-5 text-cockpit-dim" />
        </div>
        <div>
          <p className="text-sm font-semibold text-cockpit-text">{label}</p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <StatusIcon
              className={`h-3.5 w-3.5 shrink-0 ${status === 'checking' ? 'animate-spin' : ''} ${sc.color}`}
            />
            <span className={`text-xs ${sc.color}`}>{sc.text}</span>
          </div>
          {browserTip && (
            <p className="mt-1 text-[10px] text-cockpit-dim max-w-[220px] leading-snug">{browserTip}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {label === 'Camera' && status === 'granted' && onTestCamera && (
          <button
            onClick={onTestCamera}
            className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface px-3 py-1.5 text-xs font-medium text-cockpit-text-muted hover:bg-cockpit-surface-hover hover:text-cockpit-text transition-colors focus-visible:outline-2 focus-visible:outline-primary-500"
          >
            Test Camera
          </button>
        )}
        {(status === 'denied' || status === 'no_device') && (
          <button
            onClick={onRetry}
            className="rounded-lg bg-primary-500/10 px-3 py-1.5 text-xs font-medium text-primary-400 hover:bg-primary-500/20 transition-colors focus-visible:outline-2 focus-visible:outline-primary-500"
          >
            Retry
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Consent Toggle ───────────────────────────────────────────────────────────

function ConsentToggle({
  label,
  description,
  required,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  required: boolean;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const warnRing = required && !checked;

  return (
    <div className="flex items-start justify-between gap-4 py-3.5">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-semibold text-cockpit-text">{label}</span>
          {required ? (
            <span className="inline-flex items-center rounded-full bg-error/10 border border-error/20 px-2 py-0.5 text-[10px] font-semibold text-error uppercase tracking-wider">
              Required
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-cockpit-dim/10 border border-cockpit-dim/20 px-2 py-0.5 text-[10px] font-semibold text-cockpit-dim uppercase tracking-wider">
              Optional
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-cockpit-text-muted leading-relaxed">{description}</p>
      </div>

      <button
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-all duration-200 focus-visible:outline-2 focus-visible:outline-primary-500 ${
          checked
            ? 'bg-primary-600 shadow-md shadow-primary-600/30'
            : warnRing
            ? 'bg-cockpit-border ring-2 ring-warning/60'
            : 'bg-cockpit-border'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

// ─── Camera Test Modal ────────────────────────────────────────────────────────

function CameraTestModal({ onClose }: { onClose: () => void }) {
  const cameraTestRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    navigator.mediaDevices
      .getUserMedia({ video: true })
      .then((s) => {
        stream = s;
        if (cameraTestRef.current) {
          cameraTestRef.current.srcObject = s;
        }
      })
      .catch(() => {});
    return () => {
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="relative mx-4 w-full max-w-xs rounded-2xl border border-cockpit-border bg-cockpit-surface p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-cockpit-text">Camera Preview</h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-cockpit-dim hover:bg-cockpit-surface-raised hover:text-cockpit-text transition-colors focus-visible:outline-2 focus-visible:outline-primary-500"
            aria-label="Close camera test"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-hidden rounded-xl bg-cockpit-bg border border-cockpit-border-subtle">
          <video ref={cameraTestRef} autoPlay playsInline muted className="w-full rounded-xl" />
        </div>
        <p className="mt-3 text-center text-[10px] text-cockpit-dim">Live camera preview — audio muted</p>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function PreInterviewSetup() {
  const navigate = useNavigate();
  const {
    candidateInfo,
    consentSettings,
    devicePermissions,
    parsedJD,
    setCandidateInfo,
    setConsentSettings,
    setDevicePermission,
    setSessionId,
    setInterviewActive,
  } = useSessionStore();

  const [permissionChecked, setPermissionChecked] = useState(false);
  const [showCameraTest, setShowCameraTest] = useState(false);
  const [attemptedBegin, setAttemptedBegin] = useState(false);

  // Pre-fill role from parsed JD
  useEffect(() => {
    if (parsedJD?.jobTitle && !candidateInfo.roleApplyingFor) {
      setCandidateInfo({ roleApplyingFor: parsedJD.jobTitle });
    }
  }, [parsedJD]);

  // Check permissions on mount
  useEffect(() => {
    checkPermissions();
  }, []);

  const checkPermissions = async () => {
    setPermissionChecked(false);
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
      camStream.getTracks().forEach((t) => t.stop());
      setDevicePermission('camera', 'granted');
    } catch (e: unknown) {
      if (e instanceof DOMException && e.name === 'NotAllowedError') {
        setDevicePermission('camera', 'denied');
      } else {
        setDevicePermission('camera', 'no_device');
      }
    }
    try {
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStream.getTracks().forEach((t) => t.stop());
      setDevicePermission('microphone', 'granted');
    } catch (e: unknown) {
      if (e instanceof DOMException && e.name === 'NotAllowedError') {
        setDevicePermission('microphone', 'denied');
      } else {
        setDevicePermission('microphone', 'no_device');
      }
    }
    setPermissionChecked(true);
  };

  const permissionsOk =
    devicePermissions.camera === 'granted' && devicePermissions.microphone === 'granted';

  const consentOk =
    consentSettings.videoRecording &&
    consentSettings.aiAnalysis &&
    consentSettings.consentInteracted;

  const canBegin = permissionsOk && consentOk && candidateInfo.name.trim().length > 0;

  // Chips displayed below disabled Begin button
  const missingChips: string[] = [];
  if (!candidateInfo.name.trim()) missingChips.push('Name required');
  if (!consentSettings.videoRecording) missingChips.push('Recording consent');
  if (!consentSettings.aiAnalysis) missingChips.push('AI consent');
  if (devicePermissions.camera !== 'granted') missingChips.push('Camera');
  if (devicePermissions.microphone !== 'granted') missingChips.push('Microphone');

  const handleBegin = () => {
    setAttemptedBegin(true);
    if (!canBegin) return;
    const id = `session-${Date.now()}`;
    setSessionId(id);
    setInterviewActive(true);
    navigate(`/interview/${id}`);
  };

  return (
    <div className="min-h-screen bg-cockpit-bg">
      <div className="mx-auto max-w-2xl px-4 py-8">

        {/* Back Link */}
        <button
          onClick={() => navigate('/jd-upload')}
          className="mb-6 inline-flex items-center gap-1.5 text-sm text-cockpit-text-muted hover:text-cockpit-text transition-colors focus-visible:outline-2 focus-visible:outline-primary-500 rounded"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Job Details
        </button>

        {/* Page title */}
        <div className="mb-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-cockpit-label">Step 2 of 3</p>
          <h1 className="mt-1 text-2xl font-bold text-cockpit-text">Interview Setup</h1>
          <p className="mt-1 text-sm text-cockpit-text-muted">
            Configure candidate info, consent, and device permissions before beginning.
          </p>
        </div>

        {/* Step progress indicator */}
        <div className="mt-6">
          <StepProgress />
        </div>

        {/* ── Candidate Info card ───────────────────────────────────────── */}
        <section className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-6">
          <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-cockpit-label">
            Candidate Information
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="candidate-name"
              label="Full Name *"
              placeholder="e.g. Jane Smith"
              value={candidateInfo.name}
              onChange={(e) => {
                setCandidateInfo({ name: e.target.value });
              }}
              error={attemptedBegin && !candidateInfo.name.trim() ? 'Candidate name is required' : undefined}
            />
            <Input
              id="candidate-role"
              label="Role Applying For"
              placeholder="Auto-filled from JD"
              value={candidateInfo.roleApplyingFor}
              onChange={(e) => setCandidateInfo({ roleApplyingFor: e.target.value })}
            />
          </div>
        </section>

        {/* ── Consent section ───────────────────────────────────────────── */}
        <section className="mt-4 rounded-xl border border-primary-500/15 bg-cockpit-surface-raised p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-500/10">
              <ShieldCheck className="h-5 w-5 text-primary-400" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-cockpit-text">Candidate Consent</h2>
              <p className="text-xs text-cockpit-text-muted">Required consents must be enabled before starting</p>
            </div>
          </div>

          <div className="divide-y divide-cockpit-border-subtle">
            <ConsentToggle
              label="Consent to Recording"
              description="Session audio and video will be recorded for review"
              required
              checked={consentSettings.videoRecording}
              onChange={(checked) =>
                setConsentSettings({ videoRecording: checked, consentInteracted: true })
              }
            />
            <ConsentToggle
              label="Consent to AI Transcript Analysis"
              description="Spoken responses will be processed by AI for metrics"
              required
              checked={consentSettings.aiAnalysis}
              onChange={(checked) =>
                setConsentSettings({ aiAnalysis: checked, consentInteracted: true })
              }
            />
            <ConsentToggle
              label="Consent to Visual Analysis"
              description="Facial expressions and engagement signals will be analysed"
              required={false}
              checked={consentSettings.visualAnalysis}
              onChange={(checked) =>
                setConsentSettings({ visualAnalysis: checked, consentInteracted: true })
              }
            />
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-lg border border-warning/20 bg-warning/5 px-3 py-2.5">
            <span className="text-sm leading-snug">⚠</span>
            <p className="text-xs text-warning/90 leading-relaxed">
              Please obtain verbal confirmation from the candidate before enabling these settings
            </p>
          </div>
        </section>

        {/* ── Device Permissions card ───────────────────────────────────── */}
        <section className="mt-4 rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-cockpit-label">
              Device Permissions
            </h2>
            {!permissionChecked && (
              <div className="flex items-center gap-1.5 text-xs text-cockpit-text-muted">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary-400" />
                Checking...
              </div>
            )}
          </div>
          <div className="space-y-3">
            <PermissionRow
              label="Camera"
              status={devicePermissions.camera}
              onRetry={checkPermissions}
              onTestCamera={() => setShowCameraTest(true)}
            />
            <PermissionRow
              label="Microphone"
              status={devicePermissions.microphone}
              onRetry={checkPermissions}
            />
          </div>
        </section>

        {/* ── Begin Interview ───────────────────────────────────────────── */}
        <div className="mt-6">
          <Button
            onClick={handleBegin}
            disabled={!canBegin}
            className="w-full py-3 text-base"
          >
            Begin Interview
          </Button>

          {!canBegin && missingChips.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs text-cockpit-dim">Waiting for:</span>
              {missingChips.map((c) => (
                <Chip key={c} label={c} variant="warning" />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Camera Test Modal */}
      {showCameraTest && <CameraTestModal onClose={() => setShowCameraTest(false)} />}
    </div>
  );
}
