import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Logo } from '@linksmyevent/ui'
import { api, ApiError } from '../lib/api'
import { loadTurnstile, TURNSTILE_FAILED, TURNSTILE_SITE_KEY, turnstileErrors } from '../lib/turnstile'

function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
      />
    </svg>
  )
}

export default function SignIn() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next') ?? '/'
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState<'google' | 'email' | null>(null)
  const [error, setError] = useState<string | null>(
    params.get('error') ? 'That sign-in didn’t work. Please try again.' : null,
  )
  const [token, setToken] = useState('')
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !box.current) return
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
  }, [])

  async function google() {
    setBusy('google')
    setError(null)
    try {
      const res = await api<{ url: string }>('/v1/auth/sign-in/social', {
        method: 'POST',
        json: {
          provider: 'google',
          callbackURL: `${location.origin}${next}`,
          errorCallbackURL: `${location.origin}/signin?error=google`,
        },
      })
      location.href = res.url
    } catch (e) {
      setBusy(null)
      setError(
        e instanceof ApiError && e.code === 'PROVIDER_NOT_FOUND'
          ? 'Google sign-in isn’t set up yet. Please use your email.'
          : 'Google sign-in didn’t start. Please try again.',
      )
    }
  }

  async function sendCode(e: FormEvent) {
    e.preventDefault()
    const clean = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return setError('Please check your email address.')
    if (TURNSTILE_SITE_KEY && !token) return setError('One moment: we’re checking you’re not a robot.')
    setBusy('email')
    setError(null)
    try {
      await api('/v1/auth/email-otp/send-verification-otp', {
        method: 'POST',
        json: { email: clean, type: 'sign-in' },
        headers: token ? { 'X-Captcha-Response': token } : {},
      })
      navigate(`/signin/code?email=${encodeURIComponent(clean)}&next=${encodeURIComponent(next)}`)
    } catch (err) {
      setBusy(null)
      setError(err instanceof ApiError ? err.message : 'We couldn’t send the code. Please try again.')
      window.turnstile?.reset()
    }
  }

  return (
    <main className="auth screen">
      <div className="auth-card">
        <Logo />
        <div className="stack" style={{ gap: 8 }}>
          <h1>
            Let’s make <span className="accent">your page</span>
          </h1>
          <p className="muted">Sign in to make or change your page. New here? This makes your account too.</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-lg btn-block google"
          onClick={google}
          disabled={busy !== null}
        >
          <GoogleMark />
          {busy === 'google' ? 'Opening Google…' : 'Continue with Google'}
        </button>
        <div className="or" role="separator">
          <span>or use your email</span>
        </div>
        <form className="stack" onSubmit={sendCode} noValidate>
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <div ref={box} />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy !== null}>
            {busy === 'email' ? 'Sending…' : 'Email me a code'}
          </button>
          <p className="xs muted" style={{ textAlign: 'center' }}>
            We’ll email you a 6-digit code. No password needed. By continuing you agree to our{' '}
            <a href="https://linksmyevent.com/terms">terms</a> and{' '}
            <a href="https://linksmyevent.com/privacy">privacy policy</a>.
          </p>
        </form>
      </div>
    </main>
  )
}
