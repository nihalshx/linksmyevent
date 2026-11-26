/**
 * Slugs nobody can take (docs/01-architecture.md). Includes every path the marketing site
 * uses, because linksmyevent.com/<slug> and the site share one host.
 */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  // from the architecture doc
  'www', 'app', 'api', 'admin', 'studio', 'mail', 'help', 'support', 'blog', 'pricing', 'templates',
  'login', 'signup', 'static', 'assets', 'cdn', 'status', 'docs',
  // marketing site routes (now and planned in phases 2-3)
  'about', 'contact', 'features', 'privacy', 'terms', 'refund-policy', 'legal', 'careers', 'press',
  'wedding-website', 'birthday-invitation-link', 'engagement-invitation', 'baby-shower-invitation',
  'anniversary-invitation', 'vs', 'guides', 'faq', 'sitemap', 'robots', 'favicon', 'og', 'images',
  'fonts', 'manifest', '404', '500', 'search', 'home', 'index',
  // infrastructure and auth
  'staging', 'dev', 'test', 'demo', 'preview', 'auth', 'oauth', 'callback', 'logout', 'signin',
  'sign-in', 'sign-up', 'register', 'account', 'settings', 'billing', 'checkout', 'invoice', 'webhooks',
  'smtp', 'imap', 'pop', 'ftp', 'ns1', 'ns2', 'mx', 'email', 'hello', 'noreply', 'no-reply',
  'postmaster', 'abuse', 'security', 'root', 'system', 'null', 'undefined',
  // brand and trust (stop impersonation)
  'linksmyevent', 'links-my-event', 'official', 'team', 'staff', 'verify', 'verified', 'bank', 'kyc',
  'otp', 'payment', 'payments', 'refund', 'upi', 'paytm', 'phonepe', 'gpay', 'whatsapp', 'google',
  'instagram', 'facebook', 'youtube',
])

/** A short list of abusive words. Kept small and plain; moderators extend it in admin later. */
export const BLOCKED_WORDS: readonly string[] = [
  'fuck', 'shit', 'bitch', 'cunt', 'porn', 'nude', 'rape', 'nazi',
  'chutiya', 'madarchod', 'bhenchod', 'behenchod', 'randi', 'gandu', 'bhosdi', 'lauda',
]

export function isReservedSlug(slug: string): boolean {
  const s = slug.toLowerCase()
  if (RESERVED_SLUGS.has(s)) return true
  if (s.startsWith('_') || s.startsWith('.')) return true
  return containsBlockedWord(s)
}

export function containsBlockedWord(s: string): boolean {
  const flat = s.toLowerCase().replace(/[^a-z]/g, '')
  return BLOCKED_WORDS.some((w) => flat.includes(w))
}
