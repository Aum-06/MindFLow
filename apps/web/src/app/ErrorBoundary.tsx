import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
}

/**
 * Top-level error boundary. In production, error reporting (Sentry) is wired here later
 * (WORKFLOW.md §15.2). It must never render raw error details to the user.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Replace with the error-monitoring client when it is integrated.
    console.error("Uncaught UI error", error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <main className="flex min-h-screen items-center justify-center bg-neutral-950 text-neutral-100">
            <div className="max-w-md text-center">
              <h1 className="text-xl font-semibold">Something went wrong</h1>
              <p className="mt-2 text-sm text-neutral-400">
                Please reload the page. If the problem continues, try again later.
              </p>
            </div>
          </main>
        )
      );
    }
    return this.props.children;
  }
}
