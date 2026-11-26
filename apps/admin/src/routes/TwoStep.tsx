import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Icon, Loading, Logo } from '@linksmyevent/ui'
import { useMemo, useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { encode } from 'uqr'
import { Blocked, useSignOut } from '../components/Shell'
import { api, ApiError } from '../lib/api'
import { useMe } from '../lib/queries'

function Qr({ text }: { text: string }) {
  const { d, n } = useMemo(() => {
    const m = encode(text, { ecc: 'M', border: 2 }).data
    let path = ''
    m.forEach((row, y) => row.forEach((on, x) => on && (path += `M${x} ${y}h1v1h-1z`)))
    return { d: path, n: m.length }
  }, [text])
  return (
    <svg
      className="qr"
      viewBox={`0 0 ${n} ${n}`}
      role="img"
      aria-label="QR code for your authenticator app"
      shapeRendering="crispEdges"
    >
      <rect width={n} height={n} fill="#fff" />
      <path d={d} fill="#0B0F0D" />
    </svg>
  )
}

/** 2-step login: set up an authenticator app once, then a fresh code every session (task 1.20). */
export default function TwoStep() {
  const me = useMe()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const signOut = useSignOut()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [showKey, setShowKey] = useState(false)

  const setup = useMutation({
    mutationFn: () =>
      api<{ secret: string; uri: string }>('/v1/admin/2fa/setup', { method: 'POST', json: {} }),
  })
  const check = useMutation({
    mutationFn: (value: string) =>
      api(me.data?.staff.twoFactorEnabled ? '/v1/admin/2fa/verify' : '/v1/admin/2fa/enable', {
        method: 'POST',
        json: { code: value },
      }),
    onSuccess: async () => {
      await qc.invalidateQueries()
      navigate('/', { replace: true })
    },
    onError: (err) => {
      setCode('')
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.')
    },
  })

  if (me.isPending) return <Loading />
  if (me.error)
    return me.error instanceof ApiError && me.error.status === 401 ? (
      <Navigate to="/signin" replace />
    ) : (
      <Blocked error={me.error} />
    )
  if (me.data.verified) return <Navigate to="/" replace />

  const enabled = me.data.staff.twoFactorEnabled
  const submit = (e?: FormEvent, value = code) => {
    e?.preventDefault()
    if (value.length !== 6) return setError('The code has 6 numbers.')
    setError(null)
    check.mutate(value)
  }
  const codeField = (
    <form className="stack" onSubmit={submit} noValidate>
      <label className="field">
        <span>6-digit code from the app</span>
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
            if (v.length === 6) submit(undefined, v)
          }}
        />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={check.isPending}>
        {check.isPending ? 'Checking…' : enabled ? 'Continue' : 'Turn on 2-step login'}
      </button>
    </form>
  )

  return (
    <main className="auth screen">
      <div className="auth-card">
        <div className="side-brand">
          <Logo />
          <span className="admin-tag admin-tag-light">Admin</span>
        </div>
        {enabled ? (
          <>
            <div className="stack" style={{ gap: 8 }}>
              <span className="shield">
                <Icon name="shield" />
              </span>
              <h1>Enter your 2-step code</h1>
              <p className="muted">Open your authenticator app and type the code for Linksmyevent Admin.</p>
            </div>
            {codeField}
          </>
        ) : !setup.data ? (
          <>
            <div className="stack" style={{ gap: 8 }}>
              <span className="shield">
                <Icon name="shield" />
              </span>
              <h1>Set up 2-step login</h1>
              <p className="muted">
                The admin panel can change anyone’s page, so every team member needs a second step. You’ll
                need an authenticator app on your phone, such as Google Authenticator, Microsoft Authenticator
                or 1Password.
              </p>
            </div>
            {setup.error && (
              <p className="error" role="alert">
                {setup.error instanceof ApiError
                  ? setup.error.message
                  : 'Something went wrong. Please try again.'}
              </p>
            )}
            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              onClick={() => setup.mutate()}
              disabled={setup.isPending}
            >
              {setup.isPending ? 'One moment…' : 'Start'}
            </button>
          </>
        ) : (
          <>
            <div className="stack" style={{ gap: 8 }}>
              <h1>Scan this with your app</h1>
              <ol className="steps">
                <li>In your authenticator app, tap “+” or “Add account”.</li>
                <li>Scan the code below.</li>
                <li>Type the 6-digit code the app shows.</li>
              </ol>
            </div>
            <Qr text={setup.data.uri} />
            <div className="key-box">
              {showKey ? (
                <>
                  <span className="hint">Can’t scan? Type this key into the app:</span>
                  <code>{setup.data.secret.replace(/(.{4})/g, '$1 ').trim()}</code>
                </>
              ) : (
                <button type="button" className="link-btn" onClick={() => setShowKey(true)}>
                  Can’t scan? Show the key
                </button>
              )}
            </div>
            {codeField}
          </>
        )}
        <button type="button" className="link-btn" onClick={signOut} style={{ justifySelf: 'center' }}>
          Sign out
        </button>
      </div>
    </main>
  )
}
