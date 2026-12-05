/**
 * Slugs nobody can take (docs/01-architecture.md). Includes every path the marketing site
 * uses, because linksmyevent.com/<slug> and the site share one host.
 */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  // from the architecture doc
  'www',
  'app',
  'api',
  'admin',
  'studio',
  'mail',
  'help',
  'support',
  'blog',
  'pricing',
  'templates',
  'login',
  'signup',
  'static',
  'assets',
  'cdn',
  'status',
  'docs',
  // marketing site routes (now and planned in phases 2-3)
  'about',
  'contact',
  'features',
  'privacy',
  'terms',
  'refund-policy',
  'refunds',
  'legal',
  'careers',
  'press',
  'wedding-website',
  'birthday-invitation-link',
  'engagement-invitation',
  'baby-shower-invitation',
  'anniversary-invitation',
  'vs',
  'guides',
  'faq',
  'sitemap',
  'robots',
  'favicon',
  'og',
  'images',
  'fonts',
  'manifest',
  '404',
  '500',
  'search',
  'home',
  'index',
  // planned website pages (build roadmap, 30 Nov 2026)
  'make',
  'try',
  'reviews',
  'our-story',
  'story',
  'invitation-guide',
  'guide',
  'ideas',
  'celebrations',
  'designs',
  'compare',
  'offer',
  'offers',
  'menu',
  // infrastructure and auth
  'staging',
  'dev',
  'test',
  'demo',
  'preview',
  'auth',
  'oauth',
  'callback',
  'logout',
  'signin',
  'sign-in',
  'sign-up',
  'register',
  'account',
  'settings',
  'billing',
  'checkout',
  'invoice',
  'webhooks',
  'smtp',
  'imap',
  'pop',
  'ftp',
  'ns1',
  'ns2',
  'mx',
  'email',
  'hello',
  'noreply',
  'no-reply',
  'postmaster',
  'abuse',
  'security',
  'root',
  'system',
  'null',
  'undefined',
  // brand and trust (stop impersonation)
  'linksmyevent',
  'links-my-event',
  'official',
  'team',
  'staff',
  'verify',
  'verified',
  'bank',
  'kyc',
  'otp',
  'payment',
  'payments',
  'refund',
  'upi',
  'paytm',
  'phonepe',
  'gpay',
  'whatsapp',
  'google',
  'instagram',
  'facebook',
  'youtube',
])

/** A short list of abusive words. Kept small and plain; moderators extend it in admin later. */
export const BLOCKED_WORDS: readonly string[] = [
  'fuck',
  'shit',
  'bitch',
  'cunt',
  'porn',
  'nude',
  'rape',
  'nazi',
  'chutiya',
  'madarchod',
  'bhenchod',
  'behenchod',
  'randi',
  'gandu',
  'bhosdi',
  'lauda',
]

export function isReservedSlug(slug: string): boolean {
  const s = slug.toLowerCase()
  if (RESERVED_SLUGS.has(s)) return true
  if (s.startsWith('_') || s.startsWith('.')) return true
  return containsBlockedWord(s)
}

/**
 * Common names that hold a blocked word by chance (Ishita, Kshitij, Nazia…). They are taken out before the
 * check, so a couple can always use their own names.
 */
const SAFE_NAMES = [
  'ishita',
  'ishitha',
  'nishita',
  'nishitha',
  'nishit',
  'rishita',
  'rishit',
  'harshita',
  'harshitha',
  'harshit',
  'akshita',
  'akshitha',
  'akshit',
  'lakshita',
  'lakshit',
  'rakshita',
  'rakshit',
  'dakshita',
  'darshita',
  'darshit',
  'anshita',
  'anshit',
  'vanshita',
  'yashita',
  'yashit',
  'mokshita',
  'ashita',
  'ashit',
  'kshitija',
  'kshitij',
  'kshiti',
  'shitanshu',
  'shitole',
  'shital',
  'naziya',
  'nazia',
  'nazira',
  'nazir',
  'nazima',
  'nazim',
  'nazish',
  'nazifa',
  'rapeti',
  'randive',
  'randip',
  'charandip',
  'sharandip',
]
// Longest first, so "ishitha" goes before "ishita".
const SAFE_NAME_RE = new RegExp([...SAFE_NAMES].sort((a, b) => b.length - a.length).join('|'), 'g')

/**
 * The words of a name. Letters spelled out one or two at a time ("f-u-c-k", "f-uck") join the word next to
 * them; two real words never join, so "kiran-dimple" stays two words.
 */
function nameWords(s: string): string[] {
  const words: string[] = []
  let prevShort = false
  for (const part of s.toLowerCase().split(/[^a-z]+/)) {
    if (!part) continue
    const short = part.length <= 2
    if (words.length && (short || prevShort)) words[words.length - 1] += part
    else words.push(part)
    prevShort = short
  }
  return words
}

export function containsBlockedWord(s: string): boolean {
  return nameWords(s).some((word) => {
    const rest = word.replace(SAFE_NAME_RE, ' ')
    return BLOCKED_WORDS.some((w) => rest.includes(w))
  })
}
