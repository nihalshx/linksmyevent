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
  'ssv',
  'ofr',
  'dom',
  'inv',
  'art',
  'sup',
  'rep',
  'exp',
  'del',
  'sti',
  'wsh',
  'sng',
  'pgv',
  'bld',
  'aph',
  'fce',
  'bpy',
  'bsb',
  'cpn',
] as const
export type IdPrefix = (typeof ID_PREFIXES)[number]

const nano = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', 16)

/** `newId('fn')` -> "fn_3kT9xQ2bLm8ZpR4a" */
export function newId(prefix: IdPrefix): string {
  return `${prefix}_${nano()}`
}
