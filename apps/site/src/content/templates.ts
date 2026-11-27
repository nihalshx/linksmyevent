import type { Occasion } from '@linksmyevent/content'

/**
 * The launch set of designs (phase 1 task 1.19). In phase 2 this comes from the `templates`
 * table and the admin chooses the order and the featured ones per occasion.
 */
export type Ornament =
  'arch' | 'line' | 'toran' | 'kasavu' | 'leaves' | 'stars' | 'flowers' | 'rings' | 'lights' | 'none'

export type CoverId =
  | 'ivory'
  | 'marigold'
  | 'mehendi'
  | 'royal'
  | 'chapel'
  | 'kasavu'
  | 'noel'
  | 'balloons'
  | 'ring'
  | 'little-star'
  | 'forever'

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

const card = (t: Omit<TemplateCard, 'cover'>): TemplateCard => ({ ...t, cover: t.id })

export const templates: readonly TemplateCard[] = [
  card({
    id: 'ivory',
    name: 'Ivory',
    tag: 'Wedding',
    blurb: 'Cream and gold, an arched frame and a soft shimmer.',
    occasions: ['wedding', 'engagement'],
    tier: 'free',
    ornament: 'arch',
    tint: '#F8EBDA',
    look: { bg: '#FFF9F1', ink: '#2B1C12', accent: '#C9A46A', soft: '#F6ECDD', display: 'serif' },
    sample: { names: 'Anu & Rahul', line: '14 February 2027, Kochi' },
  }),
  card({
    id: 'marigold',
    name: 'Marigold',
    tag: 'Wedding',
    blurb: 'Marigold garlands, warm orange and falling petals.',
    occasions: ['wedding', 'engagement'],
    tier: 'free',
    ornament: 'toran',
    tint: '#FFE3BD',
    look: { bg: '#FFF4E2', ink: '#3A1A08', accent: '#E8891C', soft: '#FFE7C4', display: 'sans' },
    sample: { names: 'Priya & Karthik', line: '22 January 2027, Chennai' },
  }),
  card({
    id: 'mehendi',
    name: 'Mehendi',
    tag: 'Nikah and Walima',
    blurb: 'Soft green with hanging leaves that sway.',
    occasions: ['wedding', 'engagement'],
    tier: 'premium',
    ornament: 'leaves',
    tint: '#E1EDD6',
    look: { bg: '#F3F7EE', ink: '#22301A', accent: '#6E8B4E', soft: '#E3EDD8', display: 'serif' },
    sample: { names: 'Sara & Imran', line: '5 March 2027, Kozhikode' },
  }),
  card({
    id: 'royal',
    name: 'Royal',
    tag: 'Wedding',
    blurb: 'Blush and plum with a turning mandala.',
    occasions: ['wedding', 'engagement'],
    tier: 'premium',
    ornament: 'arch',
    tint: '#F6DCE5',
    look: { bg: '#FBF3F6', ink: '#3A1020', accent: '#B0305A', soft: '#F8D5DF', display: 'serif' },
    sample: { names: 'Meera & Arjun', line: '9 December 2027, Jodhpur' },
  }),
  card({
    id: 'chapel',
    name: 'Chapel',
    tag: 'Church wedding',
    blurb: 'Quiet white and grey with an arched window.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'free',
    ornament: 'line',
    tint: '#E8EDF3',
    look: { bg: '#FFFFFF', ink: '#1F2430', accent: '#5B6578', soft: '#E6ECF3', display: 'serif' },
    sample: { names: 'Anna & Thomas', line: '30 April 2027, Kochi' },
  }),
  card({
    id: 'kasavu',
    name: 'Kasavu',
    tag: 'Onam',
    blurb: 'Kerala white and gold with a turning pookalam.',
    occasions: ['festive'],
    tier: 'free',
    ornament: 'kasavu',
    tint: '#F4EAD2',
    look: { bg: '#FFFDF7', ink: '#2B1C12', accent: '#C9A13A', soft: '#F7EEDA', display: 'serif' },
    sample: { names: 'Onam Sadhya', line: '12 September 2027, Kottayam' },
  }),
  card({
    id: 'noel',
    name: 'Noel',
    tag: 'Christmas',
    blurb: 'A green wreath, red berries and drifting stars.',
    occasions: ['festive'],
    tier: 'free',
    ornament: 'lights',
    tint: '#F6E1DC',
    look: { bg: '#FFFBF5', ink: '#2A1A14', accent: '#9E1B32', soft: '#F8E8E4', display: 'serif' },
    sample: { names: 'Christmas dinner', line: '25 December, Kottayam' },
  }),
  card({
    id: 'balloons',
    name: 'Balloons',
    tag: 'Birthday',
    blurb: 'Pastel balloons that float and soft confetti.',
    occasions: ['birthday'],
    tier: 'free',
    ornament: 'stars',
    tint: '#FBE1EE',
    look: { bg: '#FFF7FB', ink: '#2E1A2A', accent: '#B83280', soft: '#FCE4F1', display: 'sans' },
    sample: { names: 'Ira turns 1', line: '17 January, Bengaluru' },
  }),
  card({
    id: 'ring',
    name: 'Ring',
    tag: 'Engagement',
    blurb: 'Lilac and a sparkling ring for the big yes.',
    occasions: ['engagement'],
    tier: 'premium',
    ornament: 'rings',
    tint: '#E9E2FA',
    look: { bg: '#F7F5FF', ink: '#241A3A', accent: '#7A63C9', soft: '#EAE2FA', display: 'serif' },
    sample: { names: 'Divya & Rohan', line: '3 October 2027, Mumbai' },
  }),
  card({
    id: 'little-star',
    name: 'Little star',
    tag: 'Baby shower',
    blurb: 'Sky blue with little gold stars.',
    occasions: ['baby_shower'],
    tier: 'free',
    ornament: 'stars',
    tint: '#DDEFF6',
    look: { bg: '#F3FAFD', ink: '#16303A', accent: '#3E8FB0', soft: '#D7ECF0', display: 'sans' },
    sample: { names: 'Baby shower', line: '20 June 2027, Pune' },
  }),
  card({
    id: 'forever',
    name: 'Forever',
    tag: 'Anniversary',
    blurb: 'Warm cream with a big golden number.',
    occasions: ['anniversary'],
    tier: 'premium',
    ornament: 'none',
    tint: '#FBE5D8',
    look: { bg: '#FFF8F2', ink: '#2B1C12', accent: '#C2410C', soft: '#FFE9DF', display: 'serif' },
    sample: { names: 'Joseph & Mary', line: '1 May 2027, Kochi' },
  }),
]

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
