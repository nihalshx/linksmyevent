import { errorMessage, Sheet } from '@linksmyevent/ui'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'

/**
 * Asks before a staff action. Most actions need a short reason: it goes into the audit log.
 * `input` asks for something else instead (an email for "move page"). `choices` adds a required
 * pick (which rule a page broke, for the couple's email).
 */
export function Confirm({
  open,
  title,
  children,
  action,
  tone = 'danger',
  reason,
  input,
  choices,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  children: ReactNode
  action: string
  tone?: 'danger' | 'primary'
  reason?: { initial?: string; label?: string; hint?: string; placeholder?: string }
  input?: { label: string; type: string; placeholder: string; hint?: string }
  choices?: { legend: string; hint: string; missing: string; options: [string, string][]; initial?: string }
  onConfirm: (value: string, choice: string) => Promise<unknown>
  onClose: () => void
}) {
  const [value, setValue] = useState('')
  const [choice, setChoice] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!open) return
    setValue(reason?.initial ?? '')
    setChoice(choices?.initial ?? '')
    setError(null)
    setBusy(false)
  }, [open, reason?.initial, choices?.initial])

  const needsValue = Boolean(reason || input)
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (choices && !choice) return setError(choices.missing)
    if (needsValue && !value.trim())
      return setError(
        input ? `Please add ${input.label.toLowerCase()}.` : 'Write why. It goes in the audit log.',
      )
    setBusy(true)
    setError(null)
    try {
      await onConfirm(value.trim(), choice)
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
        {choices && (
          <fieldset className="choices">
            <legend className="label">{choices.legend}</legend>
            {choices.options.map(([v, label]) => (
              <label key={v} className="choice-row">
                <input
                  type="radio"
                  name="choice"
                  value={v}
                  checked={choice === v}
                  onChange={() => (setChoice(v), setError(null))}
                />
                <span>{label}</span>
              </label>
            ))}
            <span className="hint">{choices.hint}</span>
          </fieldset>
        )}
        {reason && (
          <label className="field">
            <span>{reason.label ?? 'Why?'}</span>
            <textarea
              value={value}
              onChange={(e) => setValue(e.target.value)}
              maxLength={500}
              placeholder={reason.placeholder ?? 'A short note for the team'}
              autoFocus={!choices}
            />
            <span className="hint">{reason.hint ?? 'Saved in the audit log with your name.'}</span>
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
