import { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export default function DemoModeBanner() {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  return (
    <div className="relative bg-warning/10 border-b border-warning/20">
      <div className="mx-auto flex max-w-screen-2xl items-center gap-2 px-4 py-2 text-sm text-warning">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span className="font-medium">Demo Mode</span>
        <span className="text-warning/80">
          — Live analysis is not active. All metrics shown are mock data for demonstration purposes.
        </span>
        <button
          onClick={() => setDismissed(true)}
          className="ml-auto shrink-0 rounded p-0.5 text-warning hover:bg-warning/10 focus-visible:outline-2 focus-visible:outline-primary-500"
          aria-label="Dismiss demo banner"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
