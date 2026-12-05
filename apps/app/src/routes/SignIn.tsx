import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { Icon } from '@linksmyevent/ui'
import { SignInFrame } from '../components/SignInArt'
import { api, ApiError } from '../lib/api'
import { rememberDesign } from '../lib/picked-design'
import { rememberPlan } from '../lib/picked-plan'
import { useMe } from '../lib/queries'
import { accountUrl } from '../lib/site'
import { loadTurnstile, TURNSTILE_FAILED, TURNSTILE_SITE_KEY, turnstileErrors } from '../lib/turnstile'

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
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

/** Query values that travel through sign-in: where to go after, and a design or plan picked on the website. */
export function carried(params: URLSearchParams): string {
  const keep = new URLSearchParams()
  for (const key of ['next', 'design', 'plan']) {
    const value = params.get(key)
    if (value) keep.set(key, value)
  }
  return keep.toString()
}

export default function SignIn() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next') ?? '/'
  const [step, setStep] = useState<'start' | 'email'>(params.get('step') === 'email' ? 'email' : 'start')
  const [email, setEmail] = useState(params.get('email') ?? '')
  const [busy, setBusy] = useState<'google' | 'email' | null>(null)
  const [error, setError] = useState<string | null>(
    params.get('error') ? 'That sign-in didn’t work. Please try again.' : null,
  )
  const [token, setToken] = useState('')
  // Pressed "Send me a code" before the spam check finished: send as soon as it does.
  const [waiting, setWaiting] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  // An older "Use it" link (/signup?design=): keep the design for /make (it survives Google's round trip).
  useEffect(() => rememberDesign(params.get('design')), [params])
  // "Choose Plus" on the website: kept the same way, for Plan and billing (only used while payments are on).
  useEffect(() => rememberPlan(params.get('plan')), [params])
  const chosenPlan = { plus: 'Plus', pro: 'Pro' }[params.get('plan') ?? ''] as string | undefined

  // The spam check lives on the email step, so it loads only for people who choose email.
  useEffect(() => {
    if (step !== 'email' || !TURNSTILE_SITE_KEY || !box.current) return
    const el = box.current
    let id: string | undefined
    loadTurnstile()
      .then(() => {
        const errors = turnstileErrors(() => setError(TURNSTILE_FAILED))
        id = window.turnstile?.render(el, {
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
    return () => {
      if (id) window.turnstile?.remove(id)
    }
  }, [step])

  // Already signed in (they came back from the website's "Sign in"): straight to their account.
  const me = useMe()

  async function google() {
    setBusy('google')
    setError(null)
    try {
      const res = await api<{ url: string }>('/v1/auth/sign-in/social', {
        method: 'POST',
        json: {
          provider: 'google',
          callbackURL: accountUrl(next),
          errorCallbackURL: accountUrl('/signin?error=google'),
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

  useEffect(() => {
    if (waiting && token) void sendCode()
    // Only the spam check finishing should send; typing in the email box must not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, token])

  async function sendCode(e?: FormEvent) {
    e?.preventDefault()
    const clean = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setWaiting(false)
      return setError('Please check your email address.')
    }
    if (TURNSTILE_SITE_KEY && !token) {
      setWaiting(true)
      return setError('One moment: we’re checking you’re not a robot.')
    }
    setWaiting(false)
    setBusy('email')
    setError(null)
    try {
      await api('/v1/auth/email-otp/send-verification-otp', {
        method: 'POST',
        json: { email: clean, type: 'sign-in' },
        headers: token ? { 'X-Captcha-Response': token } : {},
      })
      const rest = carried(params)
      navigate(`/signin/code?email=${encodeURIComponent(clean)}${rest ? `&${rest}` : ''}`)
    } catch (err) {
      setBusy(null)
      setError(err instanceof ApiError ? err.message : 'We couldn’t send the code. Please try again.')
      window.turnstile?.reset()
    }
  }

  if (me.data) return <Navigate to={next.startsWith('/') && !next.startsWith('//') ? next : '/'} replace />

  if (step === 'email')
    return (
      <SignInFrame>
        <div className="signin-step">
          <button
            type="button"
            className="signin-back"
            onClick={() => {
              setError(null)
              setStep('start')
            }}
          >
            <Icon name="back" />
            Back
          </button>
          <h1>What’s your email?</h1>
          <p className="signin-sub">We’ll send you a 6-digit code. No password needed.</p>
          <form className="signin-email" onSubmit={sendCode} noValidate>
            <label className="field">
              <span>Email</span>
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoFocus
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
              {busy === 'email' ? 'Sending…' : 'Send me a code'}
            </button>
          </form>
          <p className="signin-note">
            New here? The same code creates your account. Nothing to fill in twice.
          </p>
        </div>
      </SignInFrame>
    )

  return (
    <SignInFrame>
      <div className="signin-step">
        <h1>
          Every celebration, <br />
          one beautiful link
        </h1>
        {chosenPlan ? (
          <p className="signin-sub">
            You chose {chosenPlan}. Sign in or create your account first, <br />
            then you can take {chosenPlan}. No password to remember.
          </p>
        ) : (
          <p className="signin-sub">
            Sign in, or create your page for free. <br />
            No password to remember.
          </p>
        )}
        <div className="signin-buttons">
          <button
            type="button"
            className="btn btn-dark btn-lg btn-block"
            onClick={google}
            disabled={busy !== null}
          >
            <span className="g-mark">
              <GoogleMark />
            </span>
            {busy === 'google' ? 'Opening Google…' : 'Continue with Google'}
          </button>
          <div className="or" aria-hidden="true">
            <span>or</span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-lg btn-block"
            onClick={() => {
              setError(null)
              setStep('email')
            }}
            disabled={busy !== null}
          >
            <Icon name="mail" />
            Continue with email
          </button>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <p className="signin-terms">
          By continuing, you agree to our <br />
          <a href="https://linksmyevent.com/terms">Terms</a> and{' '}
          <a href="https://linksmyevent.com/privacy">Privacy Policy</a>.
        </p>
      </div>
    </SignInFrame>
  )
}
