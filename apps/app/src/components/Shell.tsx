import { useState } from 'react'
import { NavLink, Navigate, Outlet, useLocation } from 'react-router'
import { ApiError } from '../lib/api'
import { useCurrentEventId, useEvent, useMe } from '../lib/queries'
import { Icon, type IconName, Loading, Logo } from '@linksmyevent/ui'
import { shortDate } from '../lib/time'
import { names, occasionWord } from '../lib/words'
import { EventBadge } from './EventBadge'
import { PagePill, PagesSheet, useManyPages } from './PageSwitcher'

type Nav = { to: string; label: string; icon: IconName }

/** Plain words for the tabs (golden rule 8). Phone: five tabs at the bottom. */
const TABS: Nav[] = [
  { to: '/', label: 'Home', icon: 'home' },
  { to: '/guests', label: 'Guests', icon: 'guests' },
  { to: '/page', label: 'My page', icon: 'page' },
  { to: '/photos', label: 'Photos', icon: 'photos' },
  { to: '/more', label: 'More', icon: 'more' },
]

/** Computer sidebar (board AppHomeDesktop): Share gets its own link, More is called Settings. */
const SIDE: Nav[] = [
  ...TABS.slice(0, 4),
  { to: '/share', label: 'Share', icon: 'share' },
  { to: '/more', label: 'Settings', icon: 'settings' },
]

/** Signed-in screens. Sends signed-out people to sign in, and new couples to setup. */
export function RequireAuth() {
  const me = useMe()
  const location = useLocation()
  if (me.isLoading) return <Loading />
  if (me.error) {
    if (me.error instanceof ApiError && me.error.status === 401) {
      return <Navigate to={`/signin?next=${encodeURIComponent(location.pathname)}`} replace />
    }
    return <Navigate to="/signin" replace />
  }
  return <Outlet />
}

export function Shell() {
  const { id, loading } = useCurrentEventId()
  const event = useEvent(id)
  const { many, current } = useManyPages()
  const [pagesOpen, setPagesOpen] = useState(false)
  if (loading) return <Loading />
  if (!id) return <Navigate to="/setup" replace />
  const c = event.data?.content
  return (
    <div className="shell">
      <aside className="sidebar" aria-label="Sidebar">
        <NavLink to="/" className="brand-link" aria-label="Linksmyevent home">
          <Logo size={32} />
        </NavLink>
        {c &&
          (many ? (
            <button
              type="button"
              className="event-badge-btn"
              aria-label={`Switch page: ${current?.title ?? names(c)}`}
              onClick={() => setPagesOpen(true)}
            >
              <EventBadge
                names={names(c)}
                occasion={occasionWord(c.occasion)}
                date={c.mainDate ? shortDate(c.mainDate) : undefined}
              />
              <Icon name="swap" size={18} />
            </button>
          ) : (
            <EventBadge
              names={names(c)}
              occasion={occasionWord(c.occasion)}
              date={c.mainDate ? shortDate(c.mainDate) : undefined}
            />
          ))}
        <nav className="side-nav" aria-label="Sections">
          {SIDE.map((t) => (
            <NavLink key={t.label} to={t.to} end={t.to === '/'} className="side-link">
              <Icon name={t.icon} />
              {t.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="main" id="main">
        <PagePill onOpen={() => setPagesOpen(true)} />
        {/* One frame per page: switching remounts every screen, so nothing of the last page lingers. */}
        <Outlet key={id} />
      </main>
      <PagesSheet open={pagesOpen} onClose={() => setPagesOpen(false)} />
      <nav className="tabbar" aria-label="Main">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.to === '/'} className="tab">
            <span className="tab-ic">
              <Icon name={t.icon} />
            </span>
            {t.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
