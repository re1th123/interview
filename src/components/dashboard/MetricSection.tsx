import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface Props {
  label: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  /** Unique key for localStorage persistence. Auto-derived from label if omitted. */
  storageKey?: string;
}

export default function MetricSection({
  label,
  icon,
  children,
  collapsible = false,
  defaultCollapsed = false,
  storageKey,
}: Props) {
  const lsKey = storageKey ?? `ms-${label.toLowerCase().replace(/\s+/g, '-')}`;

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (!collapsible) return false;
    try {
      const stored = localStorage.getItem(lsKey);
      if (stored !== null) return stored === 'true';
    } catch {
      // localStorage unavailable (e.g., sandboxed iframe)
    }
    return defaultCollapsed;
  });

  const toggle = () => {
    if (!collapsible) return;
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(lsKey, String(next));
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-2">
      {/* Section header */}
      <div
        className={`flex items-center gap-2 ${collapsible ? 'cursor-pointer select-none' : ''}`}
        onClick={collapsible ? toggle : undefined}
        role={collapsible ? 'button' : undefined}
        aria-expanded={collapsible ? !collapsed : undefined}
        tabIndex={collapsible ? 0 : undefined}
        onKeyDown={collapsible ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } } : undefined}
      >
        {icon && (
          <span className="flex shrink-0 items-center text-cockpit-dim">{icon}</span>
        )}
        <span className="flex-1 text-[10px] font-semibold tracking-widest uppercase text-cockpit-label">
          {label}
        </span>
        {collapsible && (
          <ChevronDown
            className={`h-3 w-3 shrink-0 text-cockpit-dim transition-transform duration-200 ${
              collapsed ? '' : 'rotate-180'
            }`}
          />
        )}
      </div>

      {/* Separator */}
      <div className="h-px bg-cockpit-border-subtle" />

      {/* Content */}
      {!collapsed && <div className="space-y-3">{children}</div>}
    </div>
  );
}
