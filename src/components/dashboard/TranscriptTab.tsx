import { useRef, useEffect, useState, useMemo } from 'react';
import { ArrowDown } from 'lucide-react';
import type { TranscriptEntry } from '../../types';

interface Props {
  entries: TranscriptEntry[];
  interimEntry: TranscriptEntry | null;
  autoScroll: boolean;
  onSetAutoScroll: (v: boolean) => void;
}

type SpeakerFilter = 'all' | 'interviewer' | 'candidate';

export default function TranscriptTab({ entries, interimEntry, autoScroll, onSetAutoScroll }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [speakerFilter, setSpeakerFilter] = useState<SpeakerFilter>('all');

  // ── Auto-scroll ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (!autoScroll || !scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [entries, interimEntry, autoScroll]);

  const handleScroll = () => {
    if (!scrollRef.current) return;
    const el = scrollRef.current;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 30;
    if (!atBottom && autoScroll) onSetAutoScroll(false);
  };

  // ── Filtered entries ──────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    if (speakerFilter === 'all') return entries;
    return entries.filter((e) => e.speaker === speakerFilter);
  }, [entries, speakerFilter]);

  // ── Stats ─────────────────────────────────────────────────────────────────
  const candidateWords = entries
    .filter((e) => e.speaker === 'candidate')
    .reduce((sum, e) => sum + e.text.split(' ').filter(Boolean).length, 0);
  const interviewerWords = entries
    .filter((e) => e.speaker === 'interviewer')
    .reduce((sum, e) => sum + e.text.split(' ').filter(Boolean).length, 0);

  return (
    <div className="flex flex-col h-full">
      {/* Stats + Speaker filter row */}
      <div className="border-b border-cockpit-border-subtle px-4 py-2 shrink-0">
        {/* Stats row */}
        {entries.length > 0 && (
          <div className="flex gap-4 mb-2 text-[10px] text-cockpit-dim font-mono">
            <span>{entries.length} entries</span>
            <span>·</span>
            <span className="text-secondary-400">{candidateWords} candidate words</span>
            <span>·</span>
            <span className="text-primary-400">{interviewerWords} interviewer words</span>
          </div>
        )}
        {/* Speaker filter */}
        <div className="flex gap-1">
          {(['all', 'interviewer', 'candidate'] as SpeakerFilter[]).map((f) => (
            <button
              key={f}
              onClick={() => setSpeakerFilter(f)}
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors capitalize ${
                speakerFilter === f
                  ? 'bg-cockpit-surface-raised text-cockpit-text'
                  : 'text-cockpit-dim hover:text-cockpit-text-muted'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Transcript scroll area */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 py-2"
        role="log"
        aria-label="Session transcript"
        onScroll={handleScroll}
      >
        {entries.length === 0 && !interimEntry ? (
          <p className="py-4 text-xs italic text-cockpit-dim">Listening for speech...</p>
        ) : (
          <>
            {filtered.map((entry) => (
              <div key={entry.id} className="flex gap-2 py-1 text-xs group">
                <span className="shrink-0 font-mono tabular-nums text-cockpit-dim w-14">
                  {entry.timestamp}
                </span>
                <span
                  className={`shrink-0 font-semibold w-20 ${
                    entry.speaker === 'interviewer' ? 'text-primary-400' : 'text-secondary-400'
                  }`}
                >
                  {entry.speaker === 'interviewer' ? 'Interviewer' : 'Candidate'}:
                </span>
                <span className="min-w-0 text-cockpit-text-muted leading-relaxed">{entry.text}</span>
              </div>
            ))}

            {/* Interim / in-progress entry */}
            {interimEntry && speakerFilter !== 'interviewer' && (
              <div className="flex gap-2 py-1 text-xs italic text-cockpit-dim">
                <span className="shrink-0 font-mono tabular-nums w-14">{interimEntry.timestamp}</span>
                <span className="shrink-0 font-semibold w-20 text-cockpit-dim">Candidate:</span>
                <span className="min-w-0 leading-relaxed">{interimEntry.text}</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Jump to live — floating bottom-right style */}
      {!autoScroll && entries.length > 0 && (
        <div className="border-t border-cockpit-border-subtle px-4 py-2 shrink-0 flex justify-end">
          <button
            onClick={() => onSetAutoScroll(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary-500/10 border border-primary-500/20 px-3 py-1.5 text-xs font-medium text-primary-400 hover:bg-primary-500/20 transition-colors focus-visible:outline-2 focus-visible:outline-primary-500"
            aria-label="Jump to live transcript"
          >
            <ArrowDown className="h-3 w-3" />
            Jump to live
          </button>
        </div>
      )}
    </div>
  );
}
