import { publishProblems } from '@linksmyevent/content/readiness'
import { Link } from 'react-router'
import { Icon, type IconName } from '../components/Icon'
import { ErrorState, Loading, errorMessage } from '../components/States'
import { useToast } from '../components/Toast'
import { useCurrentEventId, useEvent, useGuests, usePublish } from '../lib/queries'
import { daysLabel, daysUntil, formatDay } from '../lib/time'
import { names } from '../lib/words'

export async function shareLink(url: string, title: string, toast: (m: string, k?: 'ok' | 'error') => void) {
  if (navigator.share) {
    try {
      await navigator.share({ title, url })
      return
    } catch {
      /* cancelled: fall through to copy */
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    toast('Link copied. Paste it in WhatsApp.')
  } catch {
    toast('Copy didn’t work. Press and hold the link instead.', 'error')
  }
}

export default function Home() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const guests = useGuests(id)
  const publish = usePublish(id)
  const toast = useToast()

  if (event.isLoading) return <Loading />
  if (event.error || !event.data) return <ErrorState error={event.error} retry={() => event.refetch()} />
  const e = event.data
  const c = e.content
  const days = daysUntil(c.mainDate)
  const problems = publishProblems(c)
  const s = guests.data?.summary
  const shortUrl = e.url.replace(/^https?:\/\//, '').replace(/\/$/, '')

  async function goLive() {
    try {
      await publish.mutateAsync()
      toast(
        e.status === 'live' ? 'Published. Everyone sees the changes within a minute.' : 'Your page is live!',
      )
    } catch (err) {
      toast(errorMessage(err), 'error')
    }
  }

  const todo: { done: boolean; label: string; to: string; icon: IconName }[] = [
    { done: c.functions.length > 0, label: 'Add your functions', to: '/page/functions', icon: 'calendar' },
    { done: e.status === 'live', label: 'Make your page live', to: '/page', icon: 'eye' },
    { done: Boolean(c.story?.text), label: 'Write a few lines about you', to: '/page/story', icon: 'heart' },
    {
      done: c.album.photos.length > 0 || Boolean(c.cover.photo),
      label: 'Add photos',
      to: '/photos',
      icon: 'photos',
    },
    { done: (s?.invited ?? 0) > 0, label: 'Add your guest list', to: '/guests', icon: 'guests' },
    { done: (s?.replies ?? 0) > 0, label: 'Share your link', to: '/share', icon: 'share' },
  ]
  const left = todo.filter((t) => !t.done).length

  const total = s ? s.coming + s.notComing + s.waiting : 0
  const replyBar = s && total > 0 && (
    <>
      <div
        className="bar"
        role="img"
        aria-label={`${s.coming} people coming, ${s.notComing} not coming, ${s.waiting} still to reply`}
      >
        {s.coming > 0 && <i className="c-coming" style={{ flex: s.coming }} />}
        {s.notComing > 0 && <i className="c-no" style={{ flex: s.notComing }} />}
        {s.waiting > 0 && <i className="c-waiting" style={{ flex: s.waiting }} />}
      </div>
      <div className="legend">
        <span>
          <i className="c-coming" /> {s.coming} coming
        </span>
        <span>
          <i className="c-no" /> {s.notComing} can’t come
        </span>
        <span>
          <i className="c-waiting" /> {s.waiting} waiting
        </span>
      </div>
    </>
  )

  return (
    <div className="screen stack">
      <header className="head">
        <div>
          <h1>{names(c)}</h1>
          <p className="muted">
            {daysLabel(days)} · {formatDay(c.mainDate)}
          </p>
        </div>
        <span className={`pill ${e.status === 'live' ? 'pill-live' : 'pill-draft'}`}>
          {e.status === 'live' ? 'Live' : 'Not live yet'}
        </span>
      </header>

      {e.status !== 'live' && (
        <section className="card card-warn">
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
      {e.status === 'live' && e.hasUnpublishedChanges && (
        <section className="card card-mint">
          <div className="spread">
            <p className="small" style={{ fontWeight: 700 }}>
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

      <div className="grid-2">
        <div className="stack">
          <section className="card card-dark" aria-labelledby="link-h">
            <p id="link-h" className="xs" style={{ color: '#b9c6c0', fontWeight: 700 }}>
              Your link
            </p>
            <a
              href={e.url}
              target="_blank"
              rel="noreferrer"
              style={{
                fontWeight: 800,
                fontSize: 'var(--fs-lg)',
                overflowWrap: 'anywhere',
                color: 'var(--mint-accent)',
              }}
            >
              {shortUrl}
            </a>
            <div className="home-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => shareLink(e.url, c.title, toast)}
              >
                <Icon name="share" /> Share
              </button>
              <a className="btn btn-sm home-ghost" href={e.url} target="_blank" rel="noreferrer">
                <Icon name="eye" /> View
              </a>
              <Link className="btn btn-sm home-ghost" to="/share">
                <Icon name="qr" /> QR
              </Link>
            </div>
          </section>

          <section className="card" aria-labelledby="replies-h">
            <div className="spread">
              <h2 id="replies-h">Replies</h2>
              {s && (
                <span className="small muted">
                  {s.invited ? `${s.invited} on your list` : `${s.replies} so far`}
                </span>
              )}
            </div>
            {guests.isLoading ? (
              <div className="skeleton" style={{ height: 60 }} />
            ) : s && (s.replies > 0 || s.invited > 0) ? (
              <>
                <p>
                  <strong style={{ fontSize: 34, letterSpacing: '-0.04em' }}>{s.coming}</strong>{' '}
                  <span className="muted">{s.coming === 1 ? 'person is' : 'people are'} coming</span>
                </p>
                {replyBar}
                {s.waiting > 0 && (
                  <Link className="btn btn-whatsapp" to="/guests?remind=1">
                    <Icon name="chat" /> Remind {s.waiting} on WhatsApp
                  </Link>
                )}
              </>
            ) : (
              <p className="small muted">No replies yet. Share your link and they’ll show up here.</p>
            )}
          </section>

          {s && c.functions.length > 1 && s.replies > 0 && (
            <section className="card" aria-labelledby="fn-h">
              <h2 id="fn-h">Coming to each function</h2>
              <ul className="stack" style={{ gap: 10 }}>
                {c.functions
                  .filter((f) => f.rsvpEnabled)
                  .map((f) => {
                    const n = s.perFunction[f.id]?.coming ?? 0
                    const max = Math.max(1, ...Object.values(s.perFunction).map((x) => x.coming))
                    return (
                      <li key={f.id} className="fn-count">
                        <span>{f.name}</span>
                        <span className="fn-track">
                          <i style={{ width: `${(n / max) * 100}%` }} />
                        </span>
                        <strong>{n}</strong>
                      </li>
                    )
                  })}
              </ul>
              {Object.keys(s.food).length > 0 && (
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
        </div>

        <div className="stack">
          <section className="card" aria-labelledby="todo-h">
            <div className="spread">
              <h2 id="todo-h">To do</h2>
              <span className="small muted">{left ? `${left} left` : 'All done'}</span>
            </div>
            <ul className="list">
              {todo.map((t) => (
                <li key={t.label}>
                  <Link to={t.to} className="list-row todo" data-done={t.done || undefined}>
                    <span className="todo-mark" aria-hidden="true">
                      {t.done && <Icon name="check" size={16} />}
                    </span>
                    <span className="grow">{t.label}</span>
                    {!t.done && <Icon name="right" size={20} />}
                    <span className="sr-only">{t.done ? '(done)' : ''}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          {guests.data && guests.data.guests.some((g) => g.reply?.message) && (
            <section className="card" aria-labelledby="notes-h">
              <h2 id="notes-h">Notes from guests</h2>
              <ul className="stack" style={{ gap: 12 }}>
                {[...guests.data.guests.map((g) => g.reply), ...guests.data.fromPage]
                  .filter((r) => r?.message)
                  .slice(0, 3)
                  .map((r) => (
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
