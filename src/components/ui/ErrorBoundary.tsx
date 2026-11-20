import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

/**
 * A render crash in a canvas app produces a blank page and a console trace that
 * nobody sees. This turns that into something the person looking at it can act
 * on — and keeps the failure visible during development instead of hiding it
 * behind a spinner that never resolves.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ErrorBoundary]', error, info.componentStack)
  }

  render(): ReactNode {
    const { error } = this.state
    if (!error) return this.props.children

    return (
      <div className="grid h-full w-full place-items-center bg-bg p-6">
        <div className="max-w-[440px] rounded-[20px] border border-line bg-surface p-6">
          <p className="font-mono text-[10px] font-medium tracking-[0.16em] text-ink-faint uppercase">
            Render error
          </p>
          <h1 className="mt-2 font-display text-[20px] leading-tight font-semibold tracking-[-0.02em] text-ink">
            The configurator failed to start
          </h1>
          <p className="mt-2.5 text-[13px] leading-relaxed text-ink-muted">
            Something threw while rendering. The error message is below — the full trace is in the
            browser console.
          </p>
          <pre className="mt-4 overflow-x-auto rounded-xl border border-line bg-surface-2 p-3 font-mono text-[11px] text-ink-muted">
            {error.message}
          </pre>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 cursor-pointer rounded-full bg-ink px-4 py-2 text-[12px] font-medium text-bg transition-opacity hover:opacity-90"
          >
            Reload studio
          </button>
        </div>
      </div>
    )
  }
}
