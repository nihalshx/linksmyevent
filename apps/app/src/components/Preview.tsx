import type { EventContent } from '@linksmyevent/content'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../lib/api'
import { ErrorState, Icon } from '@linksmyevent/ui'

/**
 * The real page, rendered by the same renderer guests get, with unsaved changes. Shown in a
 * sandboxed frame (scripts run for animations, but it can't reach the app or send replies).
 */
export function Preview({
  eventId,
  content,
  defaultMode = 'phone',
  showModes = true,
}: {
  eventId: string
  content: EventContent
  defaultMode?: 'phone' | 'computer'
  /** The Phone / Computer switch (left out on phones, where the phone view is the one that matters). */
  showModes?: boolean
}) {
  const html = useQuery({
    queryKey: ['preview', eventId, JSON.stringify(content)],
    queryFn: () => api<string>(`/v1/events/${eventId}/preview`, { method: 'POST', json: { content } }),
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  })
  return (
    <PreviewFrame
      html={html.data}
      error={html.error}
      retry={() => void html.refetch()}
      defaultMode={defaultMode}
      showModes={showModes}
    />
  )
}

/** The phone or computer frame around a rendered page (the editor's preview and the make page's). */
export function PreviewFrame({
  html,
  error,
  retry,
  defaultMode = 'phone',
  showModes = true,
}: {
  html: string | undefined
  error: unknown
  retry?: () => void
  defaultMode?: 'phone' | 'computer'
  showModes?: boolean
}) {
  const [mode, setMode] = useState(defaultMode)
  // The first time, keep the skeleton until the page has drawn (pictures and fonts), not half of it.
  const [drawn, setDrawn] = useState(false)
  return (
    <div className="preview">
      {showModes && (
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
      )}
      <div className={mode === 'phone' ? 'phone-frame' : 'wide-frame'}>
        {error ? (
          <ErrorState error={error} retry={retry} />
        ) : html ? (
          <>
            {!drawn && <div className="skeleton preview-wait" aria-hidden="true" />}
            <iframe
              title="Preview of your page"
              srcDoc={html}
              sandbox="allow-scripts"
              className={drawn ? undefined : 'preview-drawing'}
              onLoad={() => setDrawn(true)}
            />
          </>
        ) : (
          <div className="skeleton" style={{ height: '100%' }} />
        )}
      </div>
    </div>
  )
}
