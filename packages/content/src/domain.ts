/**
 * The own-address rule (build roadmap Part 6, board OwnDomain). A couple connects a name in front of a
 * domain they already own (www.anuandrahul.in): DNS can only point such a name at us with a CNAME record.
 * A bare domain gets www. added. Used by the account (an instant check) and the API (the real one).
 */

/** Endings that take two parts, so anuandrahul.co.in is still a bare domain. */
export const TWO_PART_ENDINGS = [
  'co.in',
  'net.in',
  'org.in',
  'firm.in',
  'gen.in',
  'ind.in',
  'ac.in',
  'edu.in',
  'co.uk',
  'org.uk',
  'com.au',
  'co.nz',
  'com.sg',
  'co.za',
] as const

export type HostnameCheck =
  { ok: true; hostname: string; recordName: string; addedWww: boolean } | { ok: false; message: string }

const EMPTY = 'Type the address you own, like www.anuandrahul.in.'
const OURS = 'That’s our address. Type one you own.'
const NOT_WEB = 'Type a web address, like www.anuandrahul.in.'
const MALFORMED = 'That doesn’t look like a web address. Check the spelling.'
const LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/

export function normalizeHostname(input: string): HostnameCheck {
  // Drop a pasted scheme, then everything from the first path, query or fragment character.
  const raw =
    input
      .trim()
      .replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
      .split(/[/?#]/)[0] ?? ''
  if (!raw) return { ok: false, message: EMPTY }
  if (/[\s@\\]/.test(raw)) return { ok: false, message: MALFORMED }
  if (raw.startsWith('[')) return { ok: false, message: NOT_WEB }

  let host: string
  try {
    // The URL parser lower-cases, drops the port and turns other scripts into punycode (xn--).
    host = new URL(`http://${raw}`).hostname.replace(/\.$/, '')
  } catch {
    return { ok: false, message: MALFORMED }
  }
  if (!host) return { ok: false, message: EMPTY }
  if (host === 'linksmyevent.com' || host.endsWith('.linksmyevent.com')) return { ok: false, message: OURS }

  const labels = host.split('.')
  if (labels.length < 2 || /^\d+$/.test(labels[labels.length - 1]!)) return { ok: false, message: NOT_WEB }
  if (host.length > 253 || !labels.every((l) => LABEL.test(l))) return { ok: false, message: MALFORMED }

  const ending = labels.slice(-2).join('.')
  const bare =
    labels.length === 2 || (labels.length === 3 && (TWO_PART_ENDINGS as readonly string[]).includes(ending))
  if (bare) return { ok: true, hostname: `www.${host}`, recordName: 'www', addedWww: true }
  return { ok: true, hostname: host, recordName: labels[0]!, addedWww: false }
}
