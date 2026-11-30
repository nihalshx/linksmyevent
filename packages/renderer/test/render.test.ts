import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { EventContentSchema, type EventContent } from '@linksmyevent/content'
import { describe, expect, it } from 'vitest'
import {
  EVENT_PAGE_CSP,
  IMPORT_MAP,
  IMPORT_MAP_HASH,
  TemplateManifestSchema,
  countdownLabel,
  countdownTarget,
  dayCount,
  daysUntil,
  formatDate,
  formatTime,
  icsFile,
  numberWords,
  ordinal,
  yearsTogether,
  renderEventPage,
  type RenderRuntime,
  type TemplateBundle,
} from '../src'

const sample = (name: string): EventContent =>
  EventContentSchema.parse(
    JSON.parse(readFileSync(join(import.meta.dirname, '../../content/samples', name), 'utf8')),
  )

const section = (type: string, body: string) => [
  `sections/${type}.liquid`,
  `<section id="${type}">${body}</section>`,
]

const bundle: TemplateBundle = {
  manifest: TemplateManifestSchema.parse({
    id: 'test',
    name: 'Test',
    version: '1.0.0',
    occasions: ['wedding'],
    tier: 'free',
    palettes: [
      { id: 'light', name: 'Light', vars: { '--bg': '#ffffff', '--ink': '#111111', '--accent': '#0e7a55' } },
      {
        id: 'maroon',
        name: 'Maroon',
        vars: { '--bg': '#5a1830', '--ink': '#fbf1e4', '--accent': '#e2c07a' },
      },
    ],
    fonts: ['Cormorant Garamond'],
    introAnimations: ['curtain-reveal', 'none'],
  }),
  files: Object.fromEntries([
    [
      'layout.liquid',
      '<!doctype html><html {{ page.html_attrs | raw }}><head>{{ page.head | raw }}</head><body {{ page.body_attrs | raw }}>{{ page.sections | raw }}{{ page.scripts | raw }}</body></html>',
    ],
    ['styles.css', 'body{background:var(--bg)}'],
    section(
      'cover',
      '<h1>{{ content.people.primary }}</h1><p class="date">{{ content.mainDate | date_local }}</p><img src="{{ content.cover.photo | img: 800 }}">',
    ),
    section('countdown', '<p class="cd">{{ content.mainDate | countdown_label }}</p>'),
    section('story', '<p class="story">{{ content.story.text }}</p>'),
    section(
      'functions',
      '{% for fn in content.functions %}<article><b>{{ fn.name }}</b> {{ fn.startsAt | time_local }} <a class="dir" href="{{ fn | maps_directions }}">Directions</a> <a class="ics" href="{{ fn | ics_url }}">Calendar</a></article>{% endfor %}',
    ),
    section('rsvp', '<form action="{{ runtime.rsvpUrl }}"></form>'),
    section('album', '{% for p in content.album.photos %}<img src="{{ p | img: 400 }}">{% endfor %}'),
    section('livestream', '<a href="{{ content.livestream.url }}">Live</a>'),
    section('links', '{% for l in content.links %}<a href="{{ l.url }}">{{ l.label }}</a>{% endfor %}'),
    section(
      'faq',
      '{% for f in content.faq %}<details><summary>{{ f.q }}</summary>{{ f.a }}</details>{% endfor %}',
    ),
    section(
      'footer',
      '{% if runtime.showBadge %}<a class="badge" href="https://linksmyevent.com">Made with Linksmyevent</a>{% endif %}<a href="{{ "Come!" | wa_share }}">Share</a>',
    ),
  ]),
  assets: {},
}

const runtime = (over: Partial<RenderRuntime> = {}): RenderRuntime => ({
  eventId: 'evt_test',
  pageUrl: 'https://priya-rahul.linksmyevent.com/',
  rsvpUrl: '/_rsvp',
  showBadge: true,
  now: new Date('2026-11-26T06:00:00Z'),
  assetBase: '/_t/test@1.0.0',
  runtimeBase: '/_lme',
  icsBase: '/_ics/evt_test',
  reportUrl: 'https://linksmyevent.com/report?e=evt_test',
  mediaUrl: (ref, w) => `/_m/evt_test/${ref.id}/${w}.webp`,
  ...over,
})

describe('renderEventPage', () => {
  const wedding = sample('wedding-5-functions.json')

  it('renders sections in the couple’s order and skips hidden or empty ones', () => {
    const content = structuredClone(wedding)
    content.sections = [
      { type: 'functions', enabled: true },
      { type: 'cover', enabled: true },
      { type: 'story', enabled: false },
      { type: 'countdown', enabled: true },
      { type: 'rsvp', enabled: true },
      { type: 'album', enabled: true },
      { type: 'livestream', enabled: true },
      { type: 'links', enabled: true },
      { type: 'faq', enabled: true },
      { type: 'footer', enabled: true },
    ]
    content.album.photos = []
    const html = renderEventPage({ bundle, content, runtime: runtime() })
    const order = [...html.matchAll(/<section id="(\w+)"/g)].map((m) => m[1])
    expect(order).toEqual(['functions', 'cover', 'countdown', 'rsvp', 'livestream', 'links', 'faq', 'footer'])
  })

  it('escapes everything couples type (no script injection)', () => {
    const content = structuredClone(wedding)
    content.people.primary = '<script>alert(1)</script>'
    content.story = { text: '<img src=x onerror=alert(1)>' }
    content.faq = [{ q: '"><b>bold</b>', a: 'ok' }]
    const html = renderEventPage({ bundle, content, runtime: runtime() })
    expect(html).not.toContain('<script>alert(1)</script>')
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(html).not.toContain('<img src=x')
    expect(html).not.toContain('"><b>bold</b>')
  })

  it('formats dates and times in the event’s time zone', () => {
    const html = renderEventPage({ bundle, content: wedding, runtime: runtime() })
    expect(html).toContain('Sunday, 14 February 2027')
    expect(html).toContain('<b>Sangeet</b> 7:00 pm')
    expect(html).toContain('In 80 days')
  })

  it('links directions, calendar files and images through the host', () => {
    const html = renderEventPage({ bundle, content: wedding, runtime: runtime() })
    expect(html).toContain('href="https://www.google.com/maps/dir/?api=1&amp;destination=9.9831,76.2672"')
    expect(html).toContain('href="/_ics/evt_test/fn_sangeet001.ics"')
    expect(html).toContain('src="/_m/evt_test/med_sample0001/800.webp"')
  })

  it('uses the couple’s palette, falls back to the first, and never accepts other values', () => {
    const maroon = renderEventPage({
      bundle,
      content: { ...wedding, look: { ...wedding.look, palette: 'maroon' } },
      runtime: runtime(),
    })
    expect(maroon).toContain(':root{--bg:#5a1830;--ink:#fbf1e4;--accent:#e2c07a}')
    const unknown = renderEventPage({
      bundle,
      content: { ...wedding, look: { ...wedding.look, palette: 'nope' } },
      runtime: runtime(),
    })
    expect(unknown).toContain(':root{--bg:#ffffff')
  })

  it('is hidden from search engines and carries Open Graph tags', () => {
    const html = renderEventPage({
      bundle,
      content: wedding,
      runtime: runtime({ ogImageUrl: 'https://x.test/og.jpg' }),
    })
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">')
    expect(html).toContain('<meta property="og:title" content="Priya &amp; Rahul’s wedding">')
    expect(html).toContain('<meta property="og:description" content="14 February 2027, Kochi">')
    expect(html).toContain('<meta property="og:image" content="https://x.test/og.jpg">')
  })

  it('runs the opening animation only if the template offers it, and never in preview', () => {
    const on = renderEventPage({ bundle, content: wedding, runtime: runtime() })
    expect(on).toContain('<body data-intro="curtain-reveal">')
    const preview = renderEventPage({ bundle, content: wedding, runtime: runtime({ preview: true }) })
    expect(preview).not.toContain('data-intro')
    const notOffered = structuredClone(wedding)
    notOffered.look.introAnimation = 'envelope-open'
    expect(renderEventPage({ bundle, content: notOffered, runtime: runtime() })).not.toContain('data-intro')
  })

  it('shows the badge only when the plan does', () => {
    expect(renderEventPage({ bundle, content: wedding, runtime: runtime() })).toContain(
      'Made with Linksmyevent',
    )
    expect(
      renderEventPage({ bundle, content: wedding, runtime: runtime({ showBadge: false }) }),
    ).not.toContain('Made with Linksmyevent')
  })

  it('renders Malayalam, long names and pages with no photos', () => {
    for (const name of ['malayalam.json', 'long-names.json', 'no-photos.json', 'birthday.json']) {
      const html = renderEventPage({ bundle, content: sample(name), runtime: runtime() })
      expect(html).toContain('</html>')
    }
    expect(renderEventPage({ bundle, content: sample('malayalam.json'), runtime: runtime() })).toContain(
      'പ്രിയ',
    )
  })

  it('puts runtime settings in a JSON block, not an inline script', () => {
    const html = renderEventPage({ bundle, content: wedding, runtime: runtime() })
    expect(html).toContain(
      '<script type="application/json" id="lme-runtime">{"eventId":"evt_test","rsvpUrl":"/_rsvp"',
    )
    expect(html).toContain('<script type="module" src="/_lme/page.js"></script>')
  })
})

describe('dates', () => {
  it('counts days in the event’s zone', () => {
    const now = new Date('2027-02-13T20:00:00Z') // already 14 Feb, 01:30 in India
    expect(daysUntil('2027-02-14', 'Asia/Kolkata', now)).toBe(0)
    expect(daysUntil('2027-02-14T10:30:00+05:30', 'Asia/Kolkata', now)).toBe(0)
    expect(countdownLabel(1)).toBe('Tomorrow')
    expect(countdownLabel(-3)).toBe('Done')
  })
  it('formats', () => {
    expect(formatDate('2027-02-14', 'Asia/Kolkata', 'short')).toBe('Sun, 14 Feb')
    expect(formatTime('2027-02-14T10:30:00+05:30', 'Asia/Kolkata')).toBe('10:30 am')
  })
})

describe('calendar', () => {
  it('builds a valid .ics for one function', () => {
    const wedding = sample('wedding-5-functions.json')
    const ics = icsFile(
      wedding,
      wedding.functions[2]!,
      'https://priya-rahul.linksmyevent.com/',
      new Date('2026-11-26T00:00:00Z'),
    )
    expect(ics).toContain('BEGIN:VEVENT')
    expect(ics).toContain('DTSTART:20270213T133000Z')
    expect(ics).toContain('DTEND:20270213T180000Z')
    expect(ics).toContain('SUMMARY:Sangeet: Priya & Rahul’s wedding')
    expect(ics).toContain('LOCATION:Grand Hyatt Kochi Bolgatty\\, Bolgatty Island')
    expect(ics.split('\r\n').every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true)
    const tricky = { ...wedding.functions[0]!, venueName: 'Hall A; Gate 2', notes: 'Line one\nLine two' }
    const escaped = icsFile(wedding, tricky, 'https://x.test/').replace(/\r\n /g, '')
    expect(escaped).toContain('LOCATION:Hall A\\; Gate 2')
    expect(escaped).toContain('Line one\\nLine two')
  })
})

describe('security headers', () => {
  it('allows exactly the import map by hash', async () => {
    const { createHash } = await import('node:crypto')
    const hash = `sha256-${createHash('sha256').update(IMPORT_MAP).digest('base64')}`
    expect(IMPORT_MAP_HASH).toBe(hash)
    expect(EVENT_PAGE_CSP).toContain(`'${hash}'`)
  })
  it('blocks third-party scripts and other sites framing the page', () => {
    expect(EVENT_PAGE_CSP).toMatch(/script-src 'self' 'sha256-[^']+' https:\/\/challenges\.cloudflare\.com/)
    expect(EVENT_PAGE_CSP).toContain("default-src 'none'")
    expect(EVENT_PAGE_CSP).not.toContain('unsafe-eval')
  })
  // The account shares linksmyevent.com with event pages by path (build roadmap Part 1), so a page must
  // never run inline or eval'd script.
  it('never lets a page run inline or eval-ed script', () => {
    const scriptSrc = EVENT_PAGE_CSP.split(';').find((d) => d.trim().startsWith('script-src'))!
    expect(scriptSrc).not.toContain("'unsafe-inline'")
    expect(scriptSrc).not.toContain("'unsafe-eval'")
  })
  it('lets the account on the website frame a page for its preview', () => {
    const ancestors = EVENT_PAGE_CSP.split(';').find((d) => d.trim().startsWith('frame-ancestors'))!
    expect(ancestors).toContain(' https://linksmyevent.com')
    expect(ancestors).toContain(' https://staging.linksmyevent.com')
    expect(ancestors).not.toContain('app.')
  })
})

describe('years together (Forever)', () => {
  const content = (marriedYear?: number) => ({
    mainDate: '2027-05-01',
    people: { primary: 'Joseph', marriedYear },
  })
  it('counts the years since the couple married', () => {
    expect(yearsTogether(content(2002))).toBe(25)
  })
  it('is 0 when the year is unknown or not before the celebration', () => {
    expect(yearsTogether(content())).toBe(0)
    expect(yearsTogether(content(2027))).toBe(0)
  })
  it('writes 1st, 2nd, 3rd and the teens correctly', () => {
    const cases: [number, string][] = [
      [1, '1st'],
      [2, '2nd'],
      [3, '3rd'],
      [4, '4th'],
      [11, '11th'],
      [12, '12th'],
      [13, '13th'],
      [21, '21st'],
      [22, '22nd'],
      [25, '25th'],
      [101, '101st'],
      [111, '111th'],
    ]
    for (const [n, word] of cases) expect(ordinal(n)).toBe(word)
  })
})

describe('helpers for the new designs', () => {
  const fn = (id: string, startsAt: string) => ({ id, startsAt })
  it('counts down to the earliest function on the main day', () => {
    expect(
      countdownTarget({
        mainDate: '2027-02-14',
        timeZone: 'Asia/Kolkata',
        functions: [
          fn('a', '2027-02-13T04:30:00.000Z'),
          fn('b', '2027-02-14T06:00:00.000Z'),
          fn('c', '2027-02-14T05:30:00.000Z'),
        ],
      }),
    ).toBe('2027-02-14T05:30:00.000Z')
  })
  it('falls back to the first function, then to the start of the main day in the event’s zone', () => {
    expect(
      countdownTarget({
        mainDate: '2027-02-20',
        timeZone: 'Asia/Kolkata',
        functions: [fn('a', '2027-02-13T04:30:00.000Z')],
      }),
    ).toBe('2027-02-13T04:30:00.000Z')
    expect(countdownTarget({ mainDate: '2027-02-14', timeZone: 'Asia/Kolkata', functions: [] })).toBe(
      '2027-02-13T18:30:00.000Z',
    )
  })
  it('counts the different days the functions fall on', () => {
    expect(
      dayCount(
        [
          fn('a', '2027-02-13T04:30:00.000Z'),
          fn('b', '2027-02-13T13:30:00.000Z'),
          fn('c', '2027-02-14T05:30:00.000Z'),
        ],
        'Asia/Kolkata',
      ),
    ).toBe(2)
  })
  it('writes small numbers as words', () => {
    expect(numberWords(1)).toBe('one')
    expect(numberWords(5)).toBe('five')
    expect(numberWords(12)).toBe('12')
  })
})
