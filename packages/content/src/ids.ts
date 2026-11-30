import { customAlphabet } from 'nanoid'

/** CLAUDE.md lists the first eight; the rest are for tables the docs left without a prefix. */
export const ID_PREFIXES = [
  'evt',
  'fn',
  'gst',
  'rsv',
  'usr',
  'wsp',
  'tpl',
  'med',
  'grp',
  'tpv',
  'stf',
  'rpt',
  'aud',
  'rem',
  'ses',
  'acc',
  'ver',
  'fbk',
] as const
export type IdPrefix = (typeof ID_PREFIXES)[number]

const nano = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', 16)

/** `newId('fn')` -> "fn_3kT9xQ2bLm8ZpR4a" */
export function newId(prefix: IdPrefix): string {
  return `${prefix}_${nano()}`
}

/** A guest's own link (`?g=<token>`). New tokens are 12 characters; older rows were backfilled with hex. */
export const GUEST_TOKEN = /^[a-z0-9]{8,24}$/
const guestNano = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz', 12)

/** A new token for a guest's own link, e.g. "k3f9x2ab7qmd". */
export function newGuestToken(): string {
  return guestNano()
}
