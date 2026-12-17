import { shortLink } from '@linksmyevent/content'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ErrorState, Icon, Loading, TextArea, useToast } from '@linksmyevent/ui'
import { useCurrentEventId, useEvent } from '../lib/queries'
import { canEdit } from '../lib/role'
import { download, qrMatrix, qrPath, qrPdf, qrPng } from '../lib/qr'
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
            <p className="xs">Scan to see our {occasionWord(c.occasion).toLowerCase()} page</p>
            <p className="qr-names">{names(c)}</p>
            <svg
              className="qr"
              viewBox={`-4 -4 ${matrix.length + 8} ${matrix.length + 8}`}
              role="img"
              aria-label={`QR code that opens ${url}`}
              shapeRendering="crispEdges"
            >
              <rect x="-4" y="-4" width={matrix.length + 8} height={matrix.length + 8} fill="#fff" />
              <path d={qrPath(matrix)} fill="#231815" />
            </svg>
            <p className="xs">{short}</p>
          </div>
          <p className="xs muted" style={{ textAlign: 'center' }}>
            Guests point their phone camera at it and your page opens. Print it at least 2.5 cm wide.
          </p>
          <div className="share-actions">
            <button
              type="button"
              className="btn btn-dark"
              onClick={() => download(qrPdf(url, names(c), 'You are invited'), `${slug}-card.pdf`)}
            >
              Download PDF
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={async () => download(await qrPng(url), `${slug}-qr.png`)}
            >
              Download image
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
