import { useQueryClient } from '@tanstack/react-query'
import { Icon, Loading, Logo } from '@linksmyevent/ui'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { api, ApiError, SITE_HOST } from '../lib/api'
import { useMe, useOverview } from '../lib/queries'
import { healthWords, navGroups, searchTarget } from '../lib/overview'
import type { Me } from '../lib/types'
import { ROLE_LABELS } from '../lib/words'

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
          : to === '/builds'
            ? (overview.data?.needs.builds.count ?? 0)
            : 0
  // The menu in groups, what is waiting first (the new look, 15 Dec 2026).
  const groups = navGroups(me.can)
  const link = (n: (typeof groups)[number]['items'][number], place: 'side' | 'top') => (
    <NavLink key={n.to} to={n.to} end={n.to === '/'} className={place === 'side' ? 'side-link' : 'top-link'}>
      <Icon name={n.icon} size={20} />
      <span>{n.label}</span>
      {badge(n.to) > 0 && (
        <span className="count" aria-label={`${badge(n.to)} waiting`}>
          {badge(n.to)}
        </span>
      )}
    </NavLink>
  )
  const health = overview.data ? healthWords(overview.data.ops) : null
  return (
    <div className="admin">
      <aside className="sidebar" aria-label="Admin">
        <div className="side-brand">
          <Logo label="Linksmyevent" />
          <span className="admin-tag">Admin</span>
        </div>
        <nav className="side-nav" ref={sideNav}>
          {groups.map((g) => (
            <div key={g.label ?? 'top'} className="side-group" role="group" aria-label={g.label ?? undefined}>
              {g.label && <p className="side-group-name">{g.label}</p>}
              {g.items.map((n) => link(n, 'side'))}
            </div>
          ))}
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
          {groups.flatMap((g) => g.items).map((n) => link(n, 'top'))}
        </nav>
      </header>
      <main className="content">
        <div className="find-row">
          <FindBox />
          {health && (
            <span className="health-chip" data-tone={health.tone}>
              <Icon name={health.tone === 'ok' ? 'check' : 'alert'} size={16} />
              {health.words}
            </span>
          )}
        </div>
        <Outlet context={me} />
      </main>
    </div>
  )
}

/** The search on top of every screen: it opens People, Pages or Payments with what was typed. */
function FindBox() {
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const go = (e: FormEvent) => {
    e.preventDefault()
    const to = searchTarget(text)
    if (!to) return
    setText('')
    navigate(to)
  }
  return (
    <form className="find" role="search" onSubmit={go}>
      <Icon name="search" size={20} />
      <label className="sr-only" htmlFor="find-all">
        Find a couple, a page link or a receipt number
      </label>
      <input
        id="find-all"
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Find a couple, a page link or a receipt number"
        enterKeyHint="search"
      />
    </form>
  )
}
