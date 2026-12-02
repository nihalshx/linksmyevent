import { Logo } from '@linksmyevent/ui'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { api, ApiError } from '../lib/api'

/**
 * Joining the design team from the invite email (build roadmap Part 8). Signed out: sign in first, then come back.
 * After joining, the 2-step setup follows, as for all staff.
 */
export default function Join() {
  const [params] = useSearchParams()
  const token = params.get('t') ?? ''
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ code: string; message: string } | null>(null)

  const back = `/signin?next=${encodeURIComponent(`/join?t=${token}`)}`

  /** Sign out, then sign in with the invited email and come back to this invite. */
  async function switchEmail() {
    await api('/v1/auth/sign-out', { method: 'POST', json: {} }).catch(() => null)
    qc.clear()
    navigate(back, { replace: true })
  }

  async function join() {
    setBusy(true)
    setError(null)
    try {
      await api('/v1/admin/team/accept', { method: 'POST', json: { token } })
      await qc.invalidateQueries({ queryKey: ['me'] })
      navigate('/two-step', { replace: true })
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        navigate(back, { replace: true })
        return
      }
      setError({
        code: e instanceof ApiError ? e.code : '',
        message: e instanceof Error ? e.message : 'That didn’t work. Please try again.',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth screen">
      <div className="auth-card stack">
        <Logo />
        <h1>Join the design team</h1>
        <p className="muted">
          Sign in with the email address the invite was sent to, then set up two-step login.
        </p>
        {error && (
          <p className="error" role="alert">
            {error.message}
          </p>
        )}
        <button
          type="button"
          className="btn btn-primary btn-lg"
          disabled={busy || !token}
          onClick={() => void join()}
        >
          {busy ? 'Joining…' : 'Join the design team'}
        </button>
        {error?.code === 'wrong_email' && (
          <button type="button" className="btn btn-secondary" onClick={() => void switchEmail()}>
            Sign out and use the other email
          </button>
        )}
      </div>
    </main>
  )
}
