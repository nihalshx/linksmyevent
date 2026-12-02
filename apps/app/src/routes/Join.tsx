import { ApiError, errorMessage, Loading } from '@linksmyevent/ui'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { SiteFooter } from '../components/SiteFooter'
import { SiteHeader } from '../components/SiteHeader'
import { api } from '../lib/api'
import { rememberEvent } from '../lib/queries'

/**
 * Where a helper's invite link lands (build roadmap Part 6): /account/join?t=…, after signing in with the
 * invited email. It joins them to the couple's page and opens it.
 */
type State =
  | { kind: 'joining' }
  | { kind: 'joined'; title: string; role: string }
  | { kind: 'wrong_email'; message: string }
  | { kind: 'gone'; message: string }

export default function Join() {
  const [params] = useSearchParams()
  const token = params.get('t') ?? ''
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [state, setState] = useState<State>({ kind: 'joining' })
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    if (!token) {
      setState({ kind: 'gone', message: 'This link is missing its invite. Open it again from the email.' })
      return
    }
    api<{ eventId: string; title: string; role: string }>('/v1/invites/accept', {
      method: 'POST',
      json: { token },
    })
      .then(async (joined) => {
        rememberEvent(joined.eventId)
        await qc.invalidateQueries({ queryKey: ['events'] })
        setState({ kind: 'joined', title: joined.title, role: joined.role })
      })
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.code === 'wrong_email')
          setState({ kind: 'wrong_email', message: err.message })
        else setState({ kind: 'gone', message: errorMessage(err) })
      })
  }, [token, qc])

  /** Sign out, then come straight back to this invite after signing in with the right email. */
  async function switchAccount() {
    await api('/v1/auth/sign-out', { method: 'POST', json: {} }).catch(() => {})
    qc.clear()
    navigate(`/signin?next=${encodeURIComponent(`/join?t=${token}`)}`, { replace: true })
  }

  return (
    <div className="shell">
      <SiteHeader />
      <main className="main" id="main">
        <div className="screen settings-screen join-screen">
          {state.kind === 'joining' ? (
            <Loading label="Joining" />
          ) : state.kind === 'joined' ? (
            <section className="card settings-group" aria-live="polite">
              <h1>You’re a helper on {state.title}</h1>
              <p className="muted">
                {state.role === 'viewer'
                  ? 'You can see replies and the headcount.'
                  : 'You can change the page, its photos and the guest list.'}
              </p>
              <Link className="btn btn-primary btn-lg btn-block" to="/">
                Open the page
              </Link>
            </section>
          ) : state.kind === 'wrong_email' ? (
            <section className="card settings-group" role="alert">
              <h1>Another email</h1>
              <p>{state.message}</p>
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={switchAccount}>
                Sign out
              </button>
            </section>
          ) : (
            <section className="card settings-group" role="alert">
              <h1>This invite doesn’t work</h1>
              <p>{state.message}</p>
              <Link className="btn btn-secondary btn-block" to="/">
                Go to my account
              </Link>
            </section>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
