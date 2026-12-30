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
          <main className="mf-app">
            <section className="mf-form">
              <h1>Something went wrong</h1>
              <p>Reload the page to try again. If the problem continues, try again later.</p>
              <button className="mf-btn mf-submit" onClick={() => window.location.reload()}>
                Reload page
              </button>
            </section>
          </main>
        )
      );
    }
    return this.props.children;
  }
}
