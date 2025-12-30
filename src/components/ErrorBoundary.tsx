import { Component, type ErrorInfo, type ReactNode } from "react";
import { reportError } from "../utils/telemetry";

type ErrorBoundaryProps = {
  children: ReactNode;
};

type ErrorBoundaryState = {
  hasError: boolean;
  message: string;
};

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error) {
    reportError(error, "ui.errorBoundary");
    return { hasError: true, message: error.message || "Unexpected error" };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportError(error, "ui.errorBoundary", { componentStack: info.componentStack });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-screen">
          <div className="error-card">
            <h1>Something went wrong</h1>
            <p>Refresh the app or restart the review session.</p>
            {import.meta.env.DEV ? (
              <pre className="error-stack">{this.state.message}</pre>
            ) : null}
            <button
              className="button primary"
              onClick={() => window.location.reload()}
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
