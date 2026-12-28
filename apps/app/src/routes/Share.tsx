import { shortLink } from '@linksmyevent/content'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ErrorState, Icon, Loading, TextArea, useToast } from '@linksmyevent/ui'
import { useCurrentEventId, useEvent } from '../lib/queries'
import { canEdit } from '../lib/role'
import {
  download,
  HEART_PATH,
  QR_HEART,
  QR_INK,
  qrEyes,
  qrHeart,
  qrMatrix,
  qrPath,
  qrPdf,
  qrPng,
} from '../lib/qr'
import { inviteMessage, names, occasionWord, whatsappUrl } from '../lib/words'

export default function Share() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const toast = useToast()
  const [message, setMessage] = useState('')
  const [editing, setEditing] = useState(false)
  const url = event.data?.url ?? ''
  const matrix = useMemo(() => (url ? qrMatrix(url) : null), [url])

  useEffect(() => {
    if (event.data && !message) setMessage(inviteMessage(event.data.content, event.data.url))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.data])

  if (event.isLoading) return <Loading />
  if (event.error || !event.data || !matrix) return <ErrorState error={event.error} />
  const c = event.data.content
  const slug = event.data.slug

  const short = shortLink(url)
  const heart = qrHeart(matrix.length)
  // What the card says, on screen and in both downloads.
  const card = {
    kicker: `Scan to see our ${occasionWord(c.occasion).toLowerCase()} page`,
    names: names(c),
    date: new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${c.mainDate}T12:00:00Z`)),
    link: short,
  }

  return (
    <div className="screen stack share">
      <header className="head">
        <h1>Share your page</h1>
      </header>
      {event.data.status !== 'live' && (
        <section className="card card-warn">
          <p className="small">
            Your page isn’t live yet, so the link won’t open for guests. Make it live from Home or My page
            first.
          </p>
        </section>
      )}
      <p className="muted share-sub">One link for everyone you invite.</p>
      <div className="grid-2">
        <div className="stack">
          <section className="card share-link" aria-labelledby="share-link-h">
            <p id="share-link-h" className="link-label">
              Your link
            </p>
            <p className="link-big">{short}</p>
            <button
              type="button"
              className="btn btn-dark btn-block"
              onClick={() =>
                navigator.clipboard?.writeText(url).then(
                  () => toast('Link copied'),
                  () => toast('Copy didn’t work. Press and hold the link instead.', 'error'),
                )
              }
            >
              <Icon name="copy" size={18} /> Copy link
            </button>
          </section>
          <section className="card share-wa" aria-labelledby="message-h">
            <h2 id="message-h">Send on WhatsApp</h2>
            <p className="small muted">This message goes with your link.</p>
            {editing ? (
              <TextArea
                label="Change the words if you like"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={6}
              />
            ) : (
              <p className="message-bubble">{message}</p>
            )}
            <a
              className="btn btn-whatsapp btn-block"
              href={whatsappUrl(message)}
              target="_blank"
              rel="noreferrer"
            >
              <Icon name="chat" /> Share on WhatsApp
            </a>
            <button type="button" className="link-btn share-edit" onClick={() => setEditing((x) => !x)}>
              {editing ? 'Done' : 'Change the words'}
            </button>
            <p className="xs muted">Pick a chat or your family group and press send.</p>
          </section>
          <section className="card more-group share-more">
            <ul className="list">
              {canEdit(event.data.role) && (
                <li>
                  <Link className="list-row" to="/page/save-the-date">
                    <span className="more-icon" style={{ background: '#DDF0E3' }} aria-hidden="true">
                      <Icon name="calendar" size={20} />
                    </span>
                    <span className="grow">
                      <strong>Save-the-date first</strong>
                      <span className="xs muted">A short page now, the full invitation later</span>
                    </span>
                    <Icon name="right" size={18} />
                  </Link>
                </li>
              )}
              <li>
                <Link className="list-row" to="/guests?filter=waiting">
                  <span className="more-icon" style={{ background: '#FFF0D1' }} aria-hidden="true">
                    <Icon name="guests" size={20} />
                  </span>
                  <span className="grow">
                    <strong>Remind guests</strong>
                    <span className="xs muted">See who has not replied yet</span>
                  </span>
                  <Icon name="right" size={18} />
                </Link>
              </li>
            </ul>
          </section>
        </div>
        <section className="card qr-card" aria-labelledby="qr-h">
          <h2 id="qr-h">QR card</h2>
          <p className="small muted">Put it on printed cards, the welcome board or the cake table.</p>
          <div className="qr-sample">
            <p className="qr-kicker">{card.kicker}</p>
            <p className="qr-names">{card.names}</p>
            <p className="qr-date">{card.date}</p>
            <svg
              className="qr"
              viewBox={`-3 -3 ${matrix.length + 6} ${matrix.length + 6}`}
              role="img"
              aria-label={`QR code that opens ${url}`}
            >
              <rect x="-3" y="-3" width={matrix.length + 6} height={matrix.length + 6} rx="2.6" fill="#fff" />
              <path d={qrPath(matrix)} fill={QR_INK} />
              {qrEyes(matrix.length).map((e) => (
                <g key={`${e.x}-${e.y}`}>
                  <rect x={e.x} y={e.y} width="7" height="7" rx="2.1" fill={QR_INK} />
                  <rect x={e.x + 1} y={e.y + 1} width="5" height="5" rx="1.4" fill="#fff" />
                  <rect x={e.x + 2} y={e.y + 2} width="3" height="3" rx="0.9" fill={QR_INK} />
                </g>
              ))}
              <path
                d={HEART_PATH}
                fill={QR_HEART}
                transform={`translate(${heart.at + 0.5} ${heart.at + 0.5}) scale(${heart.size - 1})`}
              />
            </svg>
            <p className="qr-hint">Point your phone camera here</p>
            <p className="qr-link">{short}</p>
          </div>
          <p className="xs muted" style={{ textAlign: 'center' }}>
            Guests point their phone camera at it and your page opens. Print it at least 2.5 cm wide.
          </p>
          <div className="share-actions">
            <button
              type="button"
              className="btn btn-dark"
              onClick={() =>
                download(qrPdf(url, card.names, 'You are invited', card.date), `${slug}-card.pdf`)
              }
            >
              Download PDF
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={async () => download(await qrPng(url, card), `${slug}-qr.png`)}
            >
              Download image
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
