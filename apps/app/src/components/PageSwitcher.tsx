import { Icon, Sheet, useToast } from '@linksmyevent/ui'
import { Link, useNavigate } from 'react-router'
import { rememberEvent, useCurrentEventId, useEvents } from '../lib/queries'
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

/** Two or more pages in this account: only then is there anything to switch (task 2.13). */
export function useManyPages() {
  const events = useEvents()
  const { id } = useCurrentEventId()
  const list = events.data ?? []
  return { many: list.length >= 2, current: list.find((e) => e.id === id) ?? null }
}

/** "Your pages": every page in the account; picking one switches the whole app to it. */
export function PagesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const events = useEvents()
  const { id } = useCurrentEventId()
  const navigate = useNavigate()
  const toast = useToast()
  return (
    <Sheet open={open} onClose={onClose} title="Your pages">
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
                    </span>
                  </span>
                  <span className={`pill ${tone}`}>{word}</span>
                  {current && <Icon name="check" size={20} />}
                </button>
              </li>
            )
          })}
        </ul>
        <Link className="btn btn-secondary btn-block" to="/setup" onClick={onClose}>
          <Icon name="plus" /> Make another page
        </Link>
      </div>
    </Sheet>
  )
}

/** On phones, above every screen: which page this is, and the way to the others. */
export function PagePill({ onOpen }: { onOpen: () => void }) {
  const { many, current } = useManyPages()
  if (!many || !current) return null
  return (
    <div className="page-pill-row">
      <button
        type="button"
        className="page-pill"
        aria-label={`Switch page: ${current.title}`}
        onClick={onOpen}
      >
        <span className="page-pill-name">{current.title}</span>
        <Icon name="swap" size={16} />
      </button>
    </div>
  )
}
