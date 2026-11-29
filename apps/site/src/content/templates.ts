import type { Occasion } from '@linksmyevent/content'

/**
 * The designs shown on the website. Empty since the fresh start on 29 Nov 2026: the owner's new designs
 * are added here as each one is built (with its cover in components/covers/<id>.html). In phase 2 this
 * comes from the `templates` table and the admin chooses the order and the featured ones per occasion.
 */
export type Ornament =
  'arch' | 'line' | 'toran' | 'kasavu' | 'leaves' | 'stars' | 'flowers' | 'rings' | 'lights' | 'none'

/** A design's cover drawing in components/covers/<id>.html. */
export type CoverId = string

export interface TemplateCard {
  id: CoverId
  name: string
  /** Short label under the name on cards, e.g. "Wedding", "Onam". */
  tag: string
  blurb: string
  occasions: readonly Occasion[]
  /** Premium designs need a paid plan (Plus, Pro or Business); the server enforces it. */
  tier: 'free' | 'premium'
  ornament: Ornament
  /** Which cover the real-phone preview draws. */
  cover: CoverId
  /** Card backdrop tint behind the phone. */
  tint: string
  /** Colours used to draw the preview; the real palettes live in each template.json. */
  look: { bg: string; ink: string; accent: string; soft: string; display: 'serif' | 'sans' }
  sample: { names: string; line: string }
}

export const templates: readonly TemplateCard[] = []

/** Look up a design by id; unknown ids fail the build instead of drawing an empty phone. */
export function templateById(id: string): TemplateCard {
  const t = templates.find((x) => x.id === id)
  if (!t) throw new Error(`Unknown design id: ${id}`)
  return t
}

export const occasionFilters: readonly { id: Occasion | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'wedding', label: 'Weddings' },
  { id: 'engagement', label: 'Engagement' },
  { id: 'birthday', label: 'Birthdays' },
  { id: 'festive', label: 'Festivals' },
  { id: 'baby_shower', label: 'Baby showers' },
  { id: 'anniversary', label: 'Anniversaries' },
]
