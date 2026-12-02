import { Link, NavLink } from 'react-router'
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
  { to: '/more', label: 'More', viewer: true, builder: false },
]

/** Under the header (boards AppHome, AppHomeDesk). Phones: the six tabs in a strip that scrolls sideways.
 * Computers: the page's badge (it switches pages when there are several), the tabs, and "View my page". */
export function AccountBar({ onSwitch }: { onSwitch: () => void }) {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const { many, current } = useManyPages()
  const e = event.data
  const c = e?.content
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
      <nav className="account-tabs" aria-label="Your account">
        {TABS.filter((t) => (isBuilder(e?.role) ? t.builder : t.viewer || !e || canEdit(e.role))).map((t) => (
          <NavLink key={t.to} to={t.to} end={t.to === '/'} className="account-tab">
            {t.label}
          </NavLink>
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
