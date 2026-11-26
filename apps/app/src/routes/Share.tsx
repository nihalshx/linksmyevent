import { useEffect, useMemo, useState } from 'react'
import { TextArea } from '../components/Field'
import { Icon } from '../components/Icon'
import { ErrorState, Loading } from '../components/States'
import { useToast } from '../components/Toast'
import { useCurrentEventId, useEvent } from '../lib/queries'
import { download, qrMatrix, qrPath, qrPdf, qrPng } from '../lib/qr'
import { inviteMessage, names, whatsappUrl } from '../lib/words'
import { shareLink } from './Home'

export default function Share() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const toast = useToast()
  const [message, setMessage] = useState('')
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

  return (
    <div className="screen stack">
      <header className="head">
        <div>
          <h1>Share your page</h1>
          <p className="muted">Send it on WhatsApp, or print the QR code on your card.</p>
        </div>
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
          <section className="card">
            <h2>Your link</h2>
            <p className="link-url" style={{ fontSize: 'var(--fs-lg)' }}>
              {url.replace(/^https?:\/\//, '').replace(/\/$/, '')}
            </p>
            <div className="row">
              <button
                type="button"
                className="btn btn-secondary btn-block"
                onClick={() =>
                  navigator.clipboard?.writeText(url).then(
                    () => toast('Link copied'),
                    () => toast('Copy didn’t work. Press and hold the link instead.', 'error'),
                  )
                }
              >
                <Icon name="copy" /> Copy
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-block"
                onClick={() => shareLink(url, c.title, toast)}
              >
                <Icon name="share" /> Share
              </button>
            </div>
          </section>
          <section className="card">
            <h2>WhatsApp message</h2>
            <TextArea
              label="Change the words if you like"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={5}
            />
            <a
              className="btn btn-whatsapp btn-lg"
              href={whatsappUrl(message)}
              target="_blank"
              rel="noreferrer"
            >
              <Icon name="chat" /> Open WhatsApp
            </a>
            <p className="xs muted">
              WhatsApp opens with this message ready. Pick a chat or your family group and press send.
            </p>
          </section>
        </div>
        <section className="card qr-card">
          <h2>QR code for printed cards</h2>
          <svg
            className="qr"
            viewBox={`-4 -4 ${matrix.length + 8} ${matrix.length + 8}`}
            role="img"
            aria-label={`QR code that opens ${url}`}
            shapeRendering="crispEdges"
          >
            <rect x="-4" y="-4" width={matrix.length + 8} height={matrix.length + 8} fill="#fff" />
            <path d={qrPath(matrix)} fill="#0B0F0D" />
          </svg>
          <p className="small muted" style={{ textAlign: 'center' }}>
            Guests point their phone camera at it and your page opens. Print it at least 2.5 cm wide.
          </p>
          <div className="row">
            <button
              type="button"
              className="btn btn-secondary btn-block"
              onClick={async () => download(await qrPng(url), `${slug}-qr.png`)}
            >
              <Icon name="download" /> PNG
            </button>
            <button
              type="button"
              className="btn btn-dark btn-block"
              onClick={() => download(qrPdf(url, names(c), 'You are invited'), `${slug}-card.pdf`)}
            >
              <Icon name="download" /> A6 card (PDF)
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
