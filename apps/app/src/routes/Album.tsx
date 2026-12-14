import { dayWords, photoAlbumOf } from '@linksmyevent/content'
import { errorMessage, ErrorState, Icon, Loading, Toggle, useToast } from '@linksmyevent/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { AlbumDownload } from '../components/AlbumDownload'
import { AlbumFaces } from '../components/AlbumFaces'
import { useAlbumOffered } from '../lib/billing'
import { albumPhotoUrl, photosWord, sectionKey, sizeWord, useAlbum } from '../lib/album'
import { useCurrentEventId, useEvent } from '../lib/queries'
import { useSaveSettings } from '../lib/settings'
import { occasionWord } from '../lib/words'
import { PlansLink } from '../components/PlansLink'

/**
 * The photo album (build roadmap Part 8d, boards AlbumBuilder and AlbumBuilderDesk): every photo of the
 * celebration by function, and the switch that makes the page link open the album after the day.
 */
export default function Album() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const album = useAlbum(id)
  const offered = useAlbumOffered()
  const save = useSaveSettings(id)
  const toast = useToast()
  const [busy, setBusy] = useState(false)

  if (event.isLoading || album.isLoading) return <Loading />
  if (event.error || album.error || !event.data || !album.data || !id)
    return (
      <ErrorState
        error={event.error ?? album.error}
        retry={() => void Promise.all([event.refetch(), album.refetch()])}
      />
    )
  const e = event.data
  const a = album.data
  const now = photoAlbumOf(e.content)
  const occasion = occasionWord(e.content.occasion).toLowerCase()
  const link = e.url.replace(/^https?:\/\//, '').replace(/\/$/, '')

  async function change(settings: Parameters<typeof save>[0], done: string) {
    setBusy(true)
    try {
      await save(settings)
      toast(done)
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }
  const publish = (on: boolean) =>
    change(
      { photoAlbum: { on } },
      on ? 'Your link now opens the album.' : 'Your link shows the invitation again.',
    )

  return (
    <div className="screen stack album">
      <Link className="link-btn back-link" to="/photos">
        <Icon name="back" size={18} /> Photos
      </Link>
      <header className="stack" style={{ gap: 6 }}>
        <h1>
          Photo album <span className="pill pill-draft album-pro">Pro</span>
        </h1>
        <p className="muted">
          All your {occasion} photos in one place. After the day, your link opens this album.
        </p>
      </header>

      {!a.allowed ? (
        <section className="card stack album-locked" aria-labelledby="album-locked-h">
          <h2 id="album-locked-h">
            <Icon name="lock" size={18} /> The photo album is part of Pro
          </h2>
          <ul className="small">
            <li>Up to 10 GB of photos, sorted by function.</li>
            <li>After the day, your page link opens the album.</li>
            <li>Guests find their own photos by face, and download them if you allow it.</li>
          </ul>
          {offered ? (
            <PlansLink className="btn btn-primary" plan="pro">
              See the plans
            </PlansLink>
          ) : (
            <p className="muted">Pro isn’t offered right now.</p>
          )}
        </section>
      ) : (
        <>
          <section className="spots-count" aria-live="polite">
            <p>
              <b>{photosWord(a.photos)}</b>
              <span className="muted">
                {' '}
                · {sizeWord(a.bytes)} of {sizeWord(a.limit)}
              </span>
            </p>
            <div className="fn-track" aria-hidden="true">
              <i style={{ width: `${Math.min(100, (a.bytes / a.limit) * 100)}%`, animation: 'none' }} />
            </div>
          </section>

          <section className="card stack" aria-labelledby="album-sections-h">
            <div>
              <h2 id="album-sections-h" className="spots-title">
                Sections
              </h2>
              <p className="small muted">One for each function. Add photos to each.</p>
            </div>
            <ul className="list album-sections">
              {a.sections.map((s) => (
                <li key={sectionKey(s.id)}>
                  <Link className="list-row" to={`/photos/album/${sectionKey(s.id)}`}>
                    <span className="album-thumb" aria-hidden="true">
                      {s.cover ? (
                        <img src={albumPhotoUrl(id, s.cover)} alt="" loading="lazy" />
                      ) : (
                        <Icon name="photos" size={20} />
                      )}
                    </span>
                    <span className="grow">
                      <strong>{s.name}</strong>
                      <span className="xs muted">{s.photos ? photosWord(s.photos) : 'No photos yet'}</span>
                    </span>
                    <span className="album-add">{s.photos ? 'Open' : 'Add photos'}</span>
                    <Icon name="right" size={18} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <AlbumFaces event={e} />

          <section className="card settings-group">
            <Toggle
              label="Guests can download photos"
              hint="Full size, one photo or a whole function at a time."
              checked={e.content.album.allowDownload}
              onChange={(v) =>
                void change(
                  { allowDownload: v },
                  v ? 'Guests can download photos.' : 'Guests can’t download photos.',
                )
              }
            />
          </section>

          <AlbumDownload eventId={id} count={a.photos} />

          <section className="card stack album-publish" aria-labelledby="album-publish-h">
            {now.on ? (
              <>
                <h2 id="album-publish-h">Your link now opens the album.</h2>
                <p className="small muted">{link}</p>
                <div className="afterday-actions">
                  <a className="btn btn-primary" href={e.url} target="_blank" rel="noreferrer">
                    Open the album
                  </a>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={busy}
                    onClick={() => void publish(false)}
                  >
                    Show the invitation again
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2 id="album-publish-h">Publish the album</h2>
                {e.status !== 'live' ? (
                  <p className="small muted">
                    Your page is not live yet. <Link to="/page">Make it live</Link> first, then publish the
                    album here.
                  </p>
                ) : !a.canPublish ? (
                  <p className="small muted">
                    You can publish any time after your {occasion} day, {dayWords(e.content.mainDate)}.
                  </p>
                ) : (
                  <>
                    <p className="small">
                      Your link <b>{link}</b> will open the album instead of the invitation. You can switch
                      back any time.
                    </p>
                    {a.photos === 0 && <p className="small muted">Add photos to a section first.</p>}
                    <div className="afterday-actions">
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={busy || a.photos === 0}
                        onClick={() => void publish(true)}
                      >
                        Publish album
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </section>
        </>
      )}
    </div>
  )
}
