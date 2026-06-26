import { useState, type ReactNode } from 'react';
import { ChevronDown, Info, Clock } from 'lucide-react';

interface Props {
  title: string;
  tooltip?: string;
  defaultOpen?: boolean;
  children: ReactNode;
  disabled?: boolean;
  disabledMessage?: string;
  lastUpdated?: string | null;
  loading?: boolean;
  className?: string;
}

export default function AccordionSection({
  title,
  tooltip,
  defaultOpen = true,
  children,
  disabled = false,
  disabledMessage,
  lastUpdated,
  loading = false,
  className = '',
}: Props) {
  const [open, setOpen] = useState(defaultOpen || disabled);

  return (
    <div
      className={`relative rounded-xl border border-surface-200 bg-white ${
        disabled ? 'overflow-hidden' : ''
      } ${className}`}
    >
      <button
        onClick={() => !disabled && setOpen(!open)}
        className="flex w-full items-center justify-between px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-primary-500"
        aria-expanded={open}
        disabled={disabled}
      >
        <div className="flex items-center gap-2">
          <span className={`text-sm font-semibold ${disabled ? 'text-surface-400' : 'text-surface-800'}`}>
            {title}
          </span>
          {tooltip && (
            <span className="group relative" tabIndex={disabled ? -1 : 0}>
              <Info className="h-3.5 w-3.5 text-surface-400" aria-label={tooltip} />
              <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 w-48 whitespace-normal rounded-lg bg-surface-800 px-3 py-2 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                {tooltip}
              </span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {lastUpdated && !disabled && (
            <span className="flex items-center gap-1 text-[10px] text-surface-400" aria-label={`Last updated ${lastUpdated}`}>
              <Clock className="h-3 w-3" /> {lastUpdated}
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 text-surface-400 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </div>
      </button>

      {open && (
        <div className="border-t border-surface-100 px-4 py-3">
          {disabled && disabledMessage ? (
            <div className="flex flex-col items-center justify-center py-6 text-center">
              <div className="mb-2 rounded-lg bg-surface-100 p-3">
                <div className="mx-auto h-8 w-8 rounded-full bg-surface-200" />
              </div>
              <p className="text-sm italic text-surface-400">{disabledMessage}</p>
            </div>
          ) : loading ? (
            <div className="space-y-2 py-2">
              <div className="h-4 w-3/4 animate-pulse rounded bg-surface-200" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-surface-200" />
              <div className="h-4 w-2/3 animate-pulse rounded bg-surface-200" />
            </div>
          ) : (
            children
          )}
        </div>
      )}

      {disabled && !open && disabledMessage && (
        <div className="border-t border-surface-100 px-4 py-6">
          <p className="text-center text-sm italic text-surface-400">{disabledMessage}</p>
        </div>
      )}

      {disabled && <div className="pointer-events-none absolute inset-0 rounded-xl bg-surface-100/40 grayscale" />}
    </div>
  );
}
