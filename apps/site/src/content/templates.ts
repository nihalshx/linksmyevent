import type { Occasion } from '@linksmyevent/content'

/**
 * The launch set of designs (phase 1 task 1.19). In phase 2 this comes from the `templates`
 * table and the admin chooses the order and the featured ones per occasion.
 */
export type Ornament =
  'arch' | 'line' | 'toran' | 'kasavu' | 'leaves' | 'stars' | 'flowers' | 'rings' | 'lights' | 'none'

export interface TemplateCard {
  id: string
  name: string
  blurb: string
  occasions: readonly Occasion[]
  tier: 'free' | 'premium'
  ornament: Ornament
  /** Colours used to draw the preview; the real palettes live in each template.json. */
  look: { bg: string; ink: string; accent: string; soft: string; display: 'serif' | 'sans' }
  sample: { names: string; line: string }
}

export const templates: readonly TemplateCard[] = [
  {
    id: 'royal',
    name: 'Royal',
    blurb: 'Maroon and gold, an arched cover and soft falling petals.',
    occasions: ['wedding', 'engagement'],
    tier: 'premium',
    ornament: 'arch',
    look: { bg: '#5A1830', ink: '#FBF1E4', accent: '#E2C07A', soft: '#6E2340', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: '14 February 2027, Kochi' },
  },
  {
    id: 'kerala-kasavu',
    name: 'Kerala Kasavu',
    blurb: 'Ivory with a gold kasavu border, like the mundu on the day.',
    occasions: ['wedding', 'engagement'],
    tier: 'premium',
    ornament: 'kasavu',
    look: { bg: '#FBF6E9', ink: '#3A2A10', accent: '#A87E12', soft: '#F3EAD3', display: 'serif' },
    sample: { names: 'Anjali & Vishnu', line: '7 May 2027, Thrissur' },
  },
  {
    id: 'chapel',
    name: 'Chapel',
    blurb: 'Quiet ivory and sage for a church wedding.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'free',
    ornament: 'line',
    look: { bg: '#F7F5F0', ink: '#26332B', accent: '#5F7560', soft: '#ECE9E1', display: 'serif' },
    sample: { names: 'Ann & Joseph', line: '12 June 2027, Kottayam' },
  },
  {
    id: 'temple',
    name: 'Temple',
    blurb: 'Saffron, kumkum red and a marigold toran across the top.',
    occasions: ['wedding', 'engagement'],
    tier: 'premium',
    ornament: 'toran',
    look: { bg: '#FFF4E0', ink: '#5C1A0C', accent: '#B3441A', soft: '#FBE6C4', display: 'serif' },
    sample: { names: 'Lakshmi & Karthik', line: '22 January 2027, Madurai' },
  },
  {
    id: 'garden',
    name: 'Garden',
    blurb: 'Fresh leaves and a light green wash for daytime functions.',
    occasions: ['wedding', 'engagement', 'baby_shower'],
    tier: 'free',
    ornament: 'leaves',
    look: { bg: '#EEF3EA', ink: '#1F3B2C', accent: '#4D7A50', soft: '#E1EADB', display: 'serif' },
    sample: { names: 'Sara & Imran', line: '3 March 2027, Bengaluru' },
  },
  {
    id: 'starry',
    name: 'Starry',
    blurb: 'A night sky full of twinkling stars for birthdays.',
    occasions: ['birthday'],
    tier: 'free',
    ornament: 'stars',
    look: { bg: '#14193A', ink: '#F4F1FF', accent: '#FFD66B', soft: '#1F2650', display: 'sans' },
    sample: { names: 'Aarav turns 5', line: '20 March 2027, Bengaluru' },
  },
  {
    id: 'blossom',
    name: 'Blossom',
    blurb: 'Soft pink flowers for baby showers and first birthdays.',
    occasions: ['baby_shower', 'birthday'],
    tier: 'free',
    ornament: 'flowers',
    look: { bg: '#FDEEEF', ink: '#5B2333', accent: '#B4485F', soft: '#FADDE1', display: 'serif' },
    sample: { names: 'Meera’s baby shower', line: '9 April 2027, Pune' },
  },
  {
    id: 'silver',
    name: 'Silver',
    blurb: 'Charcoal and silver for anniversaries worth celebrating.',
    occasions: ['anniversary'],
    tier: 'premium',
    ornament: 'rings',
    look: { bg: '#24282E', ink: '#F2F3F5', accent: '#C9CED6', soft: '#2F343B', display: 'serif' },
    sample: { names: 'Anita & Raj, 25 years', line: '18 November 2027, Delhi' },
  },
  {
    id: 'festive',
    name: 'Festive',
    blurb: 'Deep red and warm lights for Diwali, Onam, Christmas and Eid.',
    occasions: ['festive'],
    tier: 'free',
    ornament: 'lights',
    look: { bg: '#6E1220', ink: '#FFF3E3', accent: '#F2B544', soft: '#821A2A', display: 'serif' },
    sample: { names: 'Diwali at the Menons', line: '29 October 2027, Mumbai' },
  },
  {
    id: 'minimal',
    name: 'Minimal',
    blurb: 'Clean white and bold type that suits any occasion.',
    occasions: ['wedding', 'engagement', 'birthday', 'baby_shower', 'anniversary', 'festive', 'other'],
    tier: 'free',
    ornament: 'none',
    look: { bg: '#FFFFFF', ink: '#111814', accent: '#0E7A55', soft: '#F3F5F4', display: 'sans' },
    sample: { names: 'Nisha & Dev', line: '1 December 2027, Goa' },
  },
]

export const occasionFilters: readonly { id: Occasion | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'wedding', label: 'Wedding' },
  { id: 'engagement', label: 'Engagement' },
  { id: 'birthday', label: 'Birthday' },
  { id: 'baby_shower', label: 'Baby shower' },
  { id: 'anniversary', label: 'Anniversary' },
  { id: 'festive', label: 'Festive' },
]
