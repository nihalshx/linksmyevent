import { Icon } from './Icon'

/** Shown when a screen crashes: calm words and one way out. The error is reported by the caller. */
export function Crash({ home = '/' }: { home?: string }) {
  return (
    <main className="auth screen">
      <div className="auth-card" role="alert">
        <span className="crash-icon">
          <Icon name="alert" />
        </span>
        <div className="stack" style={{ gap: 8 }}>
          <h1>Something went wrong</h1>
          <p className="muted">
            Sorry, this screen stopped working. Your page and your changes are saved. Our team has been told.
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => location.reload()}>
          Try again
        </button>
        <a className="btn btn-secondary btn-block" href={home}>
          Go to the start
        </a>
      </div>
    </main>
  )
}
