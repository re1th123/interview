import { useRef, useEffect, useState } from 'react';
import { LineChart, Target, Mic, Eye, BarChart3, FileText, AlertTriangle, Code2 } from 'lucide-react';

export type DashboardTab = 'jd' | 'linguistic' | 'vocal' | 'visual' | 'composite' | 'alerts' | 'transcript' | 'coding';

interface Props {
  activeTab: DashboardTab;
  onChange: (tab: DashboardTab) => void;
  alertCount: number;
  transcriptCount: number;
  codingActive?: boolean;
  /**
   * ISO timestamps of last update per tab domain.
   * When a domain updated within the last 10 s, its tab shows a pulsing dot.
   */
  lastUpdatedMap?: Partial<Record<DashboardTab, string | null>>;
}

const BASE_TABS: { id: DashboardTab; label: string; icon: typeof LineChart }[] = [
  { id: 'jd', label: 'JD-Fit', icon: Target },
  { id: 'linguistic', label: 'Linguistic', icon: LineChart },
  { id: 'vocal', label: 'Vocal', icon: Mic },
  { id: 'visual', label: 'Visual', icon: Eye },
  { id: 'composite', label: 'Quotients', icon: BarChart3 },
  { id: 'alerts', label: 'Alerts', icon: AlertTriangle },
  { id: 'transcript', label: 'Transcript', icon: FileText },
];

const RECENCY_MS = 10_000;

/** Returns true if the ISO timestamp string is within the last `thresholdMs` milliseconds. */
function isRecent(ts: string | null | undefined, thresholdMs = RECENCY_MS): boolean {
  if (!ts) return false;
  const parsed = new Date(ts);
  if (isNaN(parsed.getTime())) return false;
  return Date.now() - parsed.getTime() < thresholdMs;
}

/** Track which tabs had a recent update, persisting the "live" dot for RECENCY_MS. */
function useRecentDomains(lastUpdatedMap: Partial<Record<DashboardTab, string | null>> | undefined) {
  const [recentTabs, setRecentTabs] = useState<Set<DashboardTab>>(new Set());
  const prevMap = useRef<typeof lastUpdatedMap>({});

  useEffect(() => {
    if (!lastUpdatedMap) return;
    const changed: DashboardTab[] = [];
    for (const tab of Object.keys(lastUpdatedMap) as DashboardTab[]) {
      if (lastUpdatedMap[tab] && lastUpdatedMap[tab] !== prevMap.current?.[tab] && isRecent(lastUpdatedMap[tab])) {
        changed.push(tab);
      }
    }
    prevMap.current = lastUpdatedMap;
    if (changed.length === 0) return;

    setRecentTabs((prev) => {
      const next = new Set(prev);
      changed.forEach((t) => next.add(t));
      return next;
    });

    // Remove the dot after RECENCY_MS
    const timers = changed.map((t) =>
      setTimeout(() => {
        setRecentTabs((prev) => {
          const next = new Set(prev);
          next.delete(t);
          return next;
        });
      }, RECENCY_MS),
    );
    return () => timers.forEach(clearTimeout);
  }, [lastUpdatedMap]);

  return recentTabs;
}

export default function DashboardTabs({
  activeTab,
  onChange,
  alertCount,
  transcriptCount,
  codingActive = false,
  lastUpdatedMap,
}: Props) {
  const tabs = codingActive
    ? [...BASE_TABS, { id: 'coding' as DashboardTab, label: 'Coding', icon: Code2 }]
    : BASE_TABS;

  const recentTabs = useRecentDomains(lastUpdatedMap);

  return (
    <div className="flex border-b border-cockpit-border-subtle overflow-x-auto" role="tablist">
      {tabs.map((t) => {
        const Icon = t.icon;
        const isActive = activeTab === t.id;
        const isLive = recentTabs.has(t.id);

        return (
          <button
            key={t.id}
            onClick={() => onChange(t.id)}
            className={`relative flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-inset ${
              isActive
                ? 'text-cockpit-text bg-cockpit-surface-raised'
                : t.id === 'coding'
                ? 'text-primary-400/70 hover:text-primary-400 hover:bg-cockpit-surface-hover'
                : 'text-cockpit-dim hover:text-cockpit-text-muted hover:bg-cockpit-surface-hover'
            }`}
            aria-selected={isActive}
            role="tab"
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">{t.label}</span>

            {/* Alerts badge */}
            {t.id === 'alerts' && alertCount > 0 && (
              <span className="inline-flex items-center justify-center rounded-full bg-error/15 text-error text-[10px] font-semibold px-1.5 py-0.5 min-w-[18px] font-mono">
                {alertCount}
              </span>
            )}

            {/* Transcript count badge */}
            {t.id === 'transcript' && transcriptCount > 0 && (
              <span className="inline-flex items-center justify-center rounded-full bg-cockpit-surface-raised text-cockpit-dim text-[10px] font-semibold px-1.5 py-0.5 min-w-[18px] font-mono">
                {transcriptCount}
              </span>
            )}

            {/* Coding active pulse */}
            {t.id === 'coding' && codingActive && (
              <span className="h-1.5 w-1.5 rounded-full bg-primary-400 animate-pulse" />
            )}

            {/* Live activity dot — appears when domain updated recently */}
            {isLive && t.id !== 'alerts' && t.id !== 'transcript' && t.id !== 'coding' && (
              <span className="domain-dot-live h-1.5 w-1.5 shrink-0 rounded-full bg-secondary-400" aria-hidden="true" />
            )}

            {/* Active tab underline bar */}
            {isActive && (
              <span className="tab-active-bar absolute bottom-0 left-0 right-0 h-[2px] rounded-full bg-primary-400" />
            )}
          </button>
        );
      })}
    </div>
  );
}
