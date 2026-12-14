import { photoAlbumOf, thankYouOf } from '@linksmyevent/content'
import { errorMessage, Icon, useToast } from '@linksmyevent/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { useAlbumOffered } from '../lib/billing'
import { useWishes } from '../lib/queries'
import { useSaveSettings } from '../lib/settings'
import type { EventView } from '../lib/types'
import { names, occasionWord } from '../lib/words'

/** Today's date ("2027-02-15") where the celebration is. */
export function todayIn(timeZone: string, now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

const dayMonth = (date: string) =>
  new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(
    new Date(`${date}T12:00:00Z`),
  )

const keyFor = (id: string) => `lme-afterday-${id}`
function kept(id: string) {
  try {
    return localStorage.getItem(keyFor(id)) === '1'
  } catch {
    return false
  }
}

/**
 * After the day (build roadmap Part 8, board AfterDay): on Home, once the main day has passed on a live page,
 * offer to turn the page into a thank-you page. "Keep it as it is" hides the offer on this device.
 */
export function AfterDay({ event: e }: { event: EventView }) {
  const thankYou = thankYouOf(e.content).on
  const album = photoAlbumOf(e.content).on
  const past = e.content.mainDate < todayIn(e.content.timeZone ?? 'Asia/Kolkata')
  const [keep, setKeep] = useState(() => kept(e.id))
  const [busy, setBusy] = useState(false)
  const save = useSaveSettings(e.id)
  const toast = useToast()
  const shown = e.status === 'live' && (thankYou || (past && !keep))
  const wishes = useWishes(e.id, shown)
  const albumOffered = useAlbumOffered()
  if (!shown) return null
  const fresh = wishes.data?.counts.new ?? 0

  async function turn(on: boolean) {
    setBusy(true)
    try {
      await save({ thankYou: { on } })
      toast(on ? 'Your page is now a thank-you page.' : 'Your page is the invitation again.')
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  function keepIt() {
    try {
      localStorage.setItem(keyFor(e.id), '1')
    } catch {
      /* private mode: hidden for this visit only */
    }
    setKeep(true)
  }

  return (
    <div className="afterday stack">
      <section className="card afterday-card" aria-labelledby="afterday-h">
        {thankYou ? (
          <>
            <h2 id="afterday-h">Your page is now a thank-you page.</h2>
            <p className="small muted">
              Guests see a thank-you, your photos and their wishes. Replies are closed.
            </p>
            <div className="afterday-actions">
              <a className="btn btn-white" href={e.url} target="_blank" rel="noreferrer">
                See it
              </a>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy}
                onClick={() => void turn(false)}
              >
                Switch back
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="afterday-top">
              <div>
                <h2 id="afterday-h">Congratulations!</h2>
                <p className="small muted">
                  Your {occasionWord(e.content.occasion).toLowerCase()} was on {dayMonth(e.content.mainDate)}
                </p>
              </div>
              <span className="afterday-preview" aria-hidden="true">
                <span className="afterday-preview-kicker">Thank you</span>
                <span className="afterday-preview-names">{names(e.content)}</span>
              </span>
            </div>
            <p className="afterday-ask">Turn your page into a thank-you page?</p>
            <p className="small muted">
              Guests see a thank-you, your photos and their wishes. Replies close.
            </p>
            <div className="afterday-actions">
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => void turn(true)}
              >
                Switch to thank-you page
              </button>
              <button type="button" className="btn btn-secondary" onClick={keepIt}>
                Keep it as it is
              </button>
            </div>
          </>
        )}
      </section>
      <ul className="card list more-group">
        {(albumOffered || album) && (
          <li>
            <Link className="list-row" to="/photos/album">
              <span className="more-icon" style={{ background: '#D7ECF0' }} aria-hidden="true">
                <Icon name="photos" size={20} />
              </span>
              <span className="grow">
                <strong>
                  {album ? 'Your link opens your photo album' : 'Publish your photo album'}{' '}
                  <span className="pill pill-draft album-pro">Pro</span>
                </strong>
                <span className="xs muted">
                  {album ? 'Add photos or show the invitation again' : 'Your link opens the album instead'}
                </span>
              </span>
              <Icon name="right" size={18} />
            </Link>
          </li>
        )}
        <li>
          <Link className="list-row" to="/wishes">
            <span className="more-icon" style={{ background: '#EAE2FA' }} aria-hidden="true">
              <Icon name="heart" size={20} />
            </span>
            <span className="grow">
              <strong>{fresh === 1 ? '1 new wish' : fresh ? `${fresh} new wishes` : 'Wishes'}</strong>
              <span className="xs muted">Read and choose which to show</span>
            </span>
            <Icon name="right" size={18} />
          </Link>
        </li>
        <li>
          <Link className="list-row" to="/photos">
            <span className="more-icon" style={{ background: '#FCE6CC' }} aria-hidden="true">
              <Icon name="photos" size={20} />
            </span>
            <span className="grow">
              <strong>Add your favourite photos</strong>
              <span className="xs muted">They appear on the thank-you page</span>
            </span>
            <Icon name="right" size={18} />
          </Link>
        </li>
      </ul>
    </div>
  )
}
