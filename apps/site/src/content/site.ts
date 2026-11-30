/**
 * Every word on the marketing site that the admin will be able to change in phase 2 (task 2.16).
 * Shaped like `site_settings.data` so the source can move to KV without touching pages.
 * Layout, CSS and animations stay in code (golden rule 10).
 */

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

  announcement: {
    enabled: false,
    text: '',
    link: '/pricing',
    linkText: 'See plans',
  },

  nav: [
    { label: 'Features', href: '/#functions' },
    { label: 'Designs', href: '/templates' },
    { label: 'Pricing', href: '/pricing' },
    { label: 'Celebrations', href: '/#celebrations' },
  ],

  cta: {
    primary: 'Create your page, free',
    short: 'Start free',
    signIn: 'Sign in',
    designs: 'See the designs',
  },

  trust: ['Free plan, no card needed', 'Guests don’t need an app', 'Hidden from Google'],

  /** Hero: the orange pill sits after headline[0]; the three function icons sit between headline[2] and headline[3]. */
  hero: {
    tag: 'Wedding websites',
    tag2: 'RSVP for every function',
    headline: ['One beautiful link', 'for your wedding and', 'all its', 'functions'],
    sub: 'Pick a beautiful design, add every function from haldi to reception, and share one link on WhatsApp. Ready in five minutes.',
    primary: 'Create your page, free',
    secondary: 'See a live example',
    /** Sample pages in the website's own colours, until the new designs are built (owner, 29 Nov 2026). */
    phones: [
      {
        kind: 'tilt-left',
        sample: {
          label: 'Sample birthday page',
          kicker: 'You’re invited!',
          names: 'Aarav turns 5',
          date: 'Saturday, 20 March 2027',
          place: 'Bengaluru',
          fn: 'Birthday party · 4:00 pm',
          button: 'Will you come?',
        },
      },
      {
        kind: 'front',
        sample: {
          label: 'Sample wedding page',
          kicker: 'Together with our families',
          names: 'Anu & Rahul',
          date: 'Sunday, 14 February 2027',
          place: 'Kochi',
          fn: 'Haldi · Fri 13 Feb, 10:00 am',
          button: 'Will you come?',
        },
      },
      {
        kind: 'tilt-right',
        sample: {
          label: 'Sample festival page',
          kicker: 'The Nair family invites you to',
          names: 'Onam Sadhya',
          date: 'Sunday, 12 September 2027',
          place: 'Kottayam',
          fn: 'Lunch · 12:30 pm',
          button: 'Will you come?',
        },
      },
    ],
  },

  ticker: [
    'RSVP per function',
    'Google Maps directions',
    'Live countdown',
    'Photo album',
    'WhatsApp sharing',
    'QR card for print',
    'Gentle reminders',
  ],

  showcase: {
    label: 'Made by our own design team',
    heading: ['Beautiful designs,', 'ready in minutes'],
    sub: 'Pick a design, type your names and it’s ready to share. Switch any time; your words and photos stay.',
    // Filled with the new designs as they are built; the section stays hidden while every tab is empty.
    tabs: [
      { id: 'weddings', label: 'Weddings', templateIds: [] },
      { id: 'celebrations', label: 'Every celebration', templateIds: [] },
    ],
    allLink: 'See all designs',
    preview: 'Preview',
    use: 'Use it',
    premium: 'Plus',
  },

  functions: {
    intro: 'Made for Indian weddings, with every function on one page',
    note: 'Each with its own time, place, dress code and replies. Tap one to see it.',
    couple: 'Anu & Rahul’s wedding',
    dressCode: 'Dress code',
    coming: 'Coming',
    maps: 'Open in Maps',
    items: [
      {
        name: 'Haldi',
        when: 'Friday 13 Feb, 10 am',
        where: 'At home, Kochi',
        dress: 'Wear yellow',
        coming: 64,
        pct: 34,
        bg: '#FFF1B8',
      },
      {
        name: 'Mehendi',
        when: 'Friday 13 Feb, 3 pm',
        where: 'The garden lawn',
        dress: 'Bright colours',
        coming: 88,
        pct: 47,
        bg: '#E3F1DF',
      },
      {
        name: 'Sangeet',
        when: 'Friday 13 Feb, 7 pm',
        where: 'Le Méridien, Kochi',
        dress: 'Something sparkly',
        coming: 142,
        pct: 76,
        bg: '#E7E0FA',
      },
      {
        name: 'Wedding',
        when: 'Saturday 14 Feb, 11 am',
        where: 'Bolgatty Palace',
        dress: 'Traditional',
        coming: 186,
        pct: 96,
        bg: '#FCE6CC',
      },
      {
        name: 'Reception',
        when: 'Saturday 14 Feb, 7 pm',
        where: 'Grand Hyatt, Kochi',
        dress: 'Formal',
        coming: 170,
        pct: 88,
        bg: '#D7ECF0',
      },
    ],
  },

  numbers: {
    heading: 'What if no one had to call to ask “which venue?” again',
    initials: ['LA', 'VF', 'PS'],
    badge: 'Replies as they happen',
    big: '5 min',
    bigNote: 'from signing up to sharing your page on WhatsApp',
    live: 'Live',
    comingLabel: 'Coming to the wedding',
    coming: 186,
    daysLabel: 'Wedding in',
    days: 78,
    daysUnit: 'days',
    waitingLabel: 'Yet to reply',
    waiting: 23,
  },

  statement:
    'Made for families. Simple enough for parents to set up, private for every guest, and beautiful on every phone. One link that does the work of printed cards, a hundred phone calls and a spreadsheet of replies.',

  photoScenes: {
    couple: {
      line: 'Together with our families',
      names: 'Anu & Rahul',
      date: '14 February 2027',
      chip: 'Anu and Rahul, 186 coming',
    },
    haldi: { title: 'Haldi', sub: 'Wear yellow, bring smiles', chip: 'Haldi, Friday 10 am' },
    guest: {
      title: 'Anu & Rahul are getting married',
      link: 'linksmyevent.com/anu-rahul',
      message: 'You’re invited! All the details are here.',
      time: '7:42 pm',
      chip: 'Replied in one tap',
    },
  },

  demo: {
    tag: 'Try it',
    heading: 'Open an invitation, the way your guests will',
    sub: 'Tap the envelope. This is exactly what guests see when they open your link from WhatsApp: the opening moment, the countdown, every function and the reply button.',
    points: [
      'Opens in under two seconds on any phone',
      'No app, no sign-up for guests',
      'Calm version for phones set to reduce motion',
    ],
    invited: 'You’re invited',
    open: 'Open the invitation',
    again: 'See the envelope again',
    reply: 'Reply to the invitation',
    invitation: {
      line: 'Together with our families',
      names: 'Anu & Rahul',
      invite: 'invite you to celebrate their wedding',
      date: 'Saturday, 14 February',
      place: 'Bolgatty Palace, Kochi',
      seal: 'A&R',
      countdown: [
        { value: '78', unit: 'days' },
        { value: '04', unit: 'hours' },
        { value: '31', unit: 'mins' },
      ],
      functions: [
        { name: 'Haldi', when: 'Fri, 10 am' },
        { name: 'Sangeet', when: 'Fri, 7 pm' },
        { name: 'Wedding', when: 'Sat, 11 am' },
      ],
    },
  },

  /** Sample reviews for the design. Keep `enabled: false` until real reviews from couples replace them. */
  reviews: {
    enabled: false,
    label: 'Sample reviews, to be replaced with real ones before launch',
    heading: 'What couples and families say',
    sub: 'From the first message to the last function, the link does the asking, the directions and the counting.',
    items: [
      {
        quote:
          'My father made our page on his phone in one evening. He was so proud sending the link to every uncle on WhatsApp.',
        name: 'Meera and Arjun',
        meta: 'Wedding, Thrissur',
        initials: 'MA',
        bg: '#FCE6CC',
      },
      {
        quote: 'Five functions, five venues, and nobody called to ask where the sangeet was. Not even once.',
        name: 'Sneha and Karthik',
        meta: 'Wedding, Bengaluru',
        initials: 'SK',
        bg: '#D7ECF0',
      },
      {
        quote:
          'Replies came in for each function, so the caterer had exact numbers for the haldi and the reception.',
        name: 'Lakshmi',
        meta: 'Mother of the bride, Kochi',
        initials: 'L',
        bg: '#DDF0E3',
      },
      {
        quote: 'Our grandparents opened it straight from WhatsApp. No app, no password, just one big button.',
        name: 'Fathima and Imran',
        meta: 'Nikah, Kozhikode',
        initials: 'FI',
        bg: '#EAE2FA',
      },
    ],
  },

  celebrations: {
    heading: 'Not a wedding? Every celebration is welcome.',
    items: [
      'Engagement',
      'Onam',
      'Diwali',
      'Christmas',
      'Eid',
      'Birthdays',
      'Baby showers',
      'Housewarmings',
      'Anniversaries',
    ],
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

  pricing: {
    seo: {
      title: 'Pricing: start free, upgrade any time | Linksmyevent',
      description:
        'Start free with one page. Paid plans add every design, unlimited replies, more photos, your own domain and co-editors. Pay by UPI, card or net banking.',
    },
    heading: 'Start free. Upgrade when you need more.',
    sub: 'Every plan includes the invitation, functions, maps, countdown and replies. No card needed to start.',
    billing: { label: 'Billing', monthly: 'Monthly', yearly: 'Yearly', yearlyTag: '2 months free' },
    /** False while the prices below are samples. Production deploys refuse to run until this is true. */
    pricesFinal: false,
    perMonth: 'a month',
    perYear: 'a year',
    forever: 'forever',
    aboutMonthly: 'About {price} a month',
    plans: [
      {
        id: 'free',
        name: 'Free',
        who: 'To try it for one celebration',
        monthlyPaise: 0,
        yearlyPaise: 0,
        cta: 'Start free',
        items: ['1 live page', '2 functions', '100 replies', '100 photos', 'Small Linksmyevent badge'],
      },
      {
        id: 'plus',
        name: 'Plus',
        who: 'For most weddings',
        badge: 'Best for weddings',
        monthlyPaise: 29900,
        yearlyPaise: 299000,
        cta: 'Choose Plus',
        items: [
          '3 live pages',
          'Every function, unlimited replies',
          '5 GB of photos',
          'Every design, premium too',
          'Your own domain and a password page',
          'No badge, 1 co-editor',
        ],
      },
      {
        id: 'pro',
        name: 'Pro',
        who: 'For big families and many events',
        monthlyPaise: 69900,
        yearlyPaise: 699000,
        cta: 'Choose Pro',
        items: ['10 live pages', 'Everything in Plus', '25 GB of photos', '5 co-editors'],
      },
      {
        id: 'business',
        name: 'Business',
        who: 'For wedding planners',
        monthlyPaise: 199900,
        yearlyPaise: 1999000,
        cta: 'Talk to us',
        items: [
          'Unlimited live pages',
          'Everything in Pro',
          '100 GB of photos',
          'Your logo instead of ours',
          'Seats for your team',
        ],
      },
    ],
    note: 'Prices in Indian rupees. Pay with UPI, card or net banking. Cancel any time; your page stays as a memory.',
    compareHeading: 'Compare plans',
    compareFirst: 'What you get',
    compare: [
      { row: 'Live pages', values: ['1', '3', '10', 'Unlimited'] },
      { row: 'Functions per page', values: ['2', 'Unlimited', 'Unlimited', 'Unlimited'] },
      { row: 'Replies per page', values: ['100', 'Unlimited', 'Unlimited', 'Unlimited'] },
      { row: 'Photo space', values: ['100 photos', '5 GB', '25 GB', '100 GB'] },
      { row: 'Premium designs', values: ['no', 'yes', 'yes', 'yes'] },
      { row: 'Your own domain', values: ['no', 'yes', 'yes', 'yes'] },
      { row: 'Password page', values: ['no', 'yes', 'yes', 'yes'] },
      { row: 'Linksmyevent badge', values: ['Shown', 'Hidden', 'Hidden', 'Your logo'] },
      { row: 'Co-editors', values: ['None', '1', '5', 'Team seats'] },
      { row: 'Reminders on WhatsApp', values: ['yes', 'yes', 'yes', 'yes'] },
      { row: 'QR card for print', values: ['yes', 'yes', 'yes', 'yes'] },
    ],
    faqHeading: 'Questions about paying',
    faqSub: 'Still unsure? Write to us at hello@linksmyevent.com and a real person will reply.',
    faq: [
      {
        q: 'Can I pay once for the year?',
        a: 'Yes. Yearly plans are paid once with UPI, card or net banking. We remind you by email before it ends.',
      },
      {
        q: 'What happens when my plan ends?',
        a: 'Your page stays online as a read-only memory page. Extra pages are hidden, never deleted, until you renew.',
      },
      {
        q: 'Do you give GST invoices?',
        a: 'Yes. Every payment comes with a GST invoice you can download.',
      },
      {
        q: 'Can I get a refund?',
        a: 'Yes, in the cases our refund policy lists. Write to us and a real person will help.',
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
        'Browse designs for weddings, engagements, birthdays, baby showers, festivals and anniversaries. Each one works with your own words and photos.',
    },
    heading: 'Designs for every celebration',
    sub: 'Each design works with your own words and photos. Try one, switch any time, nothing gets lost.',
    count: '{n} designs',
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
      festive: 'festivals',
      other: 'other celebrations',
    },
    colours: 'Colours',
    use: 'Use it',
    allDesigns: 'See all designs',
    tryLive: 'Try it live',
    trying: 'Playing live',
    fullScreen: 'Open full screen',
    liveNote: 'A sample couple, with your names it looks just as good. Replies on the sample are not sent.',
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
      plus: '{name} is a Plus design. Try it with your own names for free; to make your page live with it you need a paid plan (Plus, Pro or Business).',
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
    heading: 'We’d love to help you plan the celebration.',
    writeToUs: 'Write to us',
    columns: [
      {
        title: 'Product',
        links: [
          { label: 'Features', href: '/#functions' },
          { label: 'Designs', href: '/templates' },
          { label: 'Pricing', href: '/pricing' },
        ],
      },
      {
        title: 'Celebrations',
        links: [
          { label: 'Weddings', href: '/templates' },
          { label: 'Engagements', href: '/templates' },
          { label: 'Festivals', href: '/templates' },
        ],
      },
      {
        title: 'Company',
        links: [
          { label: 'Contact', href: '/contact' },
          { label: 'Privacy', href: '/privacy' },
          { label: 'Terms', href: '/terms' },
        ],
      },
    ],
    note: 'Made in India for celebrations everywhere.',
    rights: 'All rights reserved.',
  },
} as const

export type Site = typeof site
