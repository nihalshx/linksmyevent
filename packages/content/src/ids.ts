import { customAlphabet } from 'nanoid'

export const ID_PREFIXES = ['evt', 'fn', 'gst', 'rsv', 'usr', 'wsp', 'tpl', 'med'] as const
export type IdPrefix = (typeof ID_PREFIXES)[number]

const nano = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', 16)

/** `newId('fn')` -> "fn_3kT9xQ2bLm8ZpR4a" */
export function newId(prefix: IdPrefix): string {
  return `${prefix}_${nano()}`
}
