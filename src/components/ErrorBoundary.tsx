import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('Error de aplicación:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] w-full bg-white dark:bg-[#141513] text-[#1A1A1A] dark:text-[#F2F2EE] flex flex-col items-center justify-center px-6 text-center gap-4">
          <p className="text-[16px] font-medium">Ocurrió un problema inesperado</p>
          <p className="text-[13px] text-[#787873] dark:text-[#9E9E98] max-w-xs">
            Recarga la página para volver a la mesa.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[44px] px-5 rounded-xl bg-[#4F6D55] text-white text-[13px] font-medium hover:bg-[#435D48] transition-colors"
          >
            Recargar
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
