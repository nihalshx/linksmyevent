import { SITE_URL } from '../lib/site'

const LINKS = [
  { label: 'Designs', href: '/templates' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Help', href: '/contact' },
  { label: 'Privacy', href: '/privacy' },
  { label: 'Terms', href: '/terms' },
]

/** The website's footer under every account screen (boards AppHome, AppHomeDesk). */
export function SiteFooter() {
  return (
    <footer className="site-footer no-print">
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
