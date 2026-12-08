import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import type { FirestoreErrorInfo } from '../lib/firebase';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  detail: string | null;
}

function parseErrorMessage(error: Error): { message: string; detail: string | null } {
  try {
    const parsed = JSON.parse(error.message) as Partial<FirestoreErrorInfo>;
    if (parsed && typeof parsed.error === 'string' && parsed.operationType) {
      const isPermDenied =
        parsed.error.toLowerCase().includes('permission') ||
        parsed.error.toLowerCase().includes('insufficient');
      return {
        message: isPermDenied
          ? 'Cloud database access was denied for this action. Please sign in again or check your permissions.'
          : 'A cloud sync error occurred while talking to Firebase.',
        detail: `${parsed.operationType.toUpperCase()} ${parsed.path ?? ''}: ${parsed.error}`.trim(),
      };
    }
  } catch {
    // Not a JSON-encoded Firestore error.
  }

  return {
    message: 'Something went wrong while rendering দিনলিপি.',
    detail: error.message || null,
  };
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      detail: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const { message, detail } = parseErrorMessage(error);
    return {
      hasError: true,
      message,
      detail,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Uncaught application error:', error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950 p-4 text-slate-900 dark:text-slate-100">
        <div className="w-full max-w-md rounded-2xl border border-rose-200 dark:border-rose-900/70 bg-white dark:bg-slate-900 p-6 shadow-lg space-y-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-base font-bold text-slate-900 dark:text-white">
                Sync or App Error
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {this.state.message}
              </p>
            </div>
          </div>

          {this.state.detail && (
            <div className="rounded-xl bg-slate-100 dark:bg-slate-800/80 p-3 text-xs font-mono text-slate-600 dark:text-slate-300 break-words">
              {this.state.detail}
            </div>
          )}

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
            Reload দিনলিপি
          </button>
        </div>
      </div>
    );
  }
}
