import React from 'react';
import { RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'Une erreur inattendue est survenue.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#0B0F17] p-6 text-slate-100">
          <div className="glass-panel max-w-md w-full rounded-2xl p-6 space-y-4">
            <h2 className="text-xl font-semibold text-white">
              Oups, une erreur s’est produite
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed break-words">
              {this.state.errorMessage.includes('Quota exceeded')
                ? 'Le quota quotidien Firestore a été atteint. Il sera réinitialisé demain matin.'
                : "L'interface a rencontré un problème technique. Vous pouvez recharger la page."}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-medium text-slate-950 transition-colors hover:bg-sky-400 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Recharger
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
