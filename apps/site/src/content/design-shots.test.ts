import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { HOME_DESIGN, HOME_PARTS, designShots, heroScreens, heroShotSizes, shotSrc } from './design-shots'
import { templates } from './templates'

const repo = new URL('../../../../', import.meta.url).pathname
const pub = new URL('../../public/', import.meta.url).pathname
const versionInRepo = (id: string) => {
  const dir = id === 'starter' ? 'packages/template-kit/template' : `templates/${id}`
  return (JSON.parse(readFileSync(join(repo, dir, 'template.json'), 'utf8')) as { version: string }).version
}

// The phones on the website show pictures of each design's real sample page (scripts/design-shots.mjs), never
// a drawing of it (owner, 5 Dec 2026: "it's showing like a demo, not the right design").
describe('pictures of the real designs', () => {
  it.each(templates.map((t) => [t.name, t] as const))(
    '%s has a real picture of every step on its page, taken from its current version',
    (_, t) => {
      const shots = designShots(t.id)
      expect(shots, `no pictures for ${t.id}: run scripts/design-shots.mjs`).toBeTruthy()
      expect(shots!.version, `${t.id}'s pictures are older than the design: take them again`).toBe(
        versionInRepo(t.id),
      )
      // A design with no album part of its own (Bordeaux, Calla…) has no photos step on its page.
      const steps = [
        ...(t.opening ? ['opening'] : []),
        'cover',
        'functions',
        'reply',
        ...(t.album === false ? [] : ['photos']),
      ] as const
      for (const part of steps) expect(shots!.parts, `${t.id} ${part}`).toContain(part)
      // 600 px for sharp screens, 450 px for phones (the hero's phone is about 240 px wide), 300 px for small ones.
      for (const part of shots!.parts)
        for (const size of ['', '-450', '-300']) {
          const file = `${shotSrc(t.cover, part)}${size}.webp`
          expect(existsSync(join(pub, file)), file).toBe(true)
        }
    },
  )

  it('shows the home page phones in the design the home page names, with a picture of every part it lists', () => {
    const t = templates.find((x) => x.id === HOME_DESIGN)!
    expect(t.name).toBeTruthy()
    for (const part of HOME_PARTS) expect(designShots(HOME_DESIGN)!.parts).toContain(part)
  })

  it('names the cover picture as the covers do, and every other part after it', () => {
    expect(shotSrc('celeste', 'cover')).toBe('/designs/celeste')
    expect(shotSrc('celeste', 'opening')).toBe('/designs/celeste-opening')
    expect(shotSrc('rose-swan', 'reply')).toBe('/designs/rose-swan-reply')
  })
})

// Owner, 6 Dec 2026: the home page phone starts on the opening, in the design admin chose.
describe('the home page phone', () => {
  it('starts on the opening when the design has one, then the page, and ends where it began', () => {
    expect(heroScreens('rose-swan')).toEqual({
      id: 'rose-swan',
      parts: ['opening', 'cover', 'functions', 'reply', 'photos', 'opening'],
    })
    expect(heroScreens(null).id).toBe(HOME_DESIGN)
    expect(heroScreens(null).parts[0]).toBe('opening')
  })
  it('a design with no opening starts on its cover', () => {
    expect(heroScreens('starter').parts).toEqual(['cover', 'functions', 'reply', 'photos', 'cover'])
  })
  it('a design with no pictures on the website yet keeps the usual design', () => {
    expect(heroScreens('not-here-yet').id).toBe(HOME_DESIGN)
  })
})

describe('heroShotSizes', () => {
  // The home page shows the hero's design twice (the big phone, and its card lower down). Both ask for the same
  // picture size, so the browser loads one file, never two (18 Dec 2026: the page weight flipped between runs).
  it('is how wide the hero phone draws its screen, on phones and from 720 px', () => {
    expect(heroShotSizes(320)).toBe('(min-width: 720px) 288px, 238px')
  })
})
