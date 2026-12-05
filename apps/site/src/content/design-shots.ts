/**
 * Pictures of each design's real sample page (/_demo/<id>), taken by scripts/design-shots.mjs, for every phone
 * on the website that shows a design: a design page's steps, the home page phones and the cards. The list
 * says which version they were taken from; a test fails when a design changes and its pictures do not.
 */
import shots from './design-shots.json'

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
