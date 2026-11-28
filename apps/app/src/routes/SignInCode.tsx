import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Icon, useToast } from '@linksmyevent/ui'
import { SignInFrame } from '../components/SignInArt'
import { api, ApiError } from '../lib/api'
import { carried } from './SignIn'

export default function SignInCode() {
  const [params] = useSearchParams()
  const email = params.get('email') ?? ''
  const next = params.get('next') ?? '/'
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [wait, setWait] = useState(30)

  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  async function submit(e?: FormEvent, value = code) {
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
      const tooMany = err instanceof ApiError && /attempt|too many/i.test(err.message)
      setError(
        tooMany
          ? 'Too many tries. Please ask for a new code.'
          : 'That code didn’t work. Check the email and try again.',
      )
    }
  }

  async function resend() {
    setWait(30)
    try {
      await api('/v1/auth/email-otp/send-verification-otp', {
        method: 'POST',
        json: { email, type: 'sign-in' },
      })
      toast('We sent a new code.')
    } catch {
      toast('We couldn’t send a new code. Please go back and try again.', 'error')
    }
  }

  const back = new URLSearchParams(carried(params))
  back.set('step', 'email')
  back.set('email', email)

  return (
    <SignInFrame>
      <div className="signin-step">
        <Link to={`/signin?${back}`} className="signin-back">
          <Icon name="back" />
          Use a different email
        </Link>
        <h1>Check your email</h1>
        <p className="signin-sub">
          Type the 6-digit code we sent to <strong>{email}</strong>. It works for 10 minutes.
        </p>
        <form className="signin-email" onSubmit={submit} noValidate>
          <label className="field">
            <span className="sr-only">6-digit code</span>
            <span className="code-boxes">
              {/* One real box (paste and phone autofill work); six drawn boxes show the digits. */}
              <input
                className="code-real"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={6}
                value={code}
                autoFocus
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 6)
                  setCode(v)
                  if (v.length === 6) void submit(undefined, v)
                }}
                aria-describedby="code-help"
              />
              {Array.from({ length: 6 }, (_, i) => (
                <span
                  key={i}
                  className="code-box"
                  data-on={i === Math.min(code.length, 5) || undefined}
                  aria-hidden="true"
                >
                  {code[i] ?? ''}
                </span>
              ))}
            </span>
          </label>
          <p id="code-help" className="hint">
            Can’t find it? Look in Spam or Promotions.
          </p>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="signin-note">
          Didn’t get it?{' '}
          <button type="button" className="link-btn" onClick={resend} disabled={wait > 0}>
            {wait > 0 ? `New code in ${wait}s` : 'Send a new code'}
          </button>
        </p>
      </div>
    </SignInFrame>
  )
}
