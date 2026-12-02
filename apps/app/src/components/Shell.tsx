import { useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { ApiError } from '../lib/api'
import { canEdit } from '../lib/role'
import { useCurrentEventId, useEvent, useMe } from '../lib/queries'
import { Loading } from '@linksmyevent/ui'
import { AccountBar } from './AccountBar'
import { PagePill, PagesSheet } from './PageSwitcher'
import { SiteFooter } from './SiteFooter'
import { SiteHeader } from './SiteHeader'

/** Signed-in screens. Sends signed-out people to sign in, and new couples to setup. */
export function RequireAuth() {
  const me = useMe()
  const location = useLocation()
  if (me.isLoading) return <Loading />
  if (me.error) {
    if (me.error instanceof ApiError && me.error.status === 401) {
      return (
        <Navigate to={`/signin?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
      )
    }
    return <Navigate to="/signin" replace />
  }
  return <Outlet />
}

/** Every account screen wears the website (build roadmap Part 1; boards AppHome, AppHomeDesk): the
 * website's header, the account bar (tabs; on computers also the page's badge and "View my page"), the
 * screen, and the website's footer. */
export function Shell() {
  const { id, loading } = useCurrentEventId()
  const event = useEvent(id)
  const [pagesOpen, setPagesOpen] = useState(false)
  if (loading) return <Loading />
  if (!id) return <Navigate to="/setup" replace />
  return (
    <div className="shell">
      <SiteHeader pageTitle={event.data?.content.title} />
      <PagePill onOpen={() => setPagesOpen(true)} />
      <AccountBar onSwitch={() => setPagesOpen(true)} />
      <main className="main" id="main">
        {/* One frame per page: switching remounts every screen, so nothing of the last page lingers. */}
        <Outlet key={id} />
      </main>
      <SiteFooter />
      <PagesSheet open={pagesOpen} onClose={() => setPagesOpen(false)} />
    </div>
  )
}

/** Screens that change the page. Viewers (helpers who see replies only, Part 6) go back to Home. */
export function EditorOnly() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  if (event.isLoading) return <Loading />
  if (event.data && !canEdit(event.data.role)) return <Navigate to="/" replace />
  return <Outlet />
}
