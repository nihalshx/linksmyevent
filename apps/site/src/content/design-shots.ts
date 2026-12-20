/**
 * Pictures of each design's real sample page (/_demo/<id>), taken by scripts/design-shots.mjs, for every phone
 * on the website that shows a design: a design page's steps, the home page phones and the cards. The list
 * says which version they were taken from; a test fails when a design changes and its pictures do not.
 */
import shots from './design-shots.json'
import { templates } from './templates'

/** The parts of a page there are pictures of, each one phone screen (393 × 852) from the top of that part. */
export type ShotPart =
  'opening' | 'cover' | 'countdown' | 'functions' | 'dress' | 'reply' | 'photos' | 'wishes'

export interface DesignShots {
  version: string
  parts: ShotPart[]
}

/** The pictures of one design, by design id; undefined until scripts/design-shots.mjs has taken them. */
export function designShots(id: string): DesignShots | undefined {
  return (shots as Record<string, DesignShots>)[id]
}

/** A part's picture in public/designs/, without ".webp" (a 300 px copy sits beside it as "-300.webp"). */
export function shotSrc(cover: string, part: ShotPart): string {
  return part === 'cover' ? `/designs/${cover}` : `/designs/${cover}-${part}`
}

/** The design the home page phones show ("Shown in Céleste"), and their screens: the cover, then one per part. */
export const HOME_DESIGN = 'celeste'
export const HOME_PARTS: readonly ShotPart[] = [
  'cover',
  'countdown',
  'functions',
  'dress',
  'reply',
  'photos',
  'wishes',
]

/**
 * The screens the home page's phone plays (owner, 6 Dec 2026): the design admin chose in Website, starting on
 * its opening (the invitation a guest taps) when it has one, then the cover, the functions, the reply and the
 * photos, and the first screen again so the loop has no jump. A design with no pictures on the website yet
 * keeps the usual design.
 */
export function heroScreens(chosen: string | null): { id: string; parts: ShotPart[] } {
  const known = chosen !== null && designShots(chosen) && templates.some((t) => t.id === chosen)
  const id = known ? chosen : HOME_DESIGN
  const has = designShots(id)!.parts
  const first: ShotPart = has.includes('opening') ? 'opening' : 'cover'
  const parts = (['opening', 'cover', 'functions', 'reply', 'photos'] as const).filter((p) => has.includes(p))
  return { id, parts: [...parts, first] }
}

/** How wide the home page's hero phone is, from 720 px (Hero.astro). */
export const HERO_PHONE_WIDTH = 320

/**
 * The `sizes` of the hero phone's screen: about nine tenths of the phone, 238 px on phones. The hero design's
 * card lower on the home page uses the same value, so both ask for the same picture and the browser loads it once.
 */
export const heroShotSizes = (width: number = HERO_PHONE_WIDTH) =>
  `(min-width: 720px) ${Math.round(width * 0.9)}px, 238px`
