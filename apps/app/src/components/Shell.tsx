import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router'
import { ApiError } from '../lib/api'
import { builderMayOpen, canEdit, isBuilder, isOwner } from '../lib/role'
import { usePickedPlan } from '../lib/picked-plan'
import { rememberEvent, useCurrentEventId, useEvent, useEvents, useMe } from '../lib/queries'
import { Loading } from '@linksmyevent/ui'
import { AccountBar } from './AccountBar'
import { PagesSheet, useManyPages } from './PageSwitcher'
import { SiteFooter } from './SiteFooter'
import { SiteHeader } from './SiteHeader'

/** Signed-in screens. Sends signed-out people to sign in, and new couples to make their page (design first). */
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
  const { pathname } = useLocation()
  const opening = useOpenPage()
  usePickedPlan()
  // Wait for the page itself: until then nobody knows whether this is its owner or our team's builder.
  if (loading || opening || (id && event.isLoading)) return <Loading />
  // Built for you is open before the first page: the page is made when the details are sent.
  if (!id && pathname !== '/more/built-for-you') return <Navigate to="/make" replace />
  // Our team's builder reaches the page's words, design and photos only (Built for you, Part 8d).
  const builder = isBuilder(event.data?.role)
  if (builder && !builderMayOpen(pathname)) return <Navigate to="/page" replace />
  return (
    <div className="shell">
      <SiteHeader pageTitle={event.data?.content.title} />
      {id && <AccountBar />}
      <main className="main" id="main">
        {builder && (
          <div className="builder-note" role="status" data-builder>
            <p>
              You are building this page for a couple. You can change its words, design and photos. Every time
              you open or change it is recorded.
            </p>
            <OtherPages />
          </div>
        )}
        {event.data && !builder && !isOwner(event.data.role) && (
          <HelpingNote title={event.data.content.title} />
        )}
        {/* One frame per page: switching remounts every screen, so nothing of the last page lingers. */}
        <Outlet key={id} />
      </main>
      <SiteFooter />
    </div>
  )
}

/** Our team's builder can't open More, so the way to their own page, or the next one they build, is here. */
function OtherPages() {
  const { many } = useManyPages()
  const [open, setOpen] = useState(false)
  if (!many) return null
  return (
    <>
      <button type="button" className="link-btn" onClick={() => setOpen(true)}>
        Pages you can open
      </button>
      <PagesSheet open={open} onClose={() => setOpen(false)} />
    </>
  )
}

/** A helper always sees whose page this is, and the way back to their own. */
function HelpingNote({ title }: { title: string }) {
  const { own } = useManyPages()
  const navigate = useNavigate()
  return (
    <div className="helping-note" role="status" data-helping>
      <p>You are helping with {title}.</p>
      {own && (
        <button
          type="button"
          className="link-btn"
          onClick={() => {
            rememberEvent(own.id)
            navigate('/')
          }}
        >
          Go to my page
        </button>
      )}
    </div>
  )
}

/** `?open=<page id>` (the link in admin's Built for you list) switches to that page, then leaves the address clean. */
function useOpenPage() {
  const [params, setParams] = useSearchParams()
  const events = useEvents()
  const open = params.get('open')
  useEffect(() => {
    if (!open || (!events.data && !events.error)) return
    if (events.data?.some((e) => e.id === open)) rememberEvent(open)
    const next = new URLSearchParams(params)
    next.delete('open')
    setParams(next, { replace: true })
  }, [open, events.data, events.error, params, setParams])
  return !!open
}

/** Screens that change the page. Viewers (helpers who see replies only, Part 6) go back to Home. */
export function EditorOnly() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  if (event.isLoading) return <Loading />
  if (event.data && !canEdit(event.data.role)) return <Navigate to="/" replace />
  return <Outlet />
}
