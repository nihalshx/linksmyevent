import { shortLink } from '@linksmyevent/content'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ErrorState, Icon, Loading, TextArea, useToast } from '@linksmyevent/ui'
import { useCurrentEventId, useEvent } from '../lib/queries'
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
      <Link to="/" className="icon-btn share-back" aria-label="Back to Home">
        <Icon name="back" />
      </Link>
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
      <div className="grid-2">
        <div className="stack">
          <section className="share-link" aria-labelledby="share-link-h">
            <p id="share-link-h" className="link-label">
              Your link
            </p>
            <p className="link-big">{short}</p>
            <div className="share-actions">
              <button
                type="button"
                className="btn btn-white"
                onClick={() =>
                  navigator.clipboard?.writeText(url).then(
                    () => toast('Link copied'),
                    () => toast('Copy didn’t work. Press and hold the link instead.', 'error'),
                  )
                }
              >
                Copy link
              </button>
              <a className="btn btn-whatsapp" href={whatsappUrl(message)} target="_blank" rel="noreferrer">
                WhatsApp
              </a>
            </div>
          </section>
          <section className="card" aria-labelledby="message-h">
            <div className="spread">
              <h2 id="message-h">Message</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setEditing((x) => !x)}
              >
                {editing ? 'Done' : 'Edit'}
              </button>
            </div>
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
            <p className="xs muted">
              WhatsApp opens with this message ready. Pick a chat or your family group and press send.
            </p>
          </section>
        </div>
        <section className="card qr-card" aria-labelledby="qr-h">
          <h2 id="qr-h">QR card for print</h2>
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
