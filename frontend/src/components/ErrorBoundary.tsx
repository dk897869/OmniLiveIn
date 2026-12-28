import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen nebula-bg flex items-center justify-center p-4">
          <div className="glass-card-purple rounded-3xl p-8 max-w-md w-full text-center">
            <div className="w-16 h-16 rounded-2xl bg-danger/15 border border-danger/40 flex items-center justify-center mx-auto mb-4 text-danger">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">Something went wrong</h1>
            <p className="text-sm text-muted mb-6">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="btn-blue-gradient w-full"
            >
              <RefreshCw className="w-4 h-4" />
              Reload OmniLiveIn
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
