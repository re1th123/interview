import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Video,
  Mic,
  CheckCircle,
  XCircle,
  Loader2,
  AlertCircle,
  ArrowLeft,
  Info,
  Shield,
} from 'lucide-react';
import { usePracticeStore } from '../stores/practiceStore';
import type { PermissionStatus } from '../types';

function PermissionIndicator({ label, status, onRetry }: { label: string; status: PermissionStatus; onRetry: () => void }) {
  const config: Record<PermissionStatus, { icon: typeof CheckCircle; color: string; text: string }> = {
    checking: { icon: Loader2, color: 'text-secondary-400', text: 'Checking...' },
    granted: { icon: CheckCircle, color: 'text-success', text: 'Granted' },
    denied: { icon: XCircle, color: 'text-error', text: 'Denied' },
    no_device: { icon: AlertCircle, color: 'text-warning', text: 'No device found' },
  };
  const c = config[status];
  const Icon = c.icon;

  return (
    <div className="flex items-center justify-between rounded-lg border border-cockpit-border-subtle bg-cockpit-surface-raised p-3">
      <div className="flex items-center gap-3">
        {label === 'Camera' ? <Video className="h-5 w-5 text-cockpit-dim" /> : <Mic className="h-5 w-5 text-cockpit-dim" />}
        <div>
          <span className="text-sm font-medium text-cockpit-text">{label}</span>
          <div className="flex items-center gap-1.5">
            <Icon className={`h-4 w-4 ${status === 'checking' ? 'animate-spin' : ''} ${c.color}`} />
            <span className={`text-sm ${c.color}`}>{c.text}</span>
          </div>
        </div>
      </div>
      {(status === 'denied' || status === 'no_device') && (
        <div className="flex flex-col items-end gap-1">
          <button onClick={onRetry} className="rounded-lg bg-secondary-500/10 px-3 py-1.5 text-xs font-medium text-secondary-400 hover:bg-secondary-500/20 focus-visible:outline-2 focus-visible:outline-secondary-500">
            Retry
          </button>
          {status === 'denied' && (
            <span className="text-[10px] text-cockpit-dim">Enable in browser settings</span>
          )}
        </div>
      )}
    </div>
  );
}

export default function PracticeConsent() {
  const navigate = useNavigate();
  const { activePractice, setConsentSettings } = usePracticeStore();

  const [candidateName, setCandidateName] = useState('');
  const [devicePermissions, setDevicePermissions] = useState<{ camera: PermissionStatus; microphone: PermissionStatus }>({
    camera: 'checking',
    microphone: 'checking',
  });
  const [permissionChecked, setPermissionChecked] = useState(false);

  useEffect(() => {
    checkPermissions();
  }, []);

  const checkPermissions = async () => {
    setPermissionChecked(false);
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
      camStream.getTracks().forEach((t) => t.stop());
      setDevicePermissions(prev => ({ ...prev, camera: 'granted' }));
    } catch {
      setDevicePermissions(prev => ({ ...prev, camera: 'denied' }));
    }
    try {
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStream.getTracks().forEach((t) => t.stop());
      setDevicePermissions(prev => ({ ...prev, microphone: 'granted' }));
    } catch {
      setDevicePermissions(prev => ({ ...prev, microphone: 'denied' }));
    }
    setPermissionChecked(true);
  };

  const permissionsOk =
    devicePermissions.camera === 'granted' &&
    devicePermissions.microphone === 'granted';

  const consentOk =
    activePractice.consentSettings.videoRecording &&
    activePractice.consentSettings.aiAnalysis &&
    activePractice.consentSettings.consentInteracted;

  const canBegin = permissionsOk && consentOk && candidateName.trim().length > 0;

  const handleBegin = () => {
    if (!canBegin) return;
    // Set candidate name in storage
    localStorage.setItem('candidate_practice_name', candidateName.trim());
    navigate('/practice/session');
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 text-cockpit-text">
      <button
        onClick={() => navigate('/practice/review-questions')}
        className="mb-4 inline-flex items-center gap-1 text-sm text-cockpit-text-muted hover:text-cockpit-text"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Question Review
      </button>

      <div className="rounded-xl border border-secondary-500/20 bg-secondary-500/5 p-4 mb-6 flex gap-3">
        <Shield className="h-6 w-6 text-secondary-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-secondary-300 block mb-0.5">Privacy Guarantee</span>
          <p className="text-xs text-secondary-400/90 leading-relaxed">
            Your practice data is 100% private. It is stored on your device only and used to calculate coaching scores for your benefit. **No employer can ever access this data.**
          </p>
        </div>
      </div>

      <h1 className="text-2xl font-bold">Self-Practice Setup & Consent</h1>
      <p className="mt-1 text-sm text-cockpit-text-muted">
        Configure your details, grant mic/camera permissions, and consent to analyzing your own practice performance.
      </p>

      {/* Candidate Name */}
      <section className="mt-6 rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-6">
        <h2 className="text-lg font-semibold mb-2">Practice Profile</h2>
        <div>
          <label className="text-xs font-semibold uppercase tracking-wider text-cockpit-label">
            Your Name / Nickname <span className="text-error">*</span>
          </label>
          <input
            type="text"
            value={candidateName}
            onChange={(e) => setCandidateName(e.target.value)}
            placeholder="e.g. Practicing Candidate"
            className="mt-1 w-full rounded-lg border border-cockpit-border-subtle bg-cockpit-bg px-3 py-2 text-sm focus:border-secondary-500 focus:outline-none focus:ring-1 focus:ring-secondary-500"
          />
        </div>
      </section>

      {/* Consent options */}
      <section className="mt-6 rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-6">
        <h2 className="text-lg font-semibold mb-1">Your Practice Consents</h2>
        <p className="text-xs text-cockpit-dim mb-4">
          Because this is a self-directed practice session, you are choosing to capture and analyze your own performance metrics.
        </p>
        <div className="space-y-4">
          <ConsentToggle
            label="I consent to video and audio recording of my practice session for my own review"
            required
            checked={activePractice.consentSettings.videoRecording}
            onChange={(checked) => setConsentSettings({ videoRecording: checked, consentInteracted: true })}
          />
          <ConsentToggle
            label="I consent to AI-based analysis of my transcript, speech pattern, and STAR structure to generate scoring and coaching insights"
            required
            checked={activePractice.consentSettings.aiAnalysis}
            onChange={(checked) => setConsentSettings({ aiAnalysis: checked, consentInteracted: true })}
          />
          <ConsentToggle
            label="I consent to visual/facial tracking to analyze my eye contact and engagement level (Optional, client-side only)"
            required={false}
            checked={activePractice.consentSettings.visualAnalysis}
            onChange={(checked) => setConsentSettings({ visualAnalysis: checked, consentInteracted: true })}
            tooltip="Highly recommended for practicing interview posture and eye contact. Processes locally on your device using client-side MediaPipe models."
          />
        </div>

        <div className="mt-4 border-t border-cockpit-border-subtle pt-4 text-[11px] text-cockpit-dim">
          <strong>Retention Policy:</strong> Completed practice sessions are saved on your account for a default period of 30 days. You can choose to purge or clear your entire practice session logs at any time.
        </div>
      </section>

      {/* Device Permissions */}
      <section className="mt-6 rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-6">
        <h2 className="text-lg font-semibold mb-2">Device Permissions</h2>
        <p className="text-xs text-cockpit-dim mb-4">Camera and microphone must be enabled in order to start speaking to the screen.</p>
        <div className="space-y-3">
          <PermissionIndicator label="Camera" status={devicePermissions.camera} onRetry={checkPermissions} />
          <PermissionIndicator label="Microphone" status={devicePermissions.microphone} onRetry={checkPermissions} />
        </div>
        {!permissionsOk && permissionChecked && (
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-warning/10 p-3 text-xs text-warning" role="alert">
            <AlertCircle className="h-4 w-4 shrink-0" />
            Please enable browser camera and microphone permissions to start.
          </div>
        )}
      </section>

      {/* Start Practice Session */}
      <div className="mt-8 flex flex-col items-end gap-2">
        <button
          onClick={handleBegin}
          disabled={!canBegin}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-secondary-600 to-success px-8 py-3 text-base font-semibold text-white shadow-lg shadow-secondary-600/25 transition-all hover:from-secondary-700 hover:to-success/90 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-600"
        >
          Begin Practice Session
        </button>
        {!canBegin && (
          <p className="text-xs text-cockpit-dim">
            {!candidateName.trim() && 'Please input your name. '}
            {!consentOk && 'Confirm required practice consents. '}
            {!permissionsOk && 'Authorize camera and microphone usage.'}
          </p>
        )}
      </div>

      <footer className="mt-12 text-center text-xs text-cockpit-dim border-t border-cockpit-border-subtle pt-4">
        Your practice session data is 100% private. No employer can ever access this.
      </footer>
    </div>
  );
}

function ConsentToggle({
  label,
  required,
  checked,
  onChange,
  tooltip,
}: {
  label: string;
  required: boolean;
  checked: boolean;
  onChange: (checked: boolean) => void;
  tooltip?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-cockpit-text leading-relaxed">{label}</span>
          {required && <span className="text-xs font-semibold text-error shrink-0">Required</span>}
          {tooltip && (
            <span className="group relative" tabIndex={0}>
              <Info className="h-4 w-4 text-cockpit-dim cursor-help" />
              <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 w-64 whitespace-normal rounded-lg bg-cockpit-surface-raised border border-cockpit-border px-3 py-2 text-[11px] text-cockpit-text opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                {tooltip}
              </span>
            </span>
          )}
        </div>
      </div>
      <button
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-secondary-500 cursor-pointer ${
          checked ? 'bg-secondary-600' : 'bg-cockpit-border-subtle'
        }`}
      >
        <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : 'translate-x-0'}`} />
      </button>
    </div>
  );
}
