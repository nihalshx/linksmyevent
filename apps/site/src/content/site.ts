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
    appUrl: 'https://app.linksmyevent.com',
    email: 'hello@linksmyevent.com',
    tagline: 'One beautiful link for every celebration',
  },

  /** Phase 1 is a free beta. Turn off when paid plans launch. */
  beta: true,
  /** Legal pages show a review notice until a lawyer has signed them off. */
  legalDraft: true,

  announcement: {
    enabled: true,
    text: 'Free during beta. Couples who join now get Plus free for a year when paid plans launch.',
    link: '/pricing',
    linkText: 'How it works',
  },

  nav: [
    { label: 'Designs', href: '/templates' },
    { label: 'How it works', href: '/#how-it-works' },
    { label: 'Pricing', href: '/pricing' },
    { label: 'Questions', href: '/#questions' },
  ],

  cta: {
    primary: 'Make your page, free',
    short: 'Make your page',
    signIn: 'Sign in',
    designs: 'See the designs',
  },

  trust: ['Free during beta', 'Guests don’t need an app', 'Hidden from Google'],

  home: {
    seo: {
      title: 'Linksmyevent: wedding website and RSVP in one link',
      description:
        'A beautiful wedding page with every function, venue maps and RSVPs. Make it on your phone in 5 minutes and share one link on WhatsApp. Free during beta.',
    },
    hero: {
      headline: ['Send one link.', 'Know who’s coming.'],
      sub: 'One page for your wedding with every function, venue maps and RSVPs. Make it on your phone in five minutes, share it on WhatsApp, and watch the replies come in.',
    },
    questions: {
      heading: 'The questions stop.',
      sub: 'Every function has its own time, venue, map and dress code on the page, so guests stop asking and you stop forwarding location pins.',
      bubbles: [
        'Which hall is the sangeet in?',
        'Send location pls',
        'Is it veg only?',
        'What time is the muhurtham?',
        'How many from your side?',
        'Can I bring the kids?',
        'Is haldi only for family?',
        'What should we wear to the mehendi?',
      ],
    },
    steps: {
      heading: 'Ready before your chai gets cold',
      items: [
        {
          title: 'Tell us about your day',
          text: 'Your names, then each function: haldi, mehendi, sangeet, wedding, reception. Paste a Google Maps link and we add the map and directions.',
        },
        {
          title: 'Pick a design',
          text: 'Royal, Kerala Kasavu, Chapel and more, made by our design team. Change it any time; nothing you typed is lost.',
        },
        {
          title: 'Share one link',
          text: 'Send it on WhatsApp, put the QR code on your printed card, and watch replies arrive per function.',
        },
      ],
    },
    features: {
      heading: 'Everything guests ask, on one page',
      items: {
        functions: {
          title: 'Every function, with its own map',
          text: 'Time, venue, dress code and a Get directions button for each one. Guests can add it to their calendar in one tap.',
        },
        headcount: {
          title: 'Headcount per function',
          text: 'Guests reply for each function and choose their food, so you can give the caterer real numbers, not guesses.',
        },
        remind: {
          title: 'Remind on WhatsApp',
          text: 'See who hasn’t replied and nudge them one by one from your own WhatsApp, with the link already in the message.',
        },
        switch: {
          title: 'Change the design, keep everything',
          text: 'Try another look the night before you share. Your names, functions and photos stay exactly as they were.',
        },
        qr: {
          title: 'QR for printed cards',
          text: 'Print the code on your card so elders can scan it and land on the page.',
        },
        privacy: {
          title: 'Private by default',
          text: 'Your page is hidden from Google. We never handle money, and guest details are never shown to anyone else.',
        },
      },
    },
    app: {
      heading: 'Run it from your phone',
      sub: 'Check who’s coming between the mehendi and the sangeet. Nudge the cousins who haven’t replied. Add the reception venue when it’s finally decided. Your page updates in seconds.',
      points: ['Replies per function, live', 'One-tap WhatsApp reminders', 'Change any detail, any time'],
    },
    marquee: {
      heading: 'Designs for every kind of family',
      sub: 'Made by our own design team, tested on cheap phones and slow networks.',
    },
    finalCta: {
      heading: 'Your guests are waiting for the link',
      sub: 'Make your page tonight. It takes about five minutes, and it’s free while we’re in beta.',
    },
  },

  faq: [
    {
      q: 'Is it really free?',
      a: 'Yes, everything is free while we’re in beta. When paid plans launch, couples who joined in the beta get Plus free for a year. A free plan will always be available.',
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
      title: 'Pricing: free during beta | Linksmyevent',
      description:
        'Linksmyevent is free during the beta, with every feature unlocked. See what each plan will include when paid plans launch.',
    },
    heading: 'Free while we’re in beta',
    sub: 'Every feature is unlocked during the beta. When paid plans launch, couples who joined in the beta get Plus free for one year.',
    plansHeading: 'Plans after the beta',
    plansSub: 'Prices will be announced before launch. Your page never goes offline when a plan ends.',
    plans: [
      {
        id: 'free',
        name: 'Free',
        for: 'For one simple celebration',
        price: 'Always free',
        features: [
          '1 live page',
          '2 functions',
          '100 RSVP replies',
          '100 photos',
          'Free designs',
          'Small Linksmyevent badge',
        ],
      },
      {
        id: 'plus',
        name: 'Plus',
        for: 'For most weddings',
        price: 'Free for a year for beta couples',
        highlight: true,
        features: [
          '3 live pages',
          'Unlimited functions and replies',
          '5 GB of photos',
          'All designs, including premium',
          'Your own domain',
          'Password page',
          '1 co-editor',
          'No badge',
        ],
      },
      {
        id: 'pro',
        name: 'Pro',
        for: 'For big families and many events',
        price: 'Price at launch',
        features: ['10 live pages', 'Everything in Plus', '25 GB of photos', '5 co-editors'],
      },
      {
        id: 'business',
        name: 'Business',
        for: 'For wedding planners',
        price: 'Price at launch',
        features: [
          'Unlimited live pages',
          'Everything in Pro',
          '100 GB of photos',
          'Team seats',
          'Your logo on every page',
        ],
      },
    ],
    faq: [
      {
        q: 'What happens to my page when the beta ends?',
        a: 'Nothing breaks. Beta couples move to Plus free for a year, and your link keeps working.',
      },
      {
        q: 'What happens when a paid plan ends?',
        a: 'Your page stays online as a read-only memory page. Nothing is deleted, and you can pick up where you left off.',
      },
      {
        q: 'Do you take a cut of gifts or payments?',
        a: 'No. We never handle money for couples and don’t put payment links on event pages.',
      },
      {
        q: 'How will I pay?',
        a: 'When paid plans launch you’ll be able to pay by UPI, card or net banking through Razorpay. We never see your card or UPI details.',
      },
    ],
  },

  templatesPage: {
    seo: {
      title: 'Wedding and event website designs | Linksmyevent',
      description:
        'Browse designs for weddings, engagements, birthdays, baby showers and anniversaries. Type your names to see them on every design.',
    },
    heading: 'Pick a design that feels like your family',
    sub: 'Type your names to see them on every design. You can switch any time without losing what you wrote.',
  },

  footer: {
    note: 'Made in India for celebrations everywhere.',
  },
} as const

export type Site = typeof site
