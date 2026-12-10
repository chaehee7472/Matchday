import { Component, type ErrorInfo, type ReactNode } from 'react'
import ErrorState from './ErrorState'

interface ErrorBoundaryState {
  hasError: boolean
}

interface ErrorBoundaryProps {
  children: ReactNode
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Unhandled application error.', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="error-boundary-fallback">
          <ErrorState
            description="잠시 후 다시 시도해 주세요."
            onRetry={() => window.location.reload()}
            retryLabel="새로고침"
            secondaryAction={{
              label: '홈으로',
              onClick: () => window.location.assign('/'),
            }}
            title="문제가 생겼어요"
          />
        </main>
      )
    }

    return this.props.children
  }
}

export default ErrorBoundary
