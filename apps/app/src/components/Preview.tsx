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
  openingFor,
}: {
  eventId: string
  content: EventContent
  defaultMode?: 'phone' | 'computer'
  /** The Phone / Computer switch (left out on phones, where the phone view is the one that matters). */
  showModes?: boolean
  /** The design being picked: its preview starts on the opening, as guests first see it. */
  openingFor?: string
}) {
  const { opening, setOpening } = useOpening(openingFor, JSON.stringify(content))
  const html = useQuery({
    queryKey: ['preview', eventId, JSON.stringify(content), opening],
    queryFn: () =>
      api<string>(`/v1/events/${eventId}/preview`, { method: 'POST', json: { content, opening } }),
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
      opening={opening}
      onOpening={setOpening}
    />
  )
}

/**
 * Whether a preview starts on the design's opening (its envelope, curtains or doors). It does when a design is being
 * picked; any other change goes straight to the page, so the couple sees what they changed. The button under the
 * preview plays the opening whenever they like.
 */
export function useOpening(design: string | undefined, page: string) {
  const [state, setState] = useState({ design, page, opening: design !== undefined })
  const current =
    design !== state.design
      ? { design, page, opening: design !== undefined }
      : page !== state.page
        ? { design, page, opening: false }
        : state
  if (current !== state) setState(current)
  return {
    opening: current.opening,
    setOpening: (opening: boolean) => setState({ ...current, opening }),
  }
}

/** The phone or computer frame around a rendered page (the editor's preview and the make page's). */
export function PreviewFrame({
  html,
  error,
  retry,
  defaultMode = 'phone',
  showModes = true,
  opening = false,
  onOpening,
}: {
  html: string | undefined
  error: unknown
  retry?: () => void
  defaultMode?: 'phone' | 'computer'
  showModes?: boolean
  /** The page starts on its opening. */
  opening?: boolean
  onOpening?: (opening: boolean) => void
}) {
  const [mode, setMode] = useState(defaultMode)
  // The first time, keep the skeleton until the page has drawn (pictures and fonts), not half of it.
  const [drawn, setDrawn] = useState(false)
  // The renderer says when a design has an opening (packages/renderer, `data-has-opening`).
  const canOpen = Boolean(onOpening && html?.slice(0, 2000).includes('data-has-opening'))
  return (
    <div className="preview" data-modes={showModes || undefined} data-opening={canOpen || undefined}>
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
      {canOpen && (
        <button type="button" className="chip preview-opening" onClick={() => onOpening?.(!opening)}>
          {opening ? 'Skip the opening' : 'Play the opening'}
        </button>
      )}
    </div>
  )
}
