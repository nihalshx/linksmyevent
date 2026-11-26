import type { EventContent } from '@linksmyevent/content'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../lib/api'
import { Icon } from './Icon'
import { ErrorState } from './States'

/**
 * The real page, rendered by the same renderer guests get, with unsaved changes. Shown in a
 * sandboxed frame (scripts run for animations, but it can't reach the app or send replies).
 */
export function Preview({
  eventId,
  content,
  defaultMode = 'phone',
}: {
  eventId: string
  content: EventContent
  defaultMode?: 'phone' | 'computer'
}) {
  const [mode, setMode] = useState(defaultMode)
  const html = useQuery({
    queryKey: ['preview', eventId, JSON.stringify(content)],
    queryFn: () => api<string>(`/v1/events/${eventId}/preview`, { method: 'POST', json: { content } }),
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  })
  return (
    <div className="preview">
      <div className="row" role="group" aria-label="Preview size" style={{ justifyContent: 'center' }}>
        <button
          type="button"
          className="chip"
          aria-pressed={mode === 'phone'}
          onClick={() => setMode('phone')}
        >
          <Icon name="phone" size={18} /> Phone
        </button>
        <button
          type="button"
          className="chip"
          aria-pressed={mode === 'computer'}
          onClick={() => setMode('computer')}
        >
          <Icon name="desktop" size={18} /> Computer
        </button>
      </div>
      <div className={mode === 'phone' ? 'phone-frame' : 'wide-frame'}>
        {html.error ? (
          <ErrorState error={html.error} retry={() => html.refetch()} />
        ) : html.data ? (
          <iframe title="Preview of your page" srcDoc={html.data} sandbox="allow-scripts" />
        ) : (
          <div className="skeleton" style={{ height: '100%' }} />
        )}
      </div>
    </div>
  )
}
