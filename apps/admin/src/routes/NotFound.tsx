import { Empty } from '@linksmyevent/ui'
import { Link } from 'react-router'

/** An admin address that doesn't exist (a typo or an old link): say so, and offer the way back. */
export default function NotFound() {
  return (
    <div className="screen">
      <Empty icon="search" title="This screen doesn’t exist">
        <p className="muted">The address may have a typo, or the screen has moved.</p>
        <Link className="btn btn-primary" to="/">
          Go to Overview
        </Link>
      </Empty>
    </div>
  )
}
