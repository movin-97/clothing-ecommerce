'use client';

import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface SectionErrorBoundaryProps {
  title?: string;
  children: React.ReactNode;
}

interface SectionErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

/**
 * Focused error boundary for individual Admin form sections (e.g. Color Gallery)
 * so an unexpected render error never blanks out the entire page.
 */
export class SectionErrorBoundary extends React.Component<
  SectionErrorBoundaryProps,
  SectionErrorBoundaryState
> {
  constructor(props: SectionErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: null };
  }

  static getDerivedStateFromError(error: Error): SectionErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('[SectionErrorBoundary]', this.props.title || 'Section', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="border border-red-200 bg-red-50 p-4 text-xs text-red-800 space-y-2"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{this.props.title || 'Section'} encountered an error</span>
          </div>
          <p className="text-[11px] text-red-700">{this.state.errorMessage}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, errorMessage: null })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-red-300 text-red-800 text-[11px] font-medium hover:bg-red-100 cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" />
            Retry Section
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
