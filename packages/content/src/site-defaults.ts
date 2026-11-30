import type { SectionId, SiteSettings } from './site-settings'

/**
 * The website as designed (canvas boards SaasHome2 and SaasHome2Mobile, and today's words on the site), used
 * until staff publish settings, and to fill anything a saved version lacks. Hero words match the site today.
 */
const WORDS: Record<SectionId, Record<string, string>> = {
  hero: {
    label: 'Wedding websites',
    headline: 'One beautiful link for your wedding and all its functions',
    sub: 'Pick a beautiful design, add every function from haldi to reception, and share one link on WhatsApp. Ready in five minutes.',
    button: 'Create your page, free',
    line: 'Free plan, no card needed. Guests don’t need an app.',
  },
  strip: { title: 'Every design is made by our own team', sub: '' },
  designs: { title: 'Pick your design', sub: 'Try any design with your own names before you sign in.' },
  how: { title: 'How it works', sub: 'Three steps, all on your phone.' },
  includes: { title: 'Everything your guests need, on one page', sub: '' },
  numbers: { title: 'Made with Linksmyevent', sub: '' },
  quote: {
    line1: 'The memory of your wedding',
    line2: 'starts the moment',
    line3: 'your guests open the link.',
  },
  photos: { title: 'From haldi to reception', sub: '' },
  demo: { title: 'Try a design live', sub: 'Point at a name and the phone changes.' },
  team: { title: 'Made by our own design team', sub: '' },
  reviews: { title: 'What couples say', sub: '' },
  couples: { title: 'Real couples', sub: '' },
  celebrations: { title: 'For every celebration', sub: '' },
  promise: { title: 'Free to start. Cancel any time.', sub: 'Your page stays as a memory.' },
  pricing: { title: 'Simple plans', sub: 'Start free. Upgrade only when you need more.' },
  faq: { title: 'Questions', sub: '' },
  seo: { title: 'A wedding website your family can make on a phone', sub: '' },
}

const ORDER: SectionId[] = [
  'hero',
  'strip',
  'designs',
  'how',
  'includes',
  'numbers',
  'quote',
  'photos',
  'demo',
  'team',
  'reviews',
  'couples',
  'celebrations',
  'promise',
  'pricing',
  'faq',
  'seo',
]

export function defaultSiteSettings(): SiteSettings {
  return {
    brand: { colour: '#C2410C' },
    home: {
      sections: ORDER.map((id) => ({
        id,
        shown: true,
        words: { ...WORDS[id] },
        photos: [],
        video: null,
        stickers: [],
      })),
    },
    reviews: [],
    couples: [],
    faq: [
      {
        q: 'Is there a free plan?',
        a: 'Yes. The Free plan gives you one live page with two functions, 100 replies and 100 photos, free forever. Upgrade only when you need more.',
      },
      {
        q: 'Do guests need to download an app or sign up?',
        a: 'No. Guests just tap the link. The page opens in any phone browser, and they can reply without making an account.',
      },
      {
        q: 'Can my parents make the page?',
        a: 'Yes. We built it for people who have never made a website. Each screen asks one simple question, and everything works on a phone.',
      },
      {
        q: 'Can I change things after I’ve shared the link?',
        a: 'Any time. Change a venue, add a function or swap the design, and the same link shows the new details within seconds.',
      },
      {
        q: 'Who can see our page?',
        a: 'Only people you send the link to. Pages are hidden from Google and other search engines, and guest replies are only visible to you.',
      },
      {
        q: 'Can guests reply for each function separately?',
        a: 'Yes. A guest can say yes to the sangeet and the wedding but not the haldi, and tell you how many people are coming and what they’ll eat.',
      },
      {
        q: 'Can I write in Malayalam, Hindi or Tamil?',
        a: 'Yes. Type your names, story and function details in any language. Pages with two languages side by side are coming later.',
      },
      {
        q: 'Do you collect gifts or shagun?',
        a: 'No. We never handle money for couples, and we don’t show payment links on your page.',
      },
    ],
    seo: {
      home: {
        title: 'Linksmyevent: wedding website and RSVP in one link',
        description:
          'A beautiful wedding page with every function, venue maps and RSVPs. Make it on your phone in 5 minutes and share one link on WhatsApp. Start free.',
      },
      pricing: {
        title: 'Pricing: start free, upgrade any time | Linksmyevent',
        description:
          'Start free with one page. Paid plans add every design, unlimited replies, more photos, your own domain and co-editors. Pay by UPI, card or net banking.',
      },
      templates: {
        title: 'Wedding and event website designs | Linksmyevent',
        description:
          'Browse designs for weddings, engagements, birthdays, baby showers, festivals and anniversaries. Each one works with your own words and photos.',
      },
    },
  }
}
