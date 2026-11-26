import { isReservedSlug } from './reserved'

export const SLUG_MIN = 3
export const SLUG_MAX = 40

export type SlugCheck =
  | { ok: true; slug: string }
  | {
      ok: false
      reason: 'too_short' | 'too_long' | 'bad_characters' | 'bad_hyphens' | 'reserved'
      message: string
    }

/**
 * Link names: 3-40 characters, a-z 0-9 and hyphens. Also no hyphen at the start or end and no
 * double hyphen, because the name is used as a subdomain (<slug>.linksmyevent.com) and DNS
 * labels like "xn--" or "-priya" break or mislead.
 */
export function checkSlug(input: string): SlugCheck {
  const slug = input.trim().toLowerCase()
  if (slug.length < SLUG_MIN) {
    return { ok: false, reason: 'too_short', message: `Use at least ${SLUG_MIN} letters.` }
  }
  if (slug.length > SLUG_MAX) {
    return { ok: false, reason: 'too_long', message: `Use ${SLUG_MAX} letters or fewer.` }
  }
  if (!/^[a-z0-9-]+$/.test(slug)) {
    return {
      ok: false,
      reason: 'bad_characters',
      message: 'Use only small letters (a–z), numbers and hyphens (-).',
    }
  }
  if (slug.startsWith('-') || slug.endsWith('-') || slug.includes('--')) {
    return { ok: false, reason: 'bad_hyphens', message: 'A hyphen can only go between letters or numbers.' }
  }
  if (isReservedSlug(slug)) {
    return { ok: false, reason: 'reserved', message: 'That name is not available. Try another.' }
  }
  return { ok: true, slug }
}

export function isValidSlug(input: string): boolean {
  return checkSlug(input).ok
}

/** "Priyá Menon" -> "priya-menon". Non-Latin names come out empty; callers fall back. */
export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX)
    .replace(/-+$/g, '')
}

/** Ideas for the "Choose your link name" screen, best first, all valid. */
export function suggestSlugs(
  people: { primary: string; secondary?: string | undefined },
  year?: number,
): string[] {
  const a = slugify(people.primary.split(/\s+/)[0] ?? '')
  const b = slugify(people.secondary?.split(/\s+/)[0] ?? '')
  const ideas = b
    ? [`${a}-${b}`, `${a}-weds-${b}`, `${a}${b}`, `${a}-and-${b}`, `${b}-${a}`]
    : [a, `${a}-celebrates`, `${a}-party`]
  if (year) ideas.push(b ? `${a}-${b}-${year}` : `${a}-${year}`)
  return [...new Set(ideas)].filter(isValidSlug)
}
