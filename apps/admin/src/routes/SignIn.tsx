import { useQueryClient } from '@tanstack/react-query'
import { loadTurnstile, Logo, TURNSTILE_FAILED, turnstileErrors, useToast } from '@linksmyevent/ui'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { api, ApiError, TURNSTILE_SITE_KEY } from '../lib/api'

/** Staff sign in with an email code (no Google here: one way in, easy to reason about). */
export default function SignIn() {
  const [params] = useSearchParams()
  const next = params.get('next') ?? '/'
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [token, setToken] = useState('')
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (step !== 'email' || !TURNSTILE_SITE_KEY || !box.current) return
    const el = box.current
    loadTurnstile()
      .then(() => {
        const errors = turnstileErrors(() => setError(TURNSTILE_FAILED))
        window.turnstile?.render(el, {
          sitekey: TURNSTILE_SITE_KEY,
          callback: (t) => {
            errors.passed()
            setError((e) => (e === TURNSTILE_FAILED ? null : e))
            setToken(t)
          },
          'expired-callback': () => setToken(''),
          'error-callback': errors,
        })
      })
      .catch(() => setError('We couldn’t load the spam check. Please check your connection.'))
  }, [step])

  async function send(e?: FormEvent) {
    e?.preventDefault()
    const clean = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return setError('Please check your email address.')
    if (TURNSTILE_SITE_KEY && !token && step === 'email')
      return setError('One moment: we’re checking you’re not a robot. Then press the button again.')
    setBusy(true)
    setError(null)
    try {
      await api('/v1/auth/email-otp/send-verification-otp', {
        method: 'POST',
        json: { email: clean, type: 'sign-in' },
        headers: token ? { 'X-Captcha-Response': token } : {},
      })
      setEmail(clean)
      if (step === 'code') toast('We sent a new code.')
      setStep('code')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We couldn’t send the code. Please try again.')
      window.turnstile?.reset()
    } finally {
      setBusy(false)
    }
  }

  async function signIn(e?: FormEvent, value = code) {
    e?.preventDefault()
    if (value.length !== 6) return setError('The code has 6 numbers.')
    setBusy(true)
    setError(null)
    try {
      await api('/v1/auth/sign-in/email-otp', { method: 'POST', json: { email, otp: value } })
      await qc.invalidateQueries()
      navigate(next, { replace: true })
    } catch (err) {
      setBusy(false)
      setError(
        err instanceof ApiError && err.status === 403
          ? err.message
          : 'That code didn’t work. Check the email and try again.',
      )
    }
  }

  return (
    <main className="auth screen">
      <div className="auth-card">
        <div className="side-brand">
          <Logo />
          <span className="admin-tag admin-tag-light">Admin</span>
        </div>
        {step === 'email' ? (
          <>
            <div className="stack" style={{ gap: 8 }}>
              <h1>Team sign in</h1>
              <p className="muted">For the Linksmyevent team only. We’ll email you a 6-digit code.</p>
            </div>
            <form className="stack" onSubmit={send} noValidate>
              <label className="field">
                <span>Work email</span>
                <input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="you@linksmyevent.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoFocus
                />
              </label>
              <div ref={box} />
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
                {busy ? 'Sending…' : 'Email me a code'}
              </button>
            </form>
          </>
        ) : (
          <>
            <div className="stack" style={{ gap: 8 }}>
              <h1>Check your email</h1>
              <p className="muted">
                We sent a code to <strong style={{ color: 'var(--ink)' }}>{email}</strong>.
              </p>
            </div>
            <form className="stack" onSubmit={signIn} noValidate>
              <label className="field">
                <span>Email code</span>
                <input
                  className="code-input"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]*"
                  maxLength={6}
                  value={code}
                  autoFocus
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, '').slice(0, 6)
                    setCode(v)
                    if (v.length === 6) void signIn(undefined, v)
                  }}
                />
              </label>
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
                {busy ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
            <div className="spread small">
              <button
                type="button"
                className="link-btn"
                onClick={() => (setStep('email'), setCode(''), setError(null))}
              >
                Use a different email
              </button>
              <button
                type="button"
                className="link-btn"
                // A Turnstile check works once, so a new code needs a new check on the first step.
                onClick={() => (TURNSTILE_SITE_KEY ? (setStep('email'), setToken(''), setCode('')) : send())}
                disabled={busy}
              >
                Send a new code
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  )
}
