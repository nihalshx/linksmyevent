import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/** Functions only: no festival pages anywhere a couple or a visitor reads (owner, 3 Dec 2026). */
const root = join(import.meta.dirname, '..', '..', '..')
const siteContent = join(root, 'apps/site/src/content')
const files = [
  join(root, 'packages/content/src/site-defaults.ts'),
  join(root, 'packages/content/src/labels.ts'),
  ...readdirSync(siteContent)
    .filter((f) => f.endsWith('.ts'))
    .map((f) => join(siteContent, f)),
]

describe('no festival words', () => {
  it.each(files)('%s', (file) => {
    const hit = readFileSync(file, 'utf8').match(/festiv|diwali|onam\b|christmas|\beid\b/i)
    expect(hit?.[0]).toBeUndefined()
  })
})

describe('what was stored before festivals went', () => {
  it('reads an old festive page as "something else", wherever the content is not parsed again', async () => {
    const { withCurrentOccasion } = await import('../src')
    const old = { occasion: 'festive', title: 'Onam at home' } as never
    expect(withCurrentOccasion(old)).toEqual({ occasion: 'other', title: 'Onam at home' })
    const wedding = { occasion: 'wedding', title: 'Anu & Rahul' } as never
    expect(withCurrentOccasion(wedding)).toBe(wedding)
  })

  it('keeps a stored review that was filed under festivals, without the label', async () => {
    const { resolveSiteSettings, defaultSiteSettings } = await import('../src')
    const review = {
      id: 'festive1',
      names: 'Anu & Rahul',
      stars: 5,
      quote: 'Everyone found the hall.',
      pageUrl: null,
      verified: true,
      occasion: 'festive',
    }
    const out = resolveSiteSettings({ ...defaultSiteSettings(), reviews: [review] })
    expect(out.reviews).toHaveLength(1)
    expect(out.reviews[0]!.id).toBe('festive1')
    expect(out.reviews[0]!.occasion).toBeUndefined()
  })
})
