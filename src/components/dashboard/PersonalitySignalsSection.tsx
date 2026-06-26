import React from 'react';
import { HelpCircle, AlertCircle, Info } from 'lucide-react';
import type { PersonalitySignals, PersonalitySignal } from '../../types';

interface Props {
  data: PersonalitySignals;
}

export default function PersonalitySignalsSection({ data }: Props) {
  const { signals, interpretation, answerCount } = data;

  // Show gathering state if under 2 answers
  if (answerCount < 2) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center bg-cockpit-surface rounded-lg border border-cockpit-border-subtle p-6">
        <div className="mb-3 h-8 w-8 animate-pulse rounded-full bg-cockpit-surface-raised" />
        <p className="text-sm font-medium text-cockpit-text">Gathering Language Personality Signals...</p>
        <p className="mt-1 text-xs text-cockpit-dim">Need at least 2 completed answers before signals appear.</p>
      </div>
    );
  }

  // Check if all signals are null
  const allNull = signals.every((s) => s.value === null);
  if (signals.length === 0 || allNull) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center bg-cockpit-surface rounded-lg border border-cockpit-border-subtle p-6">
        <p className="text-sm italic text-cockpit-dim">Insufficient data for Language Personality Signals</p>
        <p className="mt-1 text-xs text-cockpit-dim">More transcript and vocal data are needed to analyze communication patterns.</p>
      </div>
    );
  }

  // Check if interviewer has not used question tagging (probing vs conversational)
  // We can warn the user that Composure & Stability segmented filler rate is unsegmented
  const hasUsedTagging = signals.some((s) => s.contributingInputs.includes('isProbing') || s.contributingInputs.includes('segmentedFillerRate'));

  return (
    <div className="mt-6 rounded-lg border border-cockpit-border-subtle bg-cockpit-surface p-4 space-y-5">
      {/* Header with Persistent Framing Disclaimer */}
      <div>
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-cockpit-label">
            Language Personality Signals (OCEAN-Adjacent)
          </h3>
          <div className="group relative">
            <HelpCircle className="h-3.5 w-3.5 text-cockpit-dim cursor-help" />
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden w-64 rounded-lg bg-cockpit-surface-raised border border-cockpit-border-subtle px-2 py-1.5 text-[10px] text-cockpit-text shadow-xl group-hover:block z-10">
              Heuristic observations of communication style and language patterns in this specific interview. This is not a stable personality profile.
            </div>
          </div>
        </div>
        
        {/* Persistent explicit framing disclaimer banner */}
        <div className="mt-2 rounded bg-warning-500/10 border border-warning-500/20 px-3 py-2 text-[10px] leading-relaxed text-warning-400">
          <div className="flex gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-warning-400 mt-0.5" />
            <div>
              <span className="font-semibold uppercase text-[9px] tracking-wider block mb-0.5">Ethical Compliance Banner</span>
              These metrics reflect communication pattern observations in this specific interview only. 
              This is <strong>NOT</strong> a stable personality assessment or validated psychometric OCEAN profile. 
              These signals are excluded from the Overall Fit Score and should not be used as hiring decision scorecards.
            </div>
          </div>
        </div>
      </div>

      {/* Horizontal Trait Bars */}
      <div className="space-y-4">
        {signals.map((signal) => {
          const isAvailable = signal.value !== null;
          const barPercent = isAvailable ? signal.value : 0;
          
          return (
            <div key={signal.key} className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-cockpit-text">{signal.label}</span>
                <span className={`px-1.5 py-0.2 rounded text-[9px] font-medium uppercase tracking-wider ${
                  !isAvailable 
                    ? 'bg-cockpit-surface-raised text-cockpit-dim' 
                    : signal.color === 'green' 
                      ? 'bg-secondary-500/10 text-secondary-400' 
                      : signal.color === 'amber' 
                        ? 'bg-warning-500/10 text-warning-400' 
                        : 'bg-cockpit-surface-raised text-cockpit-dim'
                }`}>
                  {isAvailable ? signal.band : 'No Data'}
                </span>
              </div>

              {/* Trait progress bar */}
              <div className="h-2 w-full rounded-full bg-cockpit-surface-raised overflow-hidden">
                <div 
                  className={`h-full transition-all duration-500 ${
                    !isAvailable 
                      ? 'bg-cockpit-dim' 
                      : signal.color === 'green' 
                        ? 'bg-secondary-400' 
                        : signal.color === 'amber' 
                          ? 'bg-warning-400' 
                          : 'bg-cockpit-dim'
                  }`}
                  style={{ width: `${barPercent}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[9px] text-cockpit-dim">
                <span>{signal.description}</span>
                <span className="italic">
                  *Interview-only patterns
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Warning if tagging not used */}
      {!hasUsedTagging && (
        <div className="flex items-center gap-1.5 rounded bg-cockpit-surface-raised border border-cockpit-border-subtle p-2 text-[9px] text-cockpit-dim">
          <Info className="h-3 w-3 shrink-0 text-cockpit-dim" />
          <span>Note: Segmented filler rate falls back to unsegmented rate. Enable question tagging (Skill-Probing vs Conversational) in the Live Transcript section to view segmented composure signals.</span>
        </div>
      )}

      {/* Combined Interpretation Paragraph */}
      {interpretation && (
        <div className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface-raised p-3">
          <h4 className="text-[10px] font-semibold uppercase tracking-wider text-cockpit-label mb-1">
            Communication Style Summary
          </h4>
          <p className="text-[10px] leading-relaxed text-cockpit-text-muted italic">
            "{interpretation}"
          </p>
        </div>
      )}
    </div>
  );
}
