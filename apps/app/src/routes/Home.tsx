import { replyRoom, shortLink } from '@linksmyevent/content'
import { publishProblems } from '@linksmyevent/content/readiness'
import { Link } from 'react-router'
import { errorMessage, ErrorState, Icon, Loading, useToast } from '@linksmyevent/ui'
import { useState } from 'react'
import { AfterDay } from '../components/AfterDay'
import { AlbumLink } from '../components/AlbumLink'
import { MiniPhone } from '../components/MiniPhone'
import { isBuilder } from '../lib/role'
import { FreeDays } from '../components/FreeDays'
import { useCurrentEventId, useEvent, useGuests, useMe, usePublish, useTemplates } from '../lib/queries'
import { canEdit } from '../lib/role'
import { homeTitle, nextStep, pageSteps } from '../lib/steps'
import { daysUntil, formatWhen } from '../lib/time'
import { inviteMessage, names, occasionWord, whatsappUrl } from '../lib/words'
import { PlansLink } from '../components/PlansLink'

/** Soft tints for the function letters, in order (board AppHome). */
const TINTS = ['#FFF1B8', '#E3F1DF', '#E7E0FA', '#FCE6CC', '#D7ECF0']

export default function Home() {
  const { id } = useCurrentEventId()
  const me = useMe()
  const event = useEvent(id)
  const guests = useGuests(id)
  const publish = usePublish(id)
  const templates = useTemplates()
  const toast = useToast()
  const [copied, setCopied] = useState(false)
  const [allSteps, setAllSteps] = useState(false)

  if (event.isLoading) return <Loading />
  if (event.error || !event.data) return <ErrorState error={event.error} retry={() => event.refetch()} />
  const e = event.data
  const c = e.content
  const live = e.status === 'live'
  const editor = canEdit(e.role)
  const days = daysUntil(c.mainDate)
  const problems = publishProblems(c)
  const s = guests.data?.summary
  const shortUrl = shortLink(e.url)
  const ownName = me.data?.user.name && !me.data.user.name.includes('@') ? me.data.user.name : ''
  // A helper is greeted by their own name (or not at all), never as the couple.
  const myName = ownName || (e.role === 'owner' ? c.people.primary : '')
  const first = myName.trim().split(/\s+/)[0] ?? ''
  const word = occasionWord(c.occasion).toLowerCase()

  async function goLive() {
    try {
      await publish.mutateAsync()
      toast(live ? 'Published. Everyone sees the changes within a minute.' : 'Your page is live!')
    } catch (err) {
      toast(errorMessage(err), 'error')
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(e.url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      toast('Copy didn’t work. Press and hold the link instead.', 'error')
    }
  }

  const todo = pageSteps({
    functions: c.functions.length,
    live,
    story: Boolean(c.story?.text),
    photos: c.album.photos.length > 0 || Boolean(c.cover.photo),
    invited: s?.invited ?? 0,
    replies: s?.replies ?? 0,
  })
  const next = nextStep(todo)
  const template = templates.data?.find((t) => t.id === c.look.templateId)
  const done = todo.filter((t) => t.done).length
  const total = s ? s.coming + s.notComing + s.waiting : 0
  // Free takes 50 replies: tell the couple before (and when) guests are turned away.
  const room = replyRoom(e.limits.replies, s?.replies ?? 0)
  const notes = guests.data
    ? [...guests.data.guests.map((g) => g.reply), ...guests.data.fromPage]
        .filter((r) => r?.message)
        .slice(0, 3)
    : []

  return (
    <div className="screen home">
      <header className="home-head">
        <div>
          <p className="muted">{first ? `Hello, ${first}` : 'Hello'}</p>
          <h1>{e.role === 'owner' ? homeTitle(days, word) : `${names(c)}’s ${word} page`}</h1>
        </div>
      </header>

      {!editor && (
        <section className="card home-alert" aria-label="You are a helper">
          <p className="small">You can see replies. Ask the page owner if something needs to change.</p>
        </section>
      )}
      {editor && !live && (
        <section className="card card-warn home-alert">
          <h2>Your page isn’t live yet</h2>
          {problems.length ? (
            <>
              <p className="small">{problems[0]!.message}</p>
              <Link className="btn btn-dark" to="/page">
                Finish my page
              </Link>
            </>
          ) : (
            <>
              <p className="small">Guests can’t open your link until you make it live.</p>
              <button type="button" className="btn btn-primary" onClick={goLive} disabled={publish.isPending}>
                {publish.isPending ? 'Making it live…' : 'Make my page live'}
              </button>
            </>
          )}
        </section>
      )}
      {editor && <FreeDays event={e} />}
      {editor && <AfterDay event={e} />}
      {editor && live && e.hasUnpublishedChanges && (
        <section className="card card-warn home-alert">
          <div className="spread">
            <p className="small" style={{ fontWeight: 600 }}>
              You have changes that aren’t on your page yet.
            </p>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={goLive}
              disabled={publish.isPending}
            >
              Publish changes
            </button>
          </div>
        </section>
      )}

      <div className="home-grid">
        <div className="home-col">
          {editor && next && (
            <section className="card next-card" aria-labelledby="next-h" data-next={next.id}>
              <div className="spread next-top">
                <p>Your next step</p>
                <p>
                  {done} of {todo.length} done
                </p>
              </div>
              <div className="progress" aria-hidden="true">
                <i style={{ width: `${(done / todo.length) * 100}%` }} />
              </div>
              <h2 id="next-h">{next.title}</h2>
              <p className="small next-why">{next.why}</p>
              <div className="next-actions">
                <Link className="btn btn-primary" to={next.to}>
                  {next.cta}
                </Link>
                <button
                  type="button"
                  className="next-all"
                  aria-expanded={allSteps}
                  aria-controls="all-steps"
                  onClick={() => setAllSteps((x) => !x)}
                >
                  {allSteps ? 'Hide the steps' : `See all ${todo.length} steps`}
                </button>
              </div>
              {allSteps && (
                <ul className="list next-list" id="all-steps">
                  {todo.map((t) => (
                    <li key={t.id}>
                      <Link to={t.to} className="list-row todo" data-done={t.done || undefined}>
                        <span className="todo-mark" aria-hidden="true">
                          {t.done && <Icon name="check" size={14} />}
                        </span>
                        <span className="grow">{t.title}</span>
                        <Icon name="right" size={18} />
                        <span className="sr-only">{t.done ? '(done)' : ''}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <section className="card home-link" aria-labelledby="link-h">
            <div className="link-row">
              <MiniPhone content={c} template={template} />
              <div className="link-text">
                <div className="link-top">
                  <h2 id="link-h">{e.role === 'owner' ? 'Your page' : 'The page'}</h2>
                  <span className={`pill ${live ? 'pill-live' : 'pill-draft'}`}>
                    {live && <i className="live-dot" aria-hidden="true" />}
                    {live ? 'Live' : 'Not live yet'}
                  </span>
                </div>
                <p className="link-big">{shortUrl}</p>
                <a className="text-link" href={e.url} target="_blank" rel="noreferrer">
                  See my page
                </a>
              </div>
            </div>
            <a
              className="btn btn-whatsapp btn-block"
              href={whatsappUrl(inviteMessage(c, e.url))}
              target="_blank"
              rel="noreferrer"
            >
              <Icon name="chat" />
              Share on WhatsApp
            </a>
            <div className="link-two">
              <button type="button" className="btn btn-secondary" onClick={copy}>
                <Icon name="copy" size={18} />
                <span aria-live="polite">{copied ? 'Copied' : 'Copy link'}</span>
              </button>
              <Link className="btn btn-secondary" to="/share">
                <Icon name="qr" size={18} />
                QR card
              </Link>
            </div>
          </section>

          {editor && !isBuilder(e.role) && <AlbumLink />}
        </div>

        <div className="home-col">
          <section className="card replies" aria-labelledby="replies-h">
            <div className="spread">
              <h2 id="replies-h">Replies</h2>
              <Link to="/guests" className="text-link">
                See guests
              </Link>
            </div>
            {guests.isLoading ? (
              <div className="skeleton" style={{ height: 84 }} />
            ) : s && (s.replies > 0 || s.invited > 0) ? (
              <>
                <p className="small muted replies-line">
                  {s.coming} {s.coming === 1 ? 'person is' : 'people are'} coming
                </p>
                <ul className="reply-boxes" aria-label={`${total} in all`}>
                  <li>
                    <Link className="reply-box rb-coming" to="/guests?filter=coming">
                      <strong>{s.coming}</strong> Coming
                    </Link>
                  </li>
                  <li>
                    <Link className="reply-box rb-waiting" to="/guests?filter=waiting">
                      <strong>{s.waiting}</strong> Waiting
                    </Link>
                  </li>
                  <li>
                    <Link className="reply-box rb-no" to="/guests?filter=not_coming">
                      <strong>{s.notComing}</strong> Not coming
                    </Link>
                  </li>
                </ul>
                {editor && s.waiting > 0 && (
                  <Link className="btn btn-outline btn-block" to="/guests?remind=1">
                    <Icon name="chat" size={18} />
                    Remind {s.waiting} who {s.waiting === 1 ? 'has' : 'have'} not replied
                  </Link>
                )}
                {room.state !== 'open' && (
                  <div className="card card-lilac plus-notice" role="status">
                    <p className="plus-notice-title">
                      {room.state === 'full'
                        ? `Your page has all ${e.limits.replies} replies it can take`
                        : `Your page can take ${room.left} more ${room.left === 1 ? 'reply' : 'replies'}`}
                    </p>
                    <p className="small muted">
                      {room.state === 'full'
                        ? 'New guests can’t reply now. Guests who gave their phone number can still change their reply.'
                        : `Free pages take ${e.limits.replies} replies. After that, new guests can’t reply.`}{' '}
                      Plus has no limit.
                    </p>
                    {editor && (
                      <div className="plus-notice-actions">
                        <PlansLink className="btn btn-secondary btn-sm" plan="plus" />
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <p className="small muted">No replies yet. Share your link and they’ll show up here.</p>
            )}
          </section>

          {c.functions.length > 0 && (
            <section className="card fn-card-home" aria-labelledby="fn-h">
              <div className="spread">
                <h2 id="fn-h">Functions</h2>
                {editor && (
                  <Link to="/page/functions" className="text-link">
                    Add or change
                  </Link>
                )}
              </div>
              <ul className="fn-list">
                {c.functions.map((f, i) => (
                  <li key={f.id} className="fn-row">
                    <span
                      className="fn-tile"
                      style={{ background: TINTS[i % TINTS.length] }}
                      aria-hidden="true"
                    >
                      {f.name.trim()[0]?.toUpperCase()}
                    </span>
                    <span className="grow">
                      <strong>{f.name}</strong>
                      <span className="fn-when">
                        {formatWhen(f.startsAt, c.timeZone)}
                        {f.venueName ? `, ${f.venueName}` : ''}
                      </span>
                    </span>
                    {s && f.rsvpEnabled && (
                      <span className="fn-coming">{s.perFunction[f.id]?.coming ?? 0} coming</span>
                    )}
                  </li>
                ))}
              </ul>
              {s && Object.keys(s.food).length > 0 && (
                <div className="row-wrap">
                  {Object.entries(s.food).map(([food, n]) => (
                    <span key={food} className="pill pill-coming">
                      {food}: {n}
                    </span>
                  ))}
                </div>
              )}
            </section>
          )}

          {notes.length > 0 && (
            <section className="card notes-card" aria-labelledby="notes-h">
              <h2 id="notes-h">Notes from guests</h2>
              <ul className="stack" style={{ gap: 12 }}>
                {notes.map((r) => (
                  <li key={r!.id}>
                    <p>“{r!.message}”</p>
                    <p className="xs muted">{r!.name}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
