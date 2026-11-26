import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'

/** A label above an input, with an optional hint and error (docs/04-design-system.md). */
export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: ReactNode
  hint?: ReactNode
  error?: string | null
  children: ReactNode
}) {
  return (
    <label className="field" data-error={error ? '' : undefined}>
      <span>{label}</span>
      {children}
      {hint && !error && <span className="hint">{hint}</span>}
      {error && (
        <span className="error" role="alert">
          {error}
        </span>
      )}
    </label>
  )
}

export function TextField({
  label,
  hint,
  error,
  ...props
}: { label: ReactNode; hint?: ReactNode; error?: string | null } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field label={label} hint={hint} error={error}>
      <input {...props} aria-invalid={error ? true : undefined} />
    </Field>
  )
}

export function TextArea({
  label,
  hint,
  error,
  ...props
}: {
  label: ReactNode
  hint?: ReactNode
  error?: string | null
} & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Field label={label} hint={hint} error={error}>
      <textarea {...props} />
    </Field>
  )
}

export function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: ReactNode
  hint?: ReactNode
  checked: boolean
  onChange: (v: boolean) => void
}) {
  const id = useId()
  return (
    <div className="check-row">
      <label htmlFor={id} style={{ display: 'grid', gap: 2, cursor: 'pointer' }}>
        <span>{label}</span>
        {hint && <span className="hint">{hint}</span>}
      </label>
      <input
        id={id}
        type="checkbox"
        role="switch"
        className="toggle"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
    </div>
  )
}
