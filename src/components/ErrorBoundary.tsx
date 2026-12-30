import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  scopeLabel?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'An unexpected rendering error occurred.'
    };
  }

  componentDidCatch(_error: unknown): void {
    // Intentionally silent in console to keep production clean; UI fallback displays context.
  }

  private handleRecover = (): void => {
    this.setState({ hasError: false, message: '' });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50/90 p-5 text-slate-900 shadow-sm"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-rose-900">
                {this.props.scopeLabel
                  ? `${this.props.scopeLabel} encountered a display issue`
                  : 'Something went wrong while displaying this view'}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-rose-800/90">
                {this.state.message || 'Your saved work is still intact in local storage.'}
              </p>
              <button
                type="button"
                onClick={this.handleRecover}
                className="touch-target mt-3 inline-flex items-center gap-2 rounded-lg border border-rose-300 bg-white px-3.5 py-2 text-xs font-medium text-rose-700 transition hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-500"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Recover View
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
