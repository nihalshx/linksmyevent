import { useState } from 'react'
import { Link } from 'react-router'
import { Icon, Logo } from '@linksmyevent/ui'
import { useMe } from '../lib/queries'
import { SITE_URL } from '../lib/site'
import { AccountMenu } from './AccountMenu'

/** The website's own pages, in the header on computers and in the menu on phones (board AccountMenu). */
export const WEBSITE_LINKS = [
  { label: 'Designs', href: `${SITE_URL}/templates` },
  { label: 'Pricing', href: `${SITE_URL}/pricing` },
  { label: 'Help', href: `${SITE_URL}/contact` },
]

/** The website's header, worn by the account (boards AppHome, AppHomeDesk): logo, the website's links
 * on computers, the account's round initial, and the menu button on phones. */
export function SiteHeader({ pageTitle }: { pageTitle?: string }) {
  const me = useMe()
  const [open, setOpen] = useState(false)
  const user = me.data?.user
  const who = user?.name && !user.name.includes('@') ? user.name : (user?.email ?? '')
  return (
    <header className="site-header no-print">
      <div className="site-bar">
        <a href={`${SITE_URL}/`} className="site-home" aria-label="Linksmyevent home">
          <Logo size={31} wordmark />
        </a>
        <nav className="site-nav" aria-label="Website">
          {WEBSITE_LINKS.map((l) => (
            <a key={l.label} href={l.href}>
              {l.label}
            </a>
          ))}
        </nav>
        <div className="site-actions">
          <Link to="/more" className="site-avatar" aria-label="Your account">
            {(who.trim()[0] ?? '?').toUpperCase()}
          </Link>
          <button
            type="button"
            className="site-menu-btn"
            aria-label="Open menu"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <Icon name="menu" />
          </button>
        </div>
      </div>
      <AccountMenu open={open} onClose={() => setOpen(false)} pageTitle={pageTitle} />
    </header>
  )
}
