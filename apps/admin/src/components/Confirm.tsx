import { errorMessage, Sheet } from '@linksmyevent/ui'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'

/**
 * Asks before a staff action. Most actions need a short reason: it goes into the audit log.
 * `input` asks for something else instead (an email for "move page").
 */
export function Confirm({
  open,
  title,
  children,
  action,
  tone = 'danger',
  reason,
  input,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  children: ReactNode
  action: string
  tone?: 'danger' | 'primary'
  reason?: { initial?: string }
  input?: { label: string; type: string; placeholder: string; hint?: string }
  onConfirm: (value: string) => Promise<unknown>
  onClose: () => void
}) {
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!open) return
    setValue(reason?.initial ?? '')
    setError(null)
    setBusy(false)
  }, [open, reason?.initial])

  const needsValue = Boolean(reason || input)
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (needsValue && !value.trim())
      return setError(
        input ? `Please add ${input.label.toLowerCase()}.` : 'Write why. It goes in the audit log.',
      )
    setBusy(true)
    setError(null)
    try {
      await onConfirm(value.trim())
      onClose()
    } catch (err) {
      setBusy(false)
      setError(errorMessage(err))
    }
  }

  return (
    <Sheet open={open} title={title} onClose={onClose}>
      <form className="stack" onSubmit={submit} noValidate>
        <div className="muted confirm-body">{children}</div>
        {reason && (
          <label className="field">
            <span>Why?</span>
            <textarea
              value={value}
              onChange={(e) => setValue(e.target.value)}
              maxLength={500}
              placeholder="A short note for the team, e.g. “Asks guests to pay by UPI”"
              autoFocus
            />
            <span className="hint">Saved in the audit log with your name.</span>
          </label>
        )}
        {input && (
          <label className="field">
            <span>{input.label}</span>
            <input
              type={input.type}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={input.placeholder}
              autoFocus
            />
            {input.hint && <span className="hint">{input.hint}</span>}
          </label>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="confirm-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className={`btn ${tone === 'danger' ? 'btn-danger-solid' : 'btn-primary'}`}
            disabled={busy}
          >
            {busy ? 'One moment…' : action}
          </button>
        </div>
      </form>
    </Sheet>
  )
}
