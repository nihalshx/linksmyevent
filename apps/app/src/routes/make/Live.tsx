import { OCCASION_LABELS, shortLink } from '@linksmyevent/content'
import { ApiError, errorMessage, ErrorState, Icon, Loading, Logo, useToast } from '@linksmyevent/ui'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { Confetti } from '../../components/Confetti'
import { firstFreeDesign, isLocked } from '../../components/DesignPicker'
import { FeedbackForm } from '../../components/Feedback'
import { LinkForm } from '../../components/LinkForm'
import { api } from '../../lib/api'
import { forgetDraft, KIND, loadDraft, mainFunction, readyDraft, stepPath } from '../../lib/draft'
import {
  ownPageOf,
  rememberEvent,
  useEvent,
  useEvents,
  useRememberedEvent,
  usePublish,
  useEditContent,
  useTemplates,
} from '../../lib/queries'
import { asset, SITE_URL } from '../../lib/site'
import type { EventView } from '../../lib/types'
import { inviteMessage, names, whatsappUrl } from '../../lib/words'

/**
 * Try first, after sign-in (plan 2026-12-02-try-first; boards MakePage, MakePagePhone): the draft
 * becomes the account's page, they choose the link, then go live. A premium design while Plus is locked
 * gets the plan choice; until payments arrive (build roadmap Part 9) the Plus choice links to the plans.
 */

function LiveFrame({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children: ReactNode }) {
  return (
    <div className="make">
      <header className="make-top">
        <div className="make-bar">
          <a href={`${SITE_URL}/`} className="make-home" aria-label="Linksmyevent home">
            <Logo size={28} wordmark />
          </a>
          <span className="make-signed">Signed in · almost done</span>
        </div>
      </header>
      <main className="make-main make-main-one" id="main">
        <section className="make-col" aria-labelledby="make-title">
          <div className="make-card">
            <div className="stack" style={{ gap: 8 }}>
              <h1 id="make-title">{title}</h1>
              {sub && <p className="muted">{sub}</p>}
            </div>
            {children}
          </div>
        </section>
      </main>
    </div>
  )
}

/**
 * /make/live: the draft becomes this account's page, once. An account has one page and one link (owner, 26 Dec
 * 2026), so someone who made a draft and then signed in to an account with a page keeps that page: they can try
 * the new design on it.
 */
export function ImportDraft() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [draft] = useState(loadDraft)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const started = useRef(-1)
  const ready = draft ? readyDraft(draft) : null
  const events = useEvents()
  const own = ownPageOf(events.data, useRememberedEvent())
  const free = Boolean(events.data) && !own
  const [made, setMade] = useState(false)

  useEffect(() => {
    // Strict mode runs effects twice; the ref keeps it to one page per attempt.
    if (!free || !ready?.ok || started.current === attempt) return
    started.current = attempt
    api<{ event: EventView }>('/v1/events/from-draft', { method: 'POST', json: { draft: ready.draft } }).then(
      (res) => {
        setMade(true)
        forgetDraft()
        rememberEvent(res.event.id)
        qc.setQueryData(['event', res.event.id], res.event)
        void qc.invalidateQueries({ queryKey: ['events'] })
        // They chose their link on the Publish step: when the page got it, don't ask again.
        const gotLink = ready.draft.slug !== undefined && res.event.slug === ready.draft.slug
        navigate(`/make/${gotLink ? 'go-live' : 'link'}?e=${res.event.id}`, { replace: true })
      },
      (e: unknown) => {
        // Made on another phone a moment ago: show that page instead.
        if (e instanceof ApiError && e.code === 'one_page') void events.refetch()
        else setError(errorMessage(e))
      },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, free])

  if (!draft) return <Navigate to="/" replace />
  // (The page this screen made a moment ago is on its way to the next one.)
  if (own && !made) return <HavePage id={own.id} title={own.title} design={draft.look.templateId} />
  if (events.error) return <ErrorState error={events.error} retry={() => void events.refetch()} />
  if (!events.data) return <Loading />
  if (ready && !ready.ok) return <Navigate to={stepPath(ready.step)} replace />
  return (
    <LiveFrame title={error ? 'We couldn’t make your page yet' : 'Making your page'}>
      {error ? (
        <>
          <p className="error" role="alert">
            {error}
          </p>
          <div className="make-nav">
            <Link className="btn btn-secondary" to="/make">
              Back to my page
            </Link>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setError(null)
                setAttempt((a) => a + 1)
              }}
            >
              Try again
            </button>
          </div>
        </>
      ) : (
        <Loading label="Making your page" />
      )}
    </LiveFrame>
  )
}

/** They have their page already: keep it, or see it in the design they just picked. */
function HavePage({ id, title, design }: { id: string; title: string; design: string }) {
  const navigate = useNavigate()
  const templates = useTemplates()
  const name = templates.data?.find((t) => t.id === design)?.name
  const go = (to: string) => {
    forgetDraft()
    rememberEvent(id)
    navigate(to, { replace: true })
  }
  return (
    <LiveFrame
      title="You already have your page"
      sub={`${title}. Each account has one page and one link. You can change its design, names and dates any time.`}
    >
      <p className="hint">
        The names, date and functions you just typed are not added to it. You can change them in My page.
      </p>
      <button
        type="button"
        className="btn btn-primary btn-lg btn-block"
        onClick={() => go(`/page?design=${encodeURIComponent(design)}`)}
      >
        {name ? `See my page in ${name}` : 'See my page in this design'}
      </button>
      <button type="button" className="btn btn-secondary btn-lg btn-block" onClick={() => go('/')}>
        Keep my page as it is
      </button>
    </LiveFrame>
  )
}

/** /make/link: the link they share. */
export function MakeLink() {
  const [params] = useSearchParams()
  const id = params.get('e')
  const event = useEvent(id)
  const navigate = useNavigate()
  if (!id) return <Navigate to="/" replace />
  if (event.isLoading) return <Loading />
  if (!event.data) return <ErrorState error={event.error} retry={() => void event.refetch()} />
  return (
    <LiveFrame title="Choose your link" sub="This is what you share. Short and easy to type is best.">
      <LinkForm
        event={event.data}
        submitLabel="Use this link"
        onSaved={() => navigate(`/make/go-live?e=${id}`)}
      />
    </LiveFrame>
  )
}

/** "Haldi", "Haldi and Mehendi", "Haldi, Mehendi and Sangeet" */
const listed = (items: string[]) =>
  items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`

/** /make/go-live: go live, with the plan choice when a premium design is locked. */
export function GoLive() {
  const [params] = useSearchParams()
  const id = params.get('e')
  const event = useEvent(id)
  const templates = useTemplates()
  const { edit, isPending } = useEditContent(id)
  const publish = usePublish(id)
  const navigate = useNavigate()
  const toast = useToast()
  const [choice, setChoice] = useState<'plus' | 'free'>('plus')
  if (!id) return <Navigate to="/" replace />
  if (event.isLoading || templates.isLoading) return <Loading />
  if (!event.data || !templates.data)
    return <ErrorState error={event.error ?? templates.error} retry={() => void event.refetch()} />
  const content = event.data.content
  const current = templates.data.find((t) => t.id === content.look.templateId)
  const locked = current ? isLocked(current, event.data) : false
  const free = firstFreeDesign(templates.data, content.occasion)
  const busy = isPending || publish.isPending

  // Every function starts on the main day's time and place; say so when there is more than one.
  const kind = KIND[content.occasion]
  const main = mainFunction(content.occasion)
  const fnNames = content.functions.map((f) => f.name)
  const others = fnNames.includes(main) ? fnNames.filter((n) => n !== main) : fnNames
  const shared =
    fnNames.length > 1
      ? `${listed(others)} ${others.length === 1 ? 'uses' : 'use'} the ${kind}’s time and place for now. You can change each one in My page.`
      : null

  async function live(look?: { templateId: string; palette: string }) {
    try {
      if (look) await edit((c) => (c.look = { ...c.look, ...look }))
      await publish.mutateAsync()
      navigate(`/make/ready?e=${id}`, { replace: true })
    } catch (e) {
      toast(e instanceof ApiError ? e.message : errorMessage(e), 'error')
    }
  }

  if (!locked || !current)
    return (
      <LiveFrame
        title="Ready to go live"
        sub={
          <>
            {names(content)}’s {OCCASION_LABELS[content.occasion].toLowerCase()} page
            {current && (
              <>
                {' '}
                in {current.name}{' '}
                <span className={current.tier === 'premium' ? 'pill pill-draft' : 'pill'}>
                  {current.tier === 'premium' ? 'Premium' : 'Free'}
                </span>
              </>
            )}
          </>
        }
      >
        {shared && <p className="hint">{shared}</p>}
        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          onClick={() => live()}
          disabled={busy}
        >
          {busy ? 'Making your page live…' : 'Make my page live'}
        </button>
      </LiveFrame>
    )

  return (
    <LiveFrame title="Ready to go live" sub={`${current.name} is a premium design. Choose how to go live:`}>
      <div className="golive-options" role="radiogroup" aria-label="How to go live">
        <button
          type="button"
          role="radio"
          aria-checked={choice === 'plus'}
          className="golive-option"
          onClick={() => setChoice('plus')}
        >
          <span className="golive-name">
            Go live with {current.name} <span className="pill pill-draft">Premium</span>
          </span>
          <span className="small muted">Plus opens every design, including this one.</span>
        </button>
        {free && (
          <button
            type="button"
            role="radio"
            aria-checked={choice === 'free'}
            className="golive-option"
            onClick={() => setChoice('free')}
          >
            <span className="golive-name">
              Go live free with {free.name} <span className="pill">Free</span>
            </span>
            <span className="small muted">Your words stay. You can change the design any time.</span>
          </button>
        )}
      </div>
      {shared && <p className="hint">{shared}</p>}
      {choice === 'plus' || !free ? (
        <a className="btn btn-primary btn-lg btn-block" href={`${SITE_URL}/pricing`}>
          See Plus plans
        </a>
      ) : (
        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          disabled={busy}
          onClick={() => live({ templateId: free.id, palette: free.palettes[0]!.id })}
        >
          {busy ? 'Making your page live…' : 'Go live free'}
        </button>
      )}
    </LiveFrame>
  )
}

/** /make/ready: the page is live. Confetti, the link to copy, the WhatsApp share and a quick word for us. */
export function Ready() {
  const [params] = useSearchParams()
  const id = params.get('e')
  const event = useEvent(id)
  const navigate = useNavigate()
  const toast = useToast()
  // Home opens on this page, even with several pages.
  useEffect(() => {
    if (id && event.data) rememberEvent(id)
  }, [id, event.data])
  if (!id) return <Navigate to="/" replace />
  if (event.isLoading) return <Loading />
  if (!event.data) return <ErrorState error={event.error} retry={() => void event.refetch()} />
  const { url, content } = event.data
  return (
    <div className="setup">
      <Confetti />
      <main className="setup-main screen ready" id="main">
        <picture className="ready-logo">
          {/* The logo draws itself once; with reduced motion it is simply there. */}
          <source media="(prefers-reduced-motion: reduce)" srcSet={asset('brand/me-logo.svg')} />
          <img
            src={asset('brand/me-logo-toplight-draw-once.svg')}
            alt=""
            width="120"
            height="69"
            loading="lazy"
          />
        </picture>
        <div className="stack" style={{ gap: 8, textAlign: 'center' }}>
          <h1>Your page is ready</h1>
          <p className="muted">{names(content)}, share this link with your family and friends.</p>
        </div>
        <div className="link-card ready-link">
          <a href={url} target="_blank" rel="noreferrer" className="link-url">
            {shortLink(url)}
          </a>
          <button
            type="button"
            className="btn btn-white btn-sm"
            onClick={() =>
              navigator.clipboard?.writeText(url).then(
                () => toast('Link copied'),
                () => toast('Copy didn’t work. Press and hold the link instead.', 'error'),
              )
            }
          >
            <Icon name="copy" /> Copy
          </button>
        </div>
        <a
          className="btn btn-whatsapp btn-lg btn-block"
          href={whatsappUrl(inviteMessage(content, url))}
          target="_blank"
          rel="noreferrer"
        >
          <Icon name="chat" /> Share on WhatsApp
        </a>
        <div className="row" style={{ width: '100%' }}>
          <a className="btn btn-secondary btn-block" href={url} target="_blank" rel="noreferrer">
            <Icon name="eye" /> See my page
          </a>
          <button
            type="button"
            className="btn btn-dark btn-block"
            onClick={() => navigate('/', { replace: true })}
          >
            Go to Home
          </button>
        </div>
        <section className="card ready-feedback" aria-label="Your feedback">
          <FeedbackForm source="ready" eventId={id} />
        </section>
      </main>
    </div>
  )
}
