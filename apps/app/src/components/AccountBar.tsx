import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router'
import { Icon } from '@linksmyevent/ui'
import { useCurrentEventId, useEvent } from '../lib/queries'
import { canEdit, isBuilder } from '../lib/role'
import { shortDate } from '../lib/time'
import { names, occasionWord } from '../lib/words'
import { EventBadge } from './EventBadge'
import { useManyPages } from './PageSwitcher'

/** The account's screens, in plain words (golden rule 8), on phones and computers alike. */
const TABS = [
  { to: '/', label: 'Home', viewer: true, builder: false },
  { to: '/guests', label: 'Guests', viewer: true, builder: false },
  { to: '/page', label: 'My page', viewer: false, builder: true },
  { to: '/photos', label: 'Photos', viewer: false, builder: true },
  { to: '/share', label: 'Share', viewer: true, builder: false },
  // Wishes opens from More, so More stays lit there.
  { to: '/more', label: 'More', viewer: true, builder: false, also: ['/wishes'] },
]

/** Is this tab's screen (or one under it) open? */
export function tabIsCurrent(tab: { to: string; also?: string[] }, pathname: string): boolean {
  const under = (to: string) => pathname === to || pathname.startsWith(`${to}/`)
  return tab.to === '/' ? pathname === '/' : under(tab.to) || (tab.also ?? []).some(under)
}

/** Under the header (boards AppHome, AppHomeDesk). Phones: the six tabs in a strip that scrolls sideways.
 * Computers: the page's badge (it switches pages when there are several), the tabs, and "View my page". */
export function AccountBar({ onSwitch }: { onSwitch: () => void }) {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const { many, current } = useManyPages()
  const e = event.data
  const c = e?.content
  const { pathname } = useLocation()
  const tabs = useRef<HTMLElement>(null)
  // On a phone the tabs scroll sideways: bring the one you are on into view (sideways only).
  useEffect(() => {
    const strip = tabs.current
    const tab = strip?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!strip || !tab || strip.scrollWidth <= strip.clientWidth) return
    const gap = tab.getBoundingClientRect().left - strip.getBoundingClientRect().left
    strip.scrollLeft += gap - (strip.clientWidth - tab.offsetWidth) / 2
  }, [pathname, e?.role])
  const badge = c && (
    <EventBadge
      names={names(c)}
      occasion={occasionWord(c.occasion)}
      date={c.mainDate ? shortDate(c.mainDate) : undefined}
    />
  )
  return (
    <div className="account-bar no-print">
      <div className="event-bar">
        {badge &&
          (many ? (
            <button
              type="button"
              className="event-badge-btn"
              aria-label={`Switch page: ${current?.title ?? names(c)}`}
              onClick={onSwitch}
            >
              {badge}
              <Icon name="swap" size={18} />
            </button>
          ) : (
            badge
          ))}
      </div>
      <nav className="account-tabs" aria-label="Your account" ref={tabs}>
        {TABS.filter((t) => (isBuilder(e?.role) ? t.builder : t.viewer || !e || canEdit(e.role))).map((t) => (
          <Link
            key={t.to}
            to={t.to}
            className="account-tab"
            aria-current={tabIsCurrent(t, pathname) ? 'page' : undefined}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      <div className="event-view">
        {isBuilder(e?.role) ? null : e?.status === 'live' ? (
          <a className="btn btn-dark btn-sm" href={e.url} target="_blank" rel="noreferrer">
            View my page
          </a>
        ) : e && canEdit(e.role) ? (
          <Link className="btn btn-secondary btn-sm" to="/page">
            Preview my page
          </Link>
        ) : null}
      </div>
    </div>
  )
}
