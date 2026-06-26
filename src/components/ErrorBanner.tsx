import { AlertCircle } from 'lucide-react';

interface Props {
  message: string;
  onRetry?: () => void;
}

export default function ErrorBanner({ message, onRetry }: Props) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-error/30 bg-error/5 px-4 py-3 text-sm text-error" role="alert">
      <AlertCircle className="h-4 w-4 shrink-0" />
      <span className="flex-1">{message}</span>
      {onRetry && (
        <button
          onClick={onRetry}
          className="rounded-md bg-error/10 px-3 py-1 text-xs font-medium text-error hover:bg-error/20 focus-visible:outline-2 focus-visible:outline-error"
        >
          Retry
        </button>
      )}
    </div>
  );
}
