import { SITE_URL } from '../lib/site'
import { Logo } from '@linksmyevent/ui'

const LINKS = [
  { label: 'Designs', href: '/templates' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Ideas', href: '/ideas' },
  { label: 'Help', href: '/contact' },
  { label: 'Privacy', href: '/privacy' },
  { label: 'Terms', href: '/terms' },
]

/** The website's compact footer under every account screen (boards AppHome, AppHomeDesk; light look, 3 Dec 2026). */
export function SiteFooter() {
  return (
    <footer className="site-footer no-print">
      <a className="site-footer-home" href={SITE_URL || '/'} aria-label="Linksmyevent home">
        <Logo size={26} wordmark />
      </a>
      <nav aria-label="Linksmyevent">
        {LINKS.map((l) => (
          <a key={l.label} href={`${SITE_URL}${l.href}`}>
            {l.label}
          </a>
        ))}
      </nav>
      <p>© {new Date().getFullYear()} Linksmyevent</p>
    </footer>
  )
}
