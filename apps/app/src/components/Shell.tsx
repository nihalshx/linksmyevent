import { NavLink, Navigate, Outlet, useLocation } from 'react-router'
import { ApiError } from '../lib/api'
import { useCurrentEventId, useEvent, useMe } from '../lib/queries'
import { Icon, type IconName, Loading, Logo } from '@linksmyevent/ui'

/** Plain words for the tabs (golden rule 8). */
const TABS: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Home', icon: 'home' },
  { to: '/guests', label: 'Guests', icon: 'guests' },
  { to: '/page', label: 'My page', icon: 'page' },
  { to: '/photos', label: 'Photos', icon: 'photos' },
  { to: '/more', label: 'More', icon: 'more' },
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
  if (loading) return <Loading />
  if (!id) return <Navigate to="/setup" replace />
  const names = event.data?.content.people
  return (
    <div className="shell">
      <aside className="sidebar" aria-label="Main">
        <NavLink
          to="/"
          className="brand-link"
          style={{ textDecoration: 'none' }}
          aria-label="Linksmyevent home"
        >
          <Logo />
        </NavLink>
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.to === '/'} className="side-link">
            <Icon name={t.icon} />
            {t.label}
          </NavLink>
        ))}
        {names && (
          <div className="side-foot">
            <p className="xs muted">Working on</p>
            <p style={{ fontWeight: 800 }}>
              {names.primary}
              {names.secondary ? ` & ${names.secondary}` : ''}
            </p>
          </div>
        )}
      </aside>
      <main className="main" id="main">
        <Outlet />
      </main>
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
