import { Icon } from '@linksmyevent/ui'
import { Link } from 'react-router'
import { useAlbumOffered } from '../lib/billing'

/**
 * The way in to the Pro photo album. It sits at the top of Photos and on Home, so nobody has to scroll past
 * every photo spot to find it (owner, 6 Dec 2026: "that is not showing"). Not shown while Pro is closed.
 */
export function AlbumLink() {
  if (!useAlbumOffered()) return null
  return (
    <ul className="card list more-group">
      <li>
        <Link className="list-row" to="/photos/album">
          <span className="more-icon" style={{ background: '#D7ECF0' }} aria-hidden="true">
            <Icon name="photos" size={20} />
          </span>
          <span className="grow">
            <strong>
              Photo album <span className="pill pill-draft album-pro">Pro</span>
            </strong>
            <span className="xs muted">
              Add your photos after each function. After the day, your link opens the album.
            </span>
          </span>
          <Icon name="right" size={18} />
        </Link>
      </li>
    </ul>
  )
}
