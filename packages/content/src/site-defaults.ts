import type { SectionId, SiteSettings } from './site-settings'

/**
 * The website as designed (canvas boards SaasHome2 and SaasHome2Mobile), used until staff publish settings, and
 * to fill anything a saved version lacks.
 */
const WORDS: Record<SectionId, Record<string, string>> = {
  hero: {
    label: '',
    headline: 'One beautiful link for your wedding and all its functions',
    sub: 'Pick a beautiful design, add every function from haldi to reception, and share one link on WhatsApp. Ready in five minutes.',
    button: 'Make your page, free',
    line: 'Free to start',
  },
  strip: { title: 'Every design, drawn by our own team.', sub: 'Every design works on every phone' },
  designs: {
    title: 'Beautiful designs, ready in minutes',
    sub: 'Pick a design, type your names and it’s ready to share. Switch any time; your words and photos stay.',
  },
  how: { title: 'Your page in three steps', sub: 'Three steps, about five minutes' },
  includes: {
    title: 'Everything your guests need, on one page',
    sub: 'Pick a part. The phone scrolls the real page to it.',
  },
  numbers: { title: 'What if no one had to call to ask “which venue?” again', sub: '' },
  quote: {
    line1: 'Made for families.',
    line2: 'Simple enough for parents to set up, private for every guest, and beautiful on every phone.',
    line3:
      'One link that does the work of printed cards, a hundred phone calls and a spreadsheet of replies.',
  },
  photos: { title: 'From haldi to reception', sub: '' },
  demo: {
    title: 'Open any design, the way your guests will',
    sub: 'Pick a design. This is exactly what guests see from WhatsApp: the opening, the countdown, every function and the reply button.',
  },
  team: { title: 'Every design is drawn by people who love weddings', sub: 'Made by our own design team' },
  reviews: {
    title: 'What couples and families say',
    sub: 'From the first message to the last function, the link does the asking, the directions and the counting.',
  },
  couples: { title: 'Real couples, real pages', sub: 'Shared with their permission' },
  celebrations: { title: 'Not a wedding? Every celebration is welcome.', sub: '' },
  promise: { title: 'Free to start. Cancel any time.', sub: 'Your page stays as a memory.' },
  pricing: {
    title: 'Start free. Upgrade when you need more.',
    sub: 'Every plan includes the invitation, functions, maps, countdown and replies. No card needed to start.',
  },
  faq: {
    title: 'Questions families ask',
    sub: 'Still unsure? Write to us at hello@linksmyevent.com and a real person will reply.',
  },
  seo: { title: 'Wedding websites and invitations for Indian celebrations', sub: '' },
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

/** Sections that start hidden; staff can show them in admin (owner, 4 Dec 2026: not on the home page). */
const HIDDEN: SectionId[] = ['celebrations', 'promise']

export function defaultSiteSettings(): SiteSettings {
  return {
    // No uploaded logo or small icon: the drawn ones.
    brand: { colour: '#C2410C', logo: null, favicon: null },
    // No chosen designs: the home page shows every design in the usual order.
    featuredDesigns: [],
    // The home page's phone plays the website's own choice of design.
    heroDesign: null,
    // The line at the top of the website starts switched off.
    announcement: {
      enabled: false,
      text: '',
      link: '/pricing',
      linkText: 'See plans',
      startsAt: null,
      endsAt: null,
    },
    // What a new visitor sees once: free to start, and no price anywhere (owner, 6 Dec 2026).
    popup: {
      show: 'free',
      title: 'Make your wedding page, free',
      words:
        'Pick a design, add your functions and share one link with everyone. It takes about five minutes.',
      points: [
        'Free to start, no card needed',
        'Designs made by our own team',
        'Invitation, maps and replies on one link',
      ],
      button: 'Make my page, free',
      picture: null,
    },
    home: {
      sections: ORDER.map((id) => ({
        id,
        shown: !HIDDEN.includes(id),
        words: { ...WORDS[id] },
        photos: [],
        video: null,
        stickers: [],
      })),
    },
    reviews: [],
    stats: { couples: null },
    // Our story: the two parts we can say ourselves. "How it started" and "Today" are the owner's words, so they
    // stay empty (hidden) until the owner writes them in admin.
    story: {
      line: '',
      parts: [
        { title: 'How it started', text: '' },
        {
          title: 'What we saw',
          text: 'Families calling a hundred relatives to share one change of venue, and guests lost between two halls.',
        },
        {
          title: 'What we made',
          text: 'One link with every function, the map, the countdown and a reply button. Simple enough for parents to set up.',
        },
        { title: 'Today', text: '' },
      ],
    },
    couples: [],
    faq: [
      {
        q: 'Is there a free plan?',
        a: 'Yes. The Free plan gives you one live page with two functions and 50 replies. Upgrade only when you need more.',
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
          'Start free with one page. Paid plans add every design, unlimited replies, your own domain and helpers. No card needed to start.',
      },
      templates: {
        title: 'Wedding and event website designs | Linksmyevent',
        description:
          'Browse designs for weddings, engagements, birthdays, baby showers and anniversaries. Each one works with your own words and photos.',
      },
    },
  }
}
