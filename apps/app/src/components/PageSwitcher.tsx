import { Icon, Sheet, useToast } from '@linksmyevent/ui'
import { useNavigate } from 'react-router'
import { ownPageOf, rememberEvent, useCurrentEventId, useEvents } from '../lib/queries'
import { shortDate } from '../lib/time'
import type { EventSummaryRow } from '../lib/types'
import { occasionWord } from '../lib/words'

export const STATUS: Record<EventSummaryRow['status'], [string, string]> = {
  live: ['Live', 'pill-live'],
  draft: ['Draft', 'pill-draft'],
  unpublished: ['Offline', 'pill-draft'],
  memory: ['Memory page', 'pill-draft'],
  taken_down: ['Taken down', 'pill-not_coming'],
}

/** "Meera & Arjun’s wedding" → "M&A", as the sidebar badge shows it. */
export const pageInitials = (title: string) =>
  (title.split('’')[0] ?? title)
    .split('&')
    .map((n) => n.trim()[0]?.toUpperCase() ?? '')
    .filter(Boolean)
    .join('&') || '?'

/**
 * One account has one page and one link (owner, 26 Dec 2026). Someone who also helps with a relative's page (or
 * our team, building one) can open more than one: only then is there anything to choose, in More.
 */
export function useManyPages() {
  const events = useEvents()
  const { id } = useCurrentEventId()
  const list = events.data ?? []
  return {
    many: list.length >= 2,
    current: list.find((e) => e.id === id) ?? null,
    own: ownPageOf(list, id),
  }
}

/** "Pages you can open": picking one opens the whole account on it. */
export function PagesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const events = useEvents()
  const { id } = useCurrentEventId()
  const navigate = useNavigate()
  const toast = useToast()
  return (
    <Sheet open={open} onClose={onClose} title="Pages you can open">
      <div className="stack">
        <ul className="list page-list">
          {(events.data ?? []).map((e) => {
            const [word, tone] = STATUS[e.status]
            const current = e.id === id
            return (
              <li key={e.id}>
                <button
                  type="button"
                  className="list-row page-row"
                  aria-current={current ? 'true' : undefined}
                  onClick={() => {
                    rememberEvent(e.id)
                    onClose()
                    navigate('/')
                    if (!current) toast(`Now on ${e.title}`)
                  }}
                >
                  <span className="avatar" aria-hidden="true">
                    {pageInitials(e.title)}
                  </span>
                  <span className="grow">
                    <strong>{e.title}</strong>
                    <span className="xs muted">
                      {occasionWord(e.occasion as Parameters<typeof occasionWord>[0])}
                      {e.mainDate ? `, ${shortDate(e.mainDate)}` : ''}
                      {e.role === 'owner' ? '' : '. You help with this page.'}
                    </span>
                  </span>
                  <span className={`pill ${tone}`}>{word}</span>
                  {current && <Icon name="check" size={20} />}
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </Sheet>
  )
}
