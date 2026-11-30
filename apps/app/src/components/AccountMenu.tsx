import { Link } from 'react-router'
import { Sheet } from '@linksmyevent/ui'
import { useSignOut } from '../lib/auth'
import { WEBSITE_LINKS } from './SiteHeader'

/** The account's screens in the phone menu (board AccountMenu). Page settings get their own screen in Part 5. */
const ACCOUNT_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/guests', label: 'Guests' },
  { to: '/page', label: 'My page' },
  { to: '/photos', label: 'Photos' },
  { to: '/share', label: 'Share' },
  { to: '/more', label: 'Page settings' },
  { to: '/more', label: 'Your pages and more' },
]

/** The website's menu when signed in: the account's screens, the website's pages, and Sign out. */
export function AccountMenu({
  open,
  onClose,
  pageTitle,
}: {
  open: boolean
  onClose: () => void
  pageTitle?: string
}) {
  const signOut = useSignOut()
  return (
    <Sheet open={open} title="Your account" onClose={onClose}>
      {pageTitle && <p className="muted menu-page">{pageTitle}</p>}
      <ul className="menu-list" role="list">
        {ACCOUNT_LINKS.map((l) => (
          <li key={l.label}>
            <Link to={l.to} onClick={onClose}>
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
      <p className="menu-group">Linksmyevent</p>
      <ul className="menu-list" role="list">
        {WEBSITE_LINKS.map((l) => (
          <li key={l.label}>
            <a href={l.href}>{l.label}</a>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-secondary btn-block" onClick={signOut}>
        Sign out
      </button>
    </Sheet>
  )
}
