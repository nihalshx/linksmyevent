import { useQueryClient } from '@tanstack/react-query'
import { Icon, Loading, Logo, type IconName } from '@linksmyevent/ui'
import { useEffect, useRef } from 'react'
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { api, ApiError, SITE_HOST } from '../lib/api'
import { useMe, useOverview } from '../lib/queries'
import type { Me, Permission } from '../lib/types'
import { ROLE_LABELS } from '../lib/words'

const NAV: { to: string; label: string; icon: IconName; perm: Permission }[] = [
  { to: '/', label: 'Overview', icon: 'overview', perm: 'overview.read' },
  { to: '/people', label: 'People', icon: 'guests', perm: 'users.read' },
  { to: '/pages', label: 'Pages', icon: 'page', perm: 'events.read' },
  { to: '/reports', label: 'Reports', icon: 'flag', perm: 'reports.read' },
  { to: '/designs', label: 'Designs', icon: 'designs', perm: 'templates.read' },
  { to: '/feedback', label: 'Feedback', icon: 'star', perm: 'feedback.read' },
  { to: '/support', label: 'Support', icon: 'chat', perm: 'support.read' },
  { to: '/builds', label: 'Built for you', icon: 'edit', perm: 'builds.manage' },
  { to: '/domains', label: 'Domains', icon: 'share', perm: 'domains.read' },
  { to: '/payments', label: 'Payments', icon: 'log', perm: 'payments.read' },
  { to: '/coupons', label: 'Coupons', icon: 'star', perm: 'coupons.write' },
  { to: '/offers', label: 'Offers', icon: 'star', perm: 'site.edit' },
  { to: '/website', label: 'Website', icon: 'page', perm: 'site.edit' },
  { to: '/blog', label: 'Blog', icon: 'edit', perm: 'site.edit' },
  { to: '/media', label: 'Photos and videos', icon: 'photos', perm: 'site.edit' },
  { to: '/team', label: 'Team and switches', icon: 'shield', perm: 'staff.manage' },
  { to: '/audit', label: 'Audit log', icon: 'log', perm: 'audit.read' },
]

export function useSignOut() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  return async () => {
    await api('/v1/auth/sign-out', { method: 'POST', json: {} }).catch(() => null)
    qc.clear()
    navigate('/signin', { replace: true })
  }
}

/** Signed in, on the team and past 2-step login; otherwise send them to the right step. */
export function RequireStaff() {
  const me = useMe()
  const location = useLocation()
  if (me.isPending) return <Loading />
  if (me.error) {
    const e = me.error
    if (e instanceof ApiError && e.status === 401)
      return (
        <Navigate to={`/signin?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
      )
    return <Blocked error={e} />
  }
  if (!me.data.verified) return <Navigate to="/two-step" replace />
  return <Shell me={me.data} />
}

export function Blocked({ error }: { error: unknown }) {
  const signOut = useSignOut()
  const code = error instanceof ApiError ? error.code : ''
  return (
    <main className="auth screen">
      <div className="auth-card">
        <Logo />
        <div className="stack" style={{ gap: 8 }}>
          <h1>{code === 'not_staff' ? 'This is for our team' : 'You can’t open this yet'}</h1>
          <p className="muted">
            {code === 'not_staff'
              ? `This account isn’t on the Linksmyevent team. Making a page? Use ${SITE_HOST}/account.`
              : error instanceof ApiError
                ? error.message
                : 'Something went wrong. Please try again.'}
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-block" onClick={signOut}>
          Sign out
        </button>
      </div>
    </main>
  )
}

function Shell({ me }: { me: Me }) {
  const overview = useOverview()
  const signOut = useSignOut()
  const stats = overview.data?.stats
  const { pathname } = useLocation()
  const topNav = useRef<HTMLElement>(null)
  const sideNav = useRef<HTMLElement>(null)
  // On a phone the menu is one row that scrolls sideways: bring the screen you are on into view. On a short computer
  // window the side menu scrolls up and down: the same, without moving the page itself.
  useEffect(() => {
    topNav.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'center' })
    const menu = sideNav.current
    const here = menu?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!menu || !here) return
    const box = menu.getBoundingClientRect()
    const at = here.getBoundingClientRect()
    if (at.top < box.top || at.bottom > box.bottom)
      menu.scrollTop += at.top - box.top - (box.height - at.height) / 2
  }, [pathname])
  const badge = (to: string) =>
    to === '/reports'
      ? (stats?.openReports ?? 0)
      : to === '/feedback'
        ? (stats?.newFeedback ?? 0)
        : to === '/support'
          ? (stats?.openSupport ?? 0)
          : 0
  const items = NAV.filter((n) => me.can[n.perm])
  const nav = (place: 'side' | 'top') =>
    items.map((n) => (
      <NavLink
        key={n.to}
        to={n.to}
        end={n.to === '/'}
        className={place === 'side' ? 'side-link' : 'top-link'}
      >
        <Icon name={n.icon} size={20} />
        <span>{n.label}</span>
        {badge(n.to) > 0 && (
          <span className="count" aria-label={`${badge(n.to)} new`}>
            {badge(n.to)}
          </span>
        )}
      </NavLink>
    ))
  return (
    <div className="admin">
      <aside className="sidebar" aria-label="Admin">
        <div className="side-brand">
          <Logo label="Linksmyevent" />
          <span className="admin-tag">Admin</span>
        </div>
        <nav className="side-nav" ref={sideNav}>
          {nav('side')}
        </nav>
        <div className="side-foot">
          <div className="who">
            <strong>{me.user.name || me.user.email.split('@')[0]}</strong>
            <span>{ROLE_LABELS[me.staff.role]}</span>
          </div>
          <button type="button" className="side-link" onClick={signOut}>
            <Icon name="logout" size={20} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>
      <header className="topbar">
        <div className="top-row">
          <div className="side-brand">
            <Logo label="Linksmyevent" />
            <span className="admin-tag">Admin</span>
          </div>
          <button type="button" className="icon-btn icon-btn-dark" onClick={signOut} aria-label="Sign out">
            <Icon name="logout" />
          </button>
        </div>
        <nav className="top-nav" aria-label="Admin" ref={topNav}>
          {nav('top')}
        </nav>
      </header>
      <main className="content">
        <Outlet context={me} />
      </main>
    </div>
  )
}
