/**
 * Every word on the marketing site that the admin will be able to change in phase 2 (task 2.16).
 * Shaped like `site_settings.data` so the source can move to KV without touching pages.
 * Layout, CSS and animations stay in code (golden rule 10).
 */
import { BUILD_PRICE_PAISE, FREE_OPEN_DAYS, PLAN_PRICES } from '@linksmyevent/content'

export const site = {
  brand: {
    name: 'Linksmyevent',
    domain: 'linksmyevent.com',
    url: 'https://linksmyevent.com',
    // The account lives on the website (build roadmap Part 1, 30 Nov 2026).
    appUrl: '/account',
    email: 'hello@linksmyevent.com',
    tagline: 'One beautiful link for every celebration',
  },

  /** Legal pages show a review notice until a lawyer has signed them off. */
  legalDraft: true,

  cta: {
    primary: 'Create your page, free',
    short: 'Start free',
    signIn: 'Sign in',
    account: 'My account',
    designs: 'See the designs',
  },

  trust: ['Free plan, no card needed', 'Guests don’t need an app', 'Hidden from Google'],

  /** Hero: the orange pill sits after headline[0]; the three function icons sit between headline[2] and headline[3]. */

  ticker: [
    'RSVP per function',
    'Google Maps directions',
    'Live countdown',
    'Photo album',
    'WhatsApp sharing',
    'QR card for print',
    'Gentle reminders',
  ],

  strip: {
    /** Small label over the strip's title (the title and line come from the website settings). */
    label: 'The collection',
  },
  showcase: {
    label: 'Made by our own design team',
    // The title and words come from the website settings (designs section); the tabs filter by occasion.
    tabs: [
      { id: 'weddings', label: 'Weddings' },
      { id: 'all', label: 'Every celebration' },
    ],
    allLink: 'See all designs',
    preview: 'Preview',
    use: 'Use it',
    premium: 'Premium',
  },

  /** Try it live (board SaasHome2): the title and words come from the website settings. */
  demo: {
    tag: 'Try it live',
    hint: 'The live demo opens the real page with a sample couple, the way guests see it.',
    live: 'Open the live demo',
    use: 'Try it with your names',
  },

  /** Our design team (board SaasHome2): the title, the small label and the video come from the website settings. */
  team: {
    lines: [
      'Drawn by hand, then built for phones',
      'Tested on real phones before it goes live',
      'New designs added through the year',
    ],
    play: 'Play the video',
    pause: 'Pause the video',
  },

  /** How it works (board SaasHome2): the title and line come from the website settings. */
  how: {
    label: 'How it works',
    steps: [
      { title: 'Pick a design', text: 'Try any design with your own names first. Free to start.' },
      {
        title: 'Add your names and functions',
        text: 'Times, places and map links for each function, one question at a time.',
      },
      { title: 'Share one link', text: 'Send it on WhatsApp. Replies come to you, for every function.' },
    ],
  },

  /** What your page includes (board SaasHome2): the parts the phone glides to, and every section a page has. */
  includes: {
    label: 'Inside your page',
    shownIn: 'Shown in Céleste',
    parts: [
      { name: 'Countdown', text: 'Days, hours and minutes to the day' },
      { name: 'Functions with map and calendar', text: 'Each with its time, place and one-tap directions' },
      { name: 'Dress code', text: 'Colours for each function' },
      { name: 'Replies', text: 'Guests answer for every function' },
      { name: 'Photos', text: 'Your favourite moments after the day' },
      { name: 'Wishes', text: 'Short notes from family, shown after you approve' },
    ],
    sectionsLabel: 'Your sections, in your order',
    sections: [
      'Cover',
      'Countdown',
      'Our story',
      'Functions',
      'Dress code',
      'Replies',
      'Photos',
      'Wishes',
      'Questions',
    ],
  },

  /** Sample reviews for the design. Keep `enabled: false` until real reviews from couples replace them. */
  /** Reviews (board SaasHome2): the title and words come from the website settings; only verified reviews show. */
  reviews: {
    label: 'From real couples',
    verified: 'Verified',
    verifiedOnly: 'Verified couples only',
    theirPage: 'See their page',
    seeAll: 'See all reviews',
  },

  /** Real couples (board SaasHome2): shown with their written permission, and only when three or more can show. */
  couples: {
    label: 'Real couples',
    play: 'Play the video from',
    pause: 'Pause the video from',
    page: 'See their page',
  },

  /** The promise (board SaasHome2): the title and line come from the website settings. */
  promise: {
    label: 'Our promise',
    points: [
      { title: 'Free to start', text: 'No card needed. Make your page and share it.' },
      { title: 'Cancel any time', text: 'Stop a paid plan whenever you like.' },
      { title: 'Your page stays', text: 'After the day it stays as a memory page.' },
    ],
  },

  /** Words for search (board SaasHome2): the title comes from the website settings. Links to the guides arrive
   * with their pages (build roadmap Part 7). */
  seoText: {
    label: 'About Linksmyevent',
    labelRight: 'Wedding websites and invitations',
    blocks: [
      {
        title: 'One link for every function',
        text: 'A wedding website with the invitation, every function from haldi to reception, maps, a countdown and a reply button. Guests open it from WhatsApp on any phone, with nothing to install.',
      },
      {
        title: 'Replies without phone calls',
        text: 'Guests reply for each function with their name and how many are coming. You see the headcount for the caterer, and remind the ones who haven’t replied with one tap.',
      },
      {
        title: 'Every celebration',
        text: 'Weddings first, and engagements, birthdays, baby showers, anniversaries, housewarmings and naming ceremonies too. Write in English, Malayalam or Hindi.',
      },
    ],
  },

  celebrations: {
    heading: 'Not a wedding? Every celebration is welcome.',
    items: ['Engagement', 'Naming ceremonies', 'Birthdays', 'Baby showers', 'Housewarmings', 'Anniversaries'],
  },

  home: {
    seo: {
      title: 'Linksmyevent: wedding website and RSVP in one link',
      description:
        'A beautiful wedding page with every function, venue maps and RSVPs. Make it on your phone in 5 minutes and share one link on WhatsApp. Start free.',
    },
  },

  faq: [
    {
      q: 'Is there a free plan?',
      a: `Yes. The Free plan gives you one live page with two functions and 50 replies, open to guests for ${FREE_OPEN_DAYS} days. Upgrade when you need more.`,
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

  pricing: {
    seo: {
      title: 'Pricing: start free, upgrade any time | Linksmyevent',
      description:
        'Start free with one page. Paid plans add every design, unlimited replies, your own domain and helpers. No card needed to start.',
    },
    heading: 'Start free. Upgrade when you need more.',
    sub: 'Every plan includes the invitation, functions, maps, countdown and replies. No card needed to start.',
    /** True: every price here is the owner's real one (3 Dec 2026). Production deploys refuse to run while false. */
    pricesFinal: true,
    // Plans are sold by the year only (owner, 14 Dec 2026).
    perYear: 'a year',
    /** Under Free's ₹0: the account is free, and the page is open to guests for FREE_OPEN_DAYS. */
    forever: 'to start',
    aboutAMonth: 'About {price} a month',
    plans: [
      {
        id: 'free',
        name: 'Free',
        who: 'To try it for one celebration',
        yearlyPaise: 0,
        cta: 'Start free',
        items: [
          '1 live page',
          `Open to guests for ${FREE_OPEN_DAYS} days`,
          '2 functions',
          '50 replies',
          'Free designs',
          'Small Linksmyevent badge',
        ],
      },
      {
        id: 'plus',
        name: 'Plus',
        who: 'For most weddings',
        badge: 'Best for weddings',
        yearlyPaise: PLAN_PRICES.plus.yearly,
        cta: 'Choose Plus',
        items: [
          '3 live pages',
          'Every function, unlimited replies',
          'Every design, premium too',
          'Your own domain and a password page',
          'No badge, 1 helper',
        ],
      },
      {
        id: 'pro',
        name: 'Pro',
        who: 'For big families and many events',
        yearlyPaise: PLAN_PRICES.pro.yearly,
        cta: 'Choose Pro',
        items: [
          '10 live pages',
          'Photo album after the day, for every function',
          'Guests find their own photos by face',
          'Everything in Plus',
          '5 helpers',
        ],
      },
    ],
    // True whether payments are open or not (payments plan, Task 9): nothing here names a way to pay.
    note: 'Prices in Indian rupees. Start free, with no card. When a paid plan ends, your page stays as a memory.',
    /** Built for you (build roadmap Part 8d). The owner's real price (3 Dec 2026). */
    addOn: {
      label: 'Add-on, any plan',
      title: 'Built for you: our team makes your page',
      text: 'Busy with the wedding? Send us your details and photos. We set up every function, you check it and ask for changes, then you share your link.',
      pricePaise: BUILD_PRICE_PAISE,
      per: 'once, on top of your plan',
      steps: [
        { title: 'Send your details', text: 'Names, functions with dates and places, and your photos.' },
        { title: 'We build it', text: 'Usually within 2 days. We email you when it is ready to check.' },
        { title: 'You check it', text: 'Ask for changes until it is right, then share your link.' },
      ],
      trust:
        'Made by our own team, never an outside company. Only the person building your page can open it, and every change is recorded.',
      cta: 'Send us your details',
    },
    compareHeading: 'Compare plans',
    compareFirst: 'What you get',
    compare: [
      { row: 'Live pages', values: ['1', '3', '10'] },
      { row: 'Functions per page', values: ['2', 'Unlimited', 'Unlimited'] },
      { row: 'Replies per page', values: ['50', 'Unlimited', 'Unlimited'] },
      { row: 'Premium designs', values: ['no', 'yes', 'yes'] },
      { row: 'Your own domain', values: ['no', 'yes', 'yes'] },
      { row: 'Password page', values: ['no', 'yes', 'yes'] },
      { row: 'Linksmyevent badge', values: ['Shown', 'Hidden', 'Hidden'] },
      { row: 'Helpers', values: ['None', '1', '5'] },
      { row: 'Photo album after the day', values: ['no', 'no', 'yes'] },
      { row: 'Guests find their photos by face', values: ['no', 'no', 'yes'] },
      { row: 'Reminders on WhatsApp', values: ['yes', 'yes', 'yes'] },
      { row: 'QR card for print', values: ['yes', 'yes', 'yes'] },
    ],
    faqHeading: 'Questions about paying',
    faqSub: 'Still unsure? Write to us at hello@linksmyevent.com and a real person will reply.',
    faq: [
      {
        q: 'Can I pay once for the year?',
        a: 'Yes. A yearly plan is paid once and never renews by itself. We remind you by email before it ends.',
      },
      {
        q: 'What happens when my plan ends?',
        a: 'Your page stays online as a memory. Extra pages are hidden, never deleted, until you choose a plan again.',
      },
      {
        q: 'Do I get a receipt?',
        a: 'Yes. Every payment comes with a receipt you can open and print from your account. It is a plain receipt, not a GST invoice.',
      },
      {
        q: 'Can I get a refund?',
        a: 'Yes, in the cases our refund policy lists (the Refunds link at the foot of the home page). Write to us and a real person will help.',
      },
      {
        q: 'Do you take a cut of gifts or payments?',
        a: 'No. We never handle money for couples and don’t put payment links on event pages.',
      },
    ],
  },

  templatesPage: {
    seo: {
      title: 'Wedding and event website designs | Linksmyevent',
      description:
        'Browse designs for weddings, engagements, birthdays, baby showers and anniversaries. Each one works with your own words and photos.',
    },
    heading: 'Designs for every celebration',
    sub: 'Try any design with your own names, free. You only need a plan to make a premium design live.',
    count: '{n} designs',
    occasionLabel: 'Occasion',
    tierLabel: 'Plan',
    tiers: [
      { id: 'all', label: 'All plans' },
      { id: 'free', label: 'Free' },
      { id: 'plus', label: 'Premium' },
    ],
    saved: 'Saved',
    none: 'No designs match yet.',
    showAll: 'Show all designs',
    countOne: '1 design',
    /** Shown while there are no designs yet. */
    empty: {
      heading: 'New designs are on the way',
      sub: 'Our design team is making a fresh set of designs. Start your page today with a simple design and switch when the new ones arrive. Your words and photos stay.',
      cta: 'Start your page, free',
    },
  },

  /** A design's own page, /templates/<slug> (spec 2026-11-29-design-pages). {name} is the design's name. */
  designPage: {
    seoTitle: '{name}: a {kind} website design | Linksmyevent',
    crumbs: { home: 'Home', designs: 'Designs' },
    free: 'Free',
    madeFor: 'Made for {occasions}',
    everyOccasion: 'every celebration',
    occasionWords: {
      wedding: 'weddings',
      engagement: 'engagements',
      birthday: 'birthdays',
      baby_shower: 'baby showers',
      anniversary: 'anniversaries',
      other: 'other celebrations',
    },
    colours: 'Colours',
    use: 'Use it',
    allDesigns: 'See all designs',
    tryLive: 'Try it live',
    trying: 'Playing live',
    fullScreen: 'Open full screen',
    liveNote: 'A sample couple, with your names it looks just as good. Replies on the sample are not sent.',
    screens: {
      opening: 'Envelope',
      cover: 'Cover',
      functions: 'Functions',
      reply: 'Reply',
      photos: 'Photos',
    },
    previous: 'Previous screen',
    next: 'Next screen',
    screensLabel: 'Screens of this design',
    save: 'Save',
    liveTitle: '{name}, a live sample',
    inside: 'What’s inside',
    questions: 'Questions about {name}',
    faq: [
      {
        q: 'Can I change the design later?',
        a: 'Yes. Switch to another design from your phone at any time. Your names, functions, photos and replies stay exactly as they are.',
      },
      {
        q: 'Can I use my own words and photos?',
        a: 'Yes. The sample shows example names and pictures. Your page shows your own words, functions and photos.',
      },
      {
        q: 'Will it work on my guests’ phones?',
        a: 'Yes. Every design is made for phones first, loads quickly even on slow connections and opens in any phone browser. Guests don’t need an app.',
      },
    ],
    priceQuestion: 'Is {name} free?',
    price: {
      free: 'Yes. {name} is free on every plan, including the Free plan.',
      plus: '{name} is a premium design. Try it with your own names for free; to make your page live with it you need a paid plan (Plus or Pro).',
    },
    related: 'More designs',
  },

  notFound: {
    seo: {
      title: 'Page not found | Linksmyevent',
      description: 'This page isn’t here. Go to the home page or see the designs.',
    },
    heading: 'This page isn’t here',
    sub: 'The link may have a small typo. If someone sent it to you, ask them for the link again.',
    home: 'Go to the home page',
    designs: 'See designs',
  },

  footer: {
    line: 'One beautiful link for every celebration.',
    writeToUs: 'Write to us',
    start: { label: 'Start free', href: '/account/make' },
    designs: { label: 'See designs', href: '/templates' },
    compact: [
      { label: 'Designs', href: '/templates' },
      { label: 'Pricing', href: '/pricing' },
      { label: 'Ideas', href: '/ideas' },
      { label: 'Help', href: '/contact' },
      { label: 'Privacy', href: '/privacy' },
      { label: 'Terms', href: '/terms' },
    ],
    // Only what a visitor needs (owner, 4 Dec 2026): no list of designs by occasion.
    columns: [
      {
        title: 'Product',
        links: [
          { label: 'Designs', href: '/templates' },
          { label: 'Pricing', href: '/pricing' },
          { label: 'How it works', href: '/#how' },
        ],
      },
      // Kept for Google (owner, 4 Dec 2026: ranking comes first): each celebration's own page is linked from
      // every page's footer.
      {
        title: 'Celebrations',
        links: [
          { label: 'Wedding websites', href: '/wedding-website' },
          { label: 'Engagement invitations', href: '/engagement-invitation' },
          { label: 'Birthday invitations', href: '/birthday-invitation-link' },
          { label: 'Baby showers', href: '/baby-shower-invitation' },
          { label: 'Anniversaries', href: '/anniversary-invitation' },
          { label: 'Website or printed cards?', href: '/vs/printed-cards' },
        ],
      },
      {
        title: 'Help',
        links: [
          { label: 'Questions', href: '/#questions' },
          { label: 'Invitation guide', href: '/invitation-guide' },
          { label: 'Ideas', href: '/ideas' },
          { label: 'Contact', href: '/contact' },
        ],
      },
      {
        title: 'Company',
        links: [
          { label: 'Our story', href: '/our-story' },
          { label: 'Reviews', href: '/reviews' },
          { label: 'Privacy', href: '/privacy' },
          { label: 'Terms', href: '/terms' },
          { label: 'Refunds', href: '/refunds' },
        ],
      },
    ],
    note: 'Prices in Indian rupees.',
  },
} as const

export type Site = typeof site
