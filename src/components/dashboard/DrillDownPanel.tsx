import { useEffect } from 'react';
import { X } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

/**
 * Slide-in detail panel that renders over the tab content area.
 * Must be placed inside a `relative overflow-hidden` container so the
 * absolute positioning is bounded to the dashboard column, not the viewport.
 */
export default function DrillDownPanel({ open, onClose, title, subtitle, children }: Props) {
  // ESC key dismissal
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      {/* Semi-transparent backdrop — clicking closes the panel */}
      <div
        className="absolute inset-0 z-10 bg-cockpit-bg/50"
        onClick={onClose}
        aria-hidden="true"
        style={{ backdropFilter: 'blur(1px)' }}
      />

      {/* Slide-over panel */}
      <div
        className="drill-down-panel absolute inset-y-0 right-0 z-20 flex w-72 flex-col border-l border-cockpit-border bg-cockpit-surface shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-cockpit-border-subtle px-4 py-3">
          <div className="min-w-0">
            <h3 className="text-[13px] font-semibold leading-snug text-cockpit-text">{title}</h3>
            {subtitle && (
              <p className="mt-0.5 text-[11px] text-cockpit-dim">{subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="mt-0.5 shrink-0 rounded p-1 text-cockpit-dim hover:bg-cockpit-surface-raised hover:text-cockpit-text transition-colors focus-visible:outline-2 focus-visible:outline-primary-500"
            aria-label="Close detail panel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 text-[12px] text-cockpit-text-muted">
          {children}
        </div>
      </div>
    </>
  );
}
