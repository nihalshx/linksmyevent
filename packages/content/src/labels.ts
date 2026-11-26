import type { Occasion, SectionType } from './schema'

/** Plain words for the app UI (golden rule 8). */
export const SECTION_LABELS: Record<SectionType, { name: string; hint: string }> = {
  cover: { name: 'Cover', hint: 'Names, date and your main photo' },
  countdown: { name: 'Countdown', hint: 'Days to go until the big day' },
  story: { name: 'Our story', hint: 'A few lines about you' },
  functions: { name: 'Functions', hint: 'Each function with time, venue and map' },
  rsvp: { name: 'RSVP', hint: 'Guests tell you if they are coming' },
  album: { name: 'Photos', hint: 'Your photo album' },
  livestream: { name: 'Live stream', hint: 'A link for guests who can’t come' },
  links: { name: 'Links', hint: 'Instagram, YouTube and more' },
  faq: { name: 'Questions', hint: 'Parking, dress code, stay' },
  footer: { name: 'Footer', hint: 'Thank-you line at the bottom' },
}

export const OCCASION_LABELS: Record<Occasion, string> = {
  wedding: 'Wedding',
  engagement: 'Engagement',
  birthday: 'Birthday',
  baby_shower: 'Baby shower',
  anniversary: 'Anniversary',
  festive: 'Festive party',
  other: 'Something else',
}

/** The "+ Add haldi, mehendi, reception…" quick-add chips in setup. */
export const FUNCTION_SUGGESTIONS: Record<Occasion, readonly string[]> = {
  wedding: [
    'Haldi',
    'Mehendi',
    'Sangeet',
    'Wedding',
    'Reception',
    'Engagement',
    'Cocktail',
    'Church ceremony',
    'Nikah',
    'Walima',
  ],
  engagement: ['Engagement', 'Ring ceremony', 'Roka', 'Dinner'],
  birthday: ['Birthday party', 'Cake cutting', 'Dinner'],
  baby_shower: ['Baby shower', 'Godh bharai', 'Valakappu', 'Seemantham'],
  anniversary: ['Anniversary dinner', 'Renewal of vows', 'Party'],
  festive: ['Diwali party', 'Onam sadhya', 'Christmas dinner', 'Eid dinner', 'Holi party', 'Pooja'],
  other: ['Get-together', 'Ceremony', 'Dinner'],
}
