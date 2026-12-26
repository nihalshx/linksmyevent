import type { ReactNode } from 'react'
import { ApiError, PlainError } from './api'
import { Icon, type IconName } from './Icon'

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="center" role="status" aria-label={label}>
      <div className="spinner" />
    </div>
  )
}

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  const message = error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'
  return (
    <div className="empty" role="alert">
      <Icon name="close" />
      <p>{message}</p>
      {retry && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={retry}>
          Try again
        </button>
      )}
    </div>
  )
}

export function Empty({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <Icon name={icon} />
      <h3 style={{ color: 'var(--ink)' }}>{title}</h3>
      {children}
    </div>
  )
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError || error instanceof PlainError
    ? error.message
    : 'Something went wrong. Please try again.'
}
