import type { EventContent } from './schema'

/**
 * Words that suggest a scam page (phase 1 task 1.23, docs/05-decisions-and-risks.md). Checked when a
 * page is published. A match never blocks publishing and the couple is never told: the page goes to
 * the moderators' Reports inbox ("flagged automatically") and a person decides. Real couples aren't
 * accused, and scammers don't learn which words to avoid.
 *
 * STRONG words flag a page on their own. WEAK words are normal on many wedding pages ("bank" in an
 * address, "GPay" in a story), so a page is flagged only when two different weak words appear.
 * The list follows our terms (apps/site/src/pages/terms.astro, "What isn't allowed").
 */
const STRONG = [
  // loans, lotteries, crypto, gambling
  'loan',
  'loans',
  'lottery',
  'lucky draw',
  'jackpot',
  'crypto',
  'cryptocurrency',
  'bitcoin',
  'usdt',
  'forex',
  'casino',
  'betting',
  'double your money',
  'guaranteed returns',
  'work from home',
  'earn money',
  'you have won',
  'claim your prize',
  'prize money',
  // identity and bank details
  'kyc',
  'otp',
  'cvv',
  'ifsc',
  'aadhaar',
  'aadhar',
  'pan card',
  'net banking',
  'netbanking',
  'account number',
  'a/c no',
  'bank details',
  'bank account',
  'atm pin',
  'upi pin',
  'upi id',
  // asking for payment
  'processing fee',
  'registration fee',
  'advance payment',
  'send money',
  'transfer money',
  'scan to pay',
  'pay now',
  // link shorteners hide where a link goes
  'bit.ly',
  'tinyurl',
  't.me/',
  // Hindi and Malayalam
  'लोन',
  'लॉटरी',
  'ओटीपी',
  'केवाईसी',
  'ലോൺ',
  'ലോട്ടറി',
  'ഒടിപി',
] as const

const WEAK = [
  'upi',
  'gpay',
  'google pay',
  'phonepe',
  'paytm',
  'bank',
  'payment',
  'invest',
  'investment',
  'prize',
  'winner',
  'password',
  'telegram',
  'deposit',
  'refund',
] as const

export interface RiskyMatch {
  /** The word or phrase from the list. */
  term: string
  /** Where on the page, in plain words for moderators ("Story", "Haldi · notes"). */
  field: string
  strong: boolean
}

export interface SafetyCheck {
  flagged: boolean
  matches: RiskyMatch[]
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// Letters, marks (Hindi and Malayalam vowel signs) and digits: a term must not touch any of them.
const EDGE = '[\\p{L}\\p{M}\\p{N}]'
const pattern = (term: string) =>
  new RegExp(`(?<!${EDGE})${escape(term).replace(/ /g, '[\\s\\-_]*')}(?!${EDGE})`, 'u')
const RULES = [
  ...STRONG.map((term) => ({ term, strong: true, re: pattern(term) })),
  ...WEAK.map((term) => ({ term, strong: false, re: pattern(term) })),
]

/** Lower case, no invisible characters, and spaced-out letters joined ("O.T.P", "K Y C" -> "otp", "kyc"). */
export function normalizeForSafety(text: string) {
  return text
    .normalize('NFKC')
    .replace(/[\u200B-\u200D\u2060\uFEFF\u00AD]/g, '')
    .toLowerCase()
    .replace(/(?<=(?:^|[^\p{L}\p{M}\p{N}])\p{L})[.\-\s_*]+(?=\p{L}(?:[^\p{L}\p{M}\p{N}]|$))/gu, '')
}

/** Every piece of text a guest can read on the page, with a plain label for where it is. */
function pageText(content: EventContent): [string, string][] {
  const out: [string, string][] = []
  const add = (field: string, value: string | undefined) => value && out.push([field, value])
  add('Title', content.title)
  add('Names', content.people.primary)
  add('Names', content.people.secondary)
  add('Hosts', content.people.hosts)
  add('City', content.city)
  add('Cover', content.cover.tagline)
  add('Cover photo', content.cover.photo?.alt)
  add('Story', content.story?.heading)
  add('Story', content.story?.text)
  add('Story photo', content.story?.photo?.alt)
  for (const f of content.functions) {
    add(f.name, f.name)
    add(`${f.name} · venue`, f.venueName)
    add(`${f.name} · address`, f.address)
    add(`${f.name} · dress code`, f.dressCode)
    add(`${f.name} · notes`, f.notes)
  }
  content.rsvp.foodOptions.forEach((o) => add('Reply form', o))
  for (const q of content.rsvp.extraQuestions) {
    add('Reply form', q.label)
    q.options?.forEach((o) => add('Reply form', o))
  }
  content.album.photos.forEach((p) => add('Photos', p.alt))
  add('Live stream', content.livestream?.label)
  add('Live stream', content.livestream?.url)
  for (const l of content.links) {
    add('Links', l.label)
    add('Links', l.url)
  }
  for (const item of content.faq ?? []) {
    add('Questions', item.q)
    add('Questions', item.a)
  }
  return out
}

export function checkPageSafety(content: EventContent): SafetyCheck {
  const matches: RiskyMatch[] = []
  const seen = new Set<string>()
  for (const [field, raw] of pageText(content)) {
    const text = normalizeForSafety(raw)
    for (const rule of RULES) {
      if (!rule.re.test(text)) continue
      const key = `${rule.term}|${field}`
      if (seen.has(key)) continue
      seen.add(key)
      matches.push({ term: rule.term, field, strong: rule.strong })
    }
  }
  const weakTerms = new Set(matches.filter((m) => !m.strong).map((m) => m.term))
  const flagged = matches.some((m) => m.strong) || weakTerms.size >= 2
  return { flagged, matches: flagged ? matches : [] }
}

/** How moderators read the short ones. */
const DISPLAY: Record<string, string> = {
  kyc: 'KYC',
  otp: 'OTP',
  cvv: 'CVV',
  ifsc: 'IFSC',
  usdt: 'USDT',
  upi: 'UPI',
  'upi id': 'UPI ID',
  'upi pin': 'UPI PIN',
  'atm pin': 'ATM PIN',
  'pan card': 'PAN card',
  'a/c no': 'A/C no',
  gpay: 'GPay',
  'google pay': 'Google Pay',
  phonepe: 'PhonePe',
  paytm: 'Paytm',
  aadhaar: 'Aadhaar',
  aadhar: 'Aadhar',
}

/** One line for the moderators: "Words found: KYC (Story); loan (Links)". */
export function describeMatches(matches: RiskyMatch[]) {
  const byTerm = new Map<string, Set<string>>()
  for (const m of matches) byTerm.set(m.term, (byTerm.get(m.term) ?? new Set()).add(m.field))
  const words = [...byTerm].map(([term, fields]) => `${DISPLAY[term] ?? term} (${[...fields].join(', ')})`)
  return `Words found: ${words.join('; ')}`
}
