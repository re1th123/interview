import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div className="rounded-lg border border-error/30 bg-error/5 p-4 text-sm text-error">
          <p className="font-medium">Something went wrong in this section</p>
          <p className="mt-1 text-error/70">{this.state.error?.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}
