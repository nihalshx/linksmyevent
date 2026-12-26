import { join } from 'node:path'
import type { Server } from 'node:http'
import type { Browser, BrowserContextOptions, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { EventContent } from '@linksmyevent/content'
import { renderEventPage } from '@linksmyevent/renderer'
import { buildBundle } from '../src/bundle'
import { launchBrowser } from '../src/check/browser'
import { renderLocal } from '../src/local-render'
import { startPreview } from '../src/preview'
import { loadSample } from '../src/samples'

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'kavad-nights')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/kavad-nights@1.0.1/assets'

/** The page as the page server draws it with a Google Maps key (the local preview has none). */
function withMapsKey(content: EventContent, songUrl?: string) {
  return renderEventPage({
    bundle: buildBundle(dir),
    content: {
      ...content,
      look: { ...content.look, templateId: 'kavad-nights', introAnimation: 'none' },
    },
    runtime: {
      eventId: 'evt_preview',
      pageUrl: 'http://localhost/',
      rsvpUrl: '/_rsvp',
      showBadge: true,
      now: new Date('2026-12-25T06:00:00Z'),
      assetBase: '/_t/kavad-nights@1.0.1',
      runtimeBase: '/_lme',
      icsBase: '/_ics/evt_preview',
      reportUrl: 'https://linksmyevent.com/report',
      mediaUrl: (ref, w) => `/_m/evt_preview/${ref.id}/${w}.webp`,
      mapsEmbedKey: 'test-key',
      songUrl,
    },
  })
}
const switched = (content: EventContent, settings: Partial<EventContent['settings']>): EventContent => ({
  ...content,
  settings: { ...content.settings, ...settings },
})
/** The same page with other names for the functions. */
const named = (content: EventContent, names: string[]): EventContent => ({
  ...content,
  functions: names.map((name, i) => ({ ...content.functions[0]!, id: `fn_test${i}`, name })),
})
/** The same page with its sections in another order, or some of them only. */
const ordered = (content: EventContent, types: string[]): EventContent => ({
  ...content,
  sections: types.map((type) => ({ type, enabled: true })) as EventContent['sections'],
})
const KIT_ORDER = [
  'cover',
  'countdown',
  'functions',
  'story',
  'album',
  'rsvp',
  'livestream',
  'links',
  'faq',
  'footer',
]
const without = (content: EventContent, ...off: string[]) =>
  ordered(
    content,
    KIT_ORDER.filter((t) => !off.includes(t)),
  )
/** The painted worlds, from top to bottom (the last one is the closing). */
const worlds = (html: string) => [...html.matchAll(/data-n="(\w+)"/g)].map((m) => m[1])
/** The walls and worlds, from top to bottom. */
const walk = (html: string) =>
  [
    ...html.matchAll(
      /class="(kn-wall kn-first|kn-wall|kn-hello|kn-left|kn-title|kn-days|kn-story|kn-photos|kn-reply|kn-live|kn-links|kn-know|lme-wishes|kn-closing|kn-made)"/g,
    ),
  ].map((m) => m[1]!.replace('kn-wall kn-first', 'WALL 1').replace('kn-wall', 'WALL 2').replace(/^kn-/, ''))

// The kit's own list and its own way of choosing, copied from its page.
// prettier-ignore
const KIND: [RegExp, string][] = [[/me+he?n?di|henna|teej|swing|मेह|മെഹ|മൈലാഞ്ചി|மெஹ/i, 'green'], [/haldi|turmeric|mayoun|ubtan|pool|हल्दी|ഹൽദി|மஞ்சள்|நலங்கு/i, 'yellow'], [/sang[ei]+t|music|danc|garba|dj|cocktail|party|संगीत|സംഗീത|சங்கீத/i, 'indigo'], [/recept|dinner|lunch|feast|engag|ring|anniv|cake|रिसेप्शन|सगाई|भोज|റിസപ്ഷൻ|നിശ്ചയ|സദ്യ|வரவேற்பு|நிச்சய/i, 'plum'], [/ceremony|wedding|marriage|phera|vivah|shaadi|kalyan|muhu?rt|nikk?ah|puja|pooja|विवाह|शादी|വിവാഹ|കല്യാണ|திருமண|முகூர்த்த/i, 'rose'], [/vida|farewell|brunch|breakfast|welcome|arriv|baraat|विदाई|बारात|സ്വാഗത/i, 'blue']]
function kitWorlds(names: string[]) {
  const all = ['green', 'yellow', 'indigo', 'rose', 'plum', 'blue']
  const hit = names.map((name) => (KIND.find(([r]) => r.test(name)) ?? [])[1] as string | undefined)
  const free = all.filter((a) => !hit.includes(a))
  let n = 0
  return hit.map((h) => h || free[n++] || all[n++ % all.length]!)
}

describe('Kavad Nights (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, now?: Date) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...(now ? { now } : {}) })
  const html = draw(content)

  it('opens with the owner’s film behind the painted doors, playing only the seconds the kit names', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain('data-cut="0.8 8.4"')
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(film).toContain('preload="auto"')
    expect(html).toContain(`<img class="kn-still" src="${ASSETS}/opening.webp"`)
    expect(html).toContain('<p class="kn-tip">Tap to open the story box</p>')
    expect(html).toContain('aria-label="Open the invitation"')
    expect(html).toContain('data-part="envelope"')
  })

  it('writes the names in the arch: the hosts, the names around “&”, the date over the city', () => {
    expect(html).toContain('data-part="above-names">With the blessings of the Menon and Nair families</p>')
    expect(html).toContain(
      '<span class="kn-n kn-w0"><span class="kn-name">Priya</span></span><span class="kn-amp kn-w0">&amp;</span><span class="kn-n kn-w0"><span class="kn-name">Rahul</span></span>',
    )
    expect(html).toContain('data-part="date">14 February 2027<br>Kochi</p>')
    expect(draw(loadSample('birthday.json'))).toMatch(
      /<h1[^>]*><span class="kn-n kn-w0"><span class="kn-name">Aarav<\/span><\/span><\/h1>/,
    )
  })

  it('stands the procession at the foot of the cover: horse, drummer, trumpeter, women, elephant', () => {
    const cover = html.slice(html.indexOf('id="cover"'), html.indexOf('</header>'))
    expect(
      [...cover.matchAll(/data-m="(\w+)" src="[^"]*kopen-(\w+)\.webp"/g)].map((m) => [m[2], m[1]]),
    ).toEqual([
      ['horse', 'step'],
      ['drum', 'bob'],
      ['horn', 'bob'],
      ['pots', 'bob'],
      ['eleph', 'step'],
    ])
  })

  it('hangs two puppets that are real buttons, then the tagline and the cover photo', () => {
    const hello = html.match(/<section class="kn-hello".*?<\/section>/s)?.[0] ?? ''
    expect(hello).toMatch(
      /<button class="kn-puppet kn-b" type="button" aria-label="Make the bride puppet dance">/,
    )
    expect(hello).toMatch(
      /<button class="kn-puppet kn-g" type="button" aria-label="Make the groom puppet dance">/,
    )
    expect(hello).toContain('<span class="kn-name">Two families, one celebration</span>')
    expect(hello).toContain(`/${content.cover.photo!.id}/`)
    // Without the story, the cover photo is still there.
    expect(draw(without(content, 'story'))).toContain(`/${content.cover.photo!.id}/`)
  })

  it('gives each celebration its own painted world and its details', () => {
    expect(html).toContain('<h2 class="kn-write">The celebrations</h2>')
    expect(
      [...html.matchAll(/<article class="kn-world kn-far kn-fn" id="([^"]+)"/g)].map((m) => m[1]),
    ).toEqual(content.functions.map((fn) => fn.id))
    expect(html).toContain('<p class="kn-day">Friday, 12 February</p><p>9:00 am to 12:00 pm</p>')
    // No end time: "onwards", as the kit writes it.
    expect(html).toContain('<p>4:00 pm onwards</p>')
    expect(html).toContain('<b>Menon House</b><br>14 Temple Road, Tripunithura, Kochi')
    expect(html).toContain('<p class="kn-note">Dinner will be served from 8 pm.</p>')
    expect(html).toContain('<p class="kn-note"><b>Dress code</b><br>Yellow</p>')
    expect(html.match(/>Directions<\/a>/g) ?? []).toHaveLength(content.functions.length)
    expect(html).toContain('href="/_ics/evt_preview/fn_haldi0001.ics" download')
    expect(html.match(/>Add to calendar<\/a>/g) ?? []).toHaveLength(content.functions.length)
    // The section begins with a function: its heading stands on the wall above, as in the kit.
    expect(html).toMatch(/id="functions"[^>]*>\s*<article/)
  })

  it('names the occasion over the celebrations', () => {
    expect(draw(loadSample('engagement.json'))).toContain('<h2 class="kn-write">The engagement</h2>')
    expect(draw(loadSample('anniversary.json'))).toContain('<h2 class="kn-write">The anniversary</h2>')
  })

  it('picks the world from the celebration’s name exactly as the kit does, in four languages', () => {
    expect(worlds(html)).toEqual(['yellow', 'green', 'indigo', 'rose', 'plum', 'blue'])
    const lists = [
      ['Mehndi', 'Haldi', 'Sangeet', 'The wedding', 'Reception'],
      ['Meehendi', 'Mehedi', 'MEHNDI night', 'Henna', 'Teej', 'Swing party'],
      ['Sangit', 'Sangiit', 'Sangeeet', 'Garba', 'DJ night', 'Cocktails', 'Pool party', 'Ubtan'],
      ['Nikah', 'Nikkah', 'Muhurtham', 'Muhrtham', 'Pooja', 'Griha Puja', 'Kalyanam', 'Pheras'],
      ['Ring ceremony', 'Engagement', 'Lunch', 'Cake cutting', 'Welcome dinner', 'Farewell brunch', 'Baraat'],
      ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'],
      ['A', 'Haldi', 'B', 'Sangeet', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'],
      ['मेहंदी', 'हल्दी', 'संगीत', 'सगाई', 'शादी', 'विदाई', 'रिसेप्शन'],
      ['മെഹന്തി', 'ഹൽദി', 'സംഗീത്', 'വിവാഹം', 'റിസപ്ഷൻ', 'സ്വാഗതം', 'വിരുന്ന്'],
      ['மெஹந்தி', 'நலங்கு', 'சங்கீத்', 'திருமணம்', 'வரவேற்பு', 'முகூர்த்தம்'],
      ['Pandakkal', 'Vratham and Nandi', 'Kashi Yatra', 'Grihapravesham', 'Thank-you Lunch'],
    ]
    for (const names of lists)
      expect(worlds(draw(named(content, names))), names.join(', ')).toEqual([...kitWorlds(names), 'blue'])
  })

  it('also knows the spellings mehandi and mehandhi, which the kit’s list does not have', () => {
    for (const name of ['Mehandi', 'Mehandhi', 'MEHANDI night', 'Mehandhi & music'])
      expect(worlds(draw(named(content, ['Haldi', name, 'Sangeet']))), name).toEqual([
        'yellow',
        'green',
        'indigo',
        'blue',
      ])
  })

  it('colours each heading as its world, and puts the small people in their places', () => {
    // prettier-ignore
    const TONE = { green: '#23602F', yellow: '#9A5A00', indigo: '#A3165A', rose: '#A32036', plum: '#5E2456', blue: '#B5361F' }
    for (const [name, tone] of Object.entries(TONE))
      expect(html).toContain(`data-n="${name}" style="--tone:${tone};`)
    const people = [...html.matchAll(/data-m="(\w+)" src="[^"]*\/(\w+-\w+)\.webp"/g)].map(
      (m) => `${m[2]} ${m[1]}`,
    )
    for (const p of [
      'green-swing swing',
      'green-par1 hop',
      'yellow-dog wag',
      'indigo-dance dance',
      'indigo-m1 bob',
      'rose-cow1 nod',
      'plum-tuba bob',
      'plum-man cheer',
      'blue-kite1 fly',
      'blue-camel step',
    ])
      expect(people).toContain(p)
    // The camel, from the kit's table: 571 across, 2068 down, 403 wide, 432 tall in a picture of 1536 × 2736.
    expect(html).toContain('style="left:37.174cqw;width:26.237cqw;bottom:15.365cqw"')
  })

  it('stands everything on two walls in the kit’s order', () => {
    const kit = draw(
      switched(ordered(content, KIT_ORDER), { wishes: true }),
      new Date('2027-02-01T06:00:00Z'),
    )
    expect(walk(kit)).toEqual([
      'WALL 1',
      'hello',
      'left',
      'title',
      'days',
      'WALL 2',
      'story',
      'photos',
      'reply',
      'live',
      'links',
      'know',
      'lme-wishes',
      'closing',
      'made',
    ])
  })

  it('keeps the couple’s own order, and always closes with the camel', () => {
    expect(walk(draw(switched(content, { wishes: false }), new Date('2027-02-01T06:00:00Z')))).toEqual([
      'WALL 1',
      'hello',
      'left',
      'story',
      'title',
      'days',
      'WALL 2',
      'reply',
      'photos',
      'live',
      'links',
      'know',
      'closing',
      'made',
    ])
    // None of the marks reaches the guest, and no wall is left open.
    expect(html).not.toContain('<!--kn:')
    expect(html.match(/<div\b/g)).toHaveLength(html.match(/<\/div>/g)!.length)
    expect(html.match(/<section\b/g)).toHaveLength(html.match(/<\/section>/g)!.length)
  })

  it('draws no empty wall when nothing stands on it', () => {
    const bare = draw(switched(ordered(content, ['cover', 'functions', 'footer']), { wishes: false }))
    expect(walk(bare)).toEqual(['WALL 1', 'hello', 'title', 'days', 'closing', 'made'])
    const none = draw(switched(without({ ...content, functions: [] }, 'countdown'), { wishes: false }))
    expect(walk(none).slice(0, 4)).toEqual(['WALL 1', 'hello', 'story', 'photos'])
    expect(none).not.toContain('id="functions"')
    for (const page of [bare, none])
      expect(page.match(/<div\b/g)).toHaveLength(page.match(/<\/div>/g)!.length)
  })

  it('draws no empty frames without photos', () => {
    const none = draw(loadSample('no-photos.json'))
    expect(none).toContain('id="story"')
    expect(none).not.toContain('class="kn-shot')
    expect(none).not.toContain('/_m/')
    expect(none).not.toContain('id="album"')
  })

  it('shows the photos to swipe sideways', () => {
    expect(bundle.manifest.photoSpots).toMatchObject({ cover: true, story: true, gallery: 8 })
    expect(html).toContain('role="group" aria-label="Photos of the couple"')
    expect(html.match(/<figure><img/g) ?? []).toHaveLength(content.album.photos.length)
  })

  it('keeps the reply form the renderer expects, on the letter under the painted box', () => {
    expect(html).toContain(`<img class="kn-letterbox" src="${ASSETS}/letterbox.webp"`)
    expect(html).toContain('<h2 class="kn-write">Will you come?</h2>')
    expect(html).toContain('Please tell us by 31 January.')
    expect(html).toMatch(/<form[^>]*data-rsvp/)
    for (const fn of content.functions) expect(html).toContain(`name="fn-${fn.id}"`)
    expect(html.match(/<span>Coming<\/span>/g) ?? []).toHaveLength(content.functions.length)
    expect(html.match(/<span>Can’t come<\/span>/g) ?? []).toHaveLength(content.functions.length)
    expect(html).toContain('How many people, with you')
    expect(html).toContain('<input type="radio" name="food" value="Jain"><span>Jain</span>')
    expect(html).toContain('A note for us')
    expect(html).toContain('href="https://linksmyevent.com/privacy"')
    expect(html).toContain('type="submit">Send reply</button>')
    expect(html).toContain('<div class="kn-sent" hidden>')
  })

  it('counts the days on four painted tiles, and stops after the day', () => {
    const before = draw(content, new Date('2027-02-01T06:00:00Z'))
    expect(before).toContain('<h2 class="kn-write">Days to go</h2>')
    expect(before).toContain('data-kn-clock="2027-02-14T05:00:00.000Z"')
    expect(before).toContain('<b data-k="days">13</b><span>days</span>')
    expect(draw(content, new Date('2027-02-20T06:00:00Z'))).not.toContain('id="countdown"')
  })

  it('draws Watch live, the links, Good to know, and the strip at the very bottom', () => {
    expect(html).toContain('<p class="kn-w">Watch the wedding live</p>')
    expect(html).toMatch(
      /<a class="kn-btn kn-w" href="[^"]+" target="_blank" rel="noopener">Open the stream<\/a>/,
    )
    expect(html).toContain('<h2 class="kn-write">Links</h2>')
    expect(html).toContain('<details><summary>Is there parking?</summary>')
    expect(html).toContain(
      '<span class="kn-name">Priya</span> <i>&amp;</i> <span class="kn-name">Rahul</span></p>',
    )
    const made = html.slice(html.indexOf('class="kn-made"'))
    expect(made).toContain('Made with Linksmyevent')
    expect(made).toContain('Report this page')
  })

  it('offers the couple the live map switch only: the kit has no dress colour dots', () => {
    expect(bundle.manifest.options).toEqual(['liveMap'])
  })

  it('live map off or missing: no map, only Directions, as the kit has it', () => {
    expect(withMapsKey(content)).not.toContain('<iframe')
    expect(withMapsKey(switched(content, { liveMap: false }))).toBe(withMapsKey(content))
  })

  it('live map on: a Google map in each world, and Directions stays', () => {
    const on = withMapsKey(switched(content, { liveMap: true }))
    const maps = on.match(/<iframe[^>]*>/g) ?? []
    expect(maps).toHaveLength(content.functions.length)
    for (const map of maps) {
      expect(map).toContain('src="https://www.google.com/maps/embed/v1/place?key=test-key&amp;q=')
      expect(map).toContain('loading="lazy"')
      expect(map).toMatch(/title="Map: [^"]+"/)
    }
    expect(on.match(/>Directions<\/a>/g) ?? []).toHaveLength(content.functions.length)
  })

  it('offers the kit’s own letters for the two font choices', () => {
    const [easy, modern] = bundle.manifest.fontChoices
    expect(easy!.vars['--font-display']).toMatch(/^'Mukta', 'Noto Serif Malayalam'/)
    expect(modern!.vars['--font-body']).toMatch(/^'Jost', 'Mukta', 'Noto Serif Malayalam'/)
    for (const face of ['Yatra+One', 'Laila', 'Tiro+Devanagari+Hindi', 'Noto+Serif+Malayalam'])
      expect(bundle.manifest.fontQuery).toContain(face)
  })

  it('ships none of the kit’s sample photos', () => {
    expect(Object.keys(bundle.assets).filter((a) => /photo/.test(a))).toEqual([])
  })
})

// ---- in a real browser (skipped when no Chromium is installed) ----

let browser: Browser | null = null
let server: Server | undefined
let base = ''

beforeAll(async () => {
  browser = await launchBrowser()
  if (!browser) return
  const preview = await startPreview(dir, 0, { quiet: true })
  server = preview.server
  base = `http://localhost:${preview.port}/render?sample=${SAMPLE}`
}, 60_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
})

/** A guest's phone. `html`: a page drawn here, served in place of the preview's own (its files still come from it). */
async function phone(
  options: BrowserContextOptions = {},
  { hash = '', sample = SAMPLE, html = '' } = {},
): Promise<Page> {
  const context = await browser!.newContext({ viewport: { width: 390, height: 844 }, ...options })
  const page = await context.newPage()
  if (html) {
    await page.route('**/render?**', (route) => route.fulfill({ contentType: 'text/html', body: html }))
    await page.route('https://www.google.com/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '' }),
    )
  }
  await page.goto(base.replace(SAMPLE, sample) + hash, { waitUntil: 'load' })
  return page
}

const css = (page: Page, selector: string, name: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el, n) => getComputedStyle(el).getPropertyValue(n), name)
const locked = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('kn-locked'))
const opacity = async (page: Page, selector: string) => Number(await css(page, selector, 'opacity'))

/** Tap the doors and wait for the opening film to finish (7.6 seconds, as in the owner's kit). */
async function openInvitation(page: Page) {
  await page.getByRole('button', { name: 'Open the invitation' }).click()
  await page.waitForSelector('#kn-opening.is-gone', { state: 'attached', timeout: 40_000 })
}

/** Bring a part of the page onto the screen, the way a guest scrolls to it. */
async function scrollTo(page: Page, selector: string, offset = 0) {
  await page.evaluate(
    ([s, o]) => {
      const el = document.querySelector(s as string)!
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + (o as number) })
    },
    [selector, offset] as const,
  )
}

/** How the endless movements inside an element stand: "running", "paused", or none yet. */
const endless = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => [
      ...new Set(
        el
          .getAnimations({ subtree: true })
          .filter((a) => a.effect?.getTiming().iterations === Infinity)
          .map((a) => a.playState as string),
      ),
    ])

/** Words that stick out of the page sideways, or out of a box that would cut them. */
const sticksOut = (page: Page, word: string) =>
  page.evaluate((w) => {
    const main = document.querySelector('main.page')!.getBoundingClientRect()
    const texts = document.createTreeWalker(document.querySelector('main.page')!, NodeFilter.SHOW_TEXT)
    const out: string[] = []
    while (texts.nextNode()) {
      const node = texts.currentNode
      if (!node.textContent!.includes(w)) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const r of range.getClientRects())
        if (r.left < main.left - 1 || r.right > main.right + 1) out.push(node.parentElement!.outerHTML)
    }
    return out
  }, word)

describe('Kavad Nights in a browser', () => {
  it('hides the page behind the doors until the tap, then plays the film and writes the names', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    expect(await css(page, 'main.page', 'visibility')).toBe('hidden')
    expect(await locked(page)).toBe(true)
    const started = Date.now()
    await page.getByRole('button', { name: 'Open the invitation' }).click()
    // The page is painted under the film from the tap on, so the fade never stutters; nobody can tab into it yet.
    expect(await css(page, 'main.page', 'visibility')).toBe('visible')
    expect(await page.evaluate(() => document.querySelector<HTMLElement>('main.page')!.inert)).toBe(true)
    await page.waitForSelector('#kn-opening.is-gone', { state: 'attached', timeout: 40_000 })
    // The kit plays 0.8 s to 8.4 s, then fades over 0.9 s.
    expect(Date.now() - started).toBeGreaterThan(7_600)
    expect(await locked(page)).toBe(false)
    expect(await page.evaluate(() => document.querySelector<HTMLElement>('main.page')!.inert)).toBe(false)
    for (const name of ['.kn-hosts', '.kn-n', '.kn-amp', '.kn-when'])
      await expect.poll(() => opacity(page, name), { timeout: 20_000 }).toBe(1)
    // The procession steps and bobs at the foot of the box, and rests when the guest scrolls away.
    await expect.poll(() => endless(page, '.kn-cover'), { timeout: 20_000 }).toEqual(['running'])
    await scrollTo(page, '#functions')
    await expect.poll(() => endless(page, '.kn-cover'), { timeout: 20_000 }).toEqual(['paused'])
    await page.context().close()
  }, 120_000)

  it('unfolds each world once, wakes its people, and lets them rest off the screen', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    const haldi = '.kn-world[data-n="yellow"]'
    // Its pictures wait until the guest gets near.
    expect(await css(page, '.kn-closing .kn-world', 'background-image')).toBe('none')
    expect(await endless(page, haldi)).toEqual([])
    await scrollTo(page, haldi, -300)
    await expect.poll(() => endless(page, haldi), { timeout: 20_000 }).toEqual(['running'])
    expect((await css(page, haldi, 'background-image')).match(/yellow-(top|bot|mid)\.webp/g)).toEqual([
      'yellow-top.webp',
      'yellow-bot.webp',
      'yellow-mid.webp',
    ])
    expect(await page.locator(`${haldi} .kn-petal`).count()).toBe(12)
    await expect.poll(() => css(page, haldi, 'transform'), { timeout: 20_000 }).toBe('none')
    await scrollTo(page, '#rsvp')
    await expect.poll(() => endless(page, haldi), { timeout: 20_000 }).toEqual(['paused'])
    // Coming back: the people go on; the world does not unfold again and gets no second handful of petals.
    await scrollTo(page, haldi, -200)
    await expect.poll(() => endless(page, haldi), { timeout: 20_000 }).toEqual(['running'])
    expect(await page.locator(`${haldi} .kn-petal`).count()).toBe(12)
    expect(await css(page, haldi, 'transform')).toBe('none')
    await page.context().close()
  }, 120_000)

  it('makes a puppet dance on a tap, and from the keyboard', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    await scrollTo(page, '.kn-stage', -100)
    await expect.poll(() => endless(page, '.kn-puppet.kn-b'), { timeout: 20_000 }).toEqual(['running'])
    const dances = (which: string) =>
      page.locator(`.kn-puppet.${which} img`).evaluate((el) => el.getAnimations().length)
    // The puppets never hold still, so the tap is sent to where one is.
    const box = (await page.locator('.kn-puppet.kn-b').boundingBox())!
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.6)
    expect(await dances('kn-b')).toBe(1)
    await expect.poll(() => dances('kn-b'), { timeout: 20_000 }).toBe(0)
    await page.locator('.kn-puppet.kn-g').evaluate((el) => (el as HTMLElement).focus())
    await page.keyboard.press('Enter')
    expect(await dances('kn-g')).toBe(1)
    await page.context().close()
  }, 120_000)

  it('grows a world by whole repeats, so the border never breaks, at every phone width', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' }, { sample: 'long-names.json' })
    // prettier-ignore
    const STEP: Record<string, number> = { green: 548, yellow: 192, indigo: 472, rose: 448, plum: 580, blue: 704 }
    let grown = 0
    for (const width of [340, 353, 360, 375, 390, 393, 412, 430, 460]) {
      await page.setViewportSize({ width, height: 800 })
      const read = () =>
        page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>('.kn-world')].map((w) => {
            const words = w.querySelector<HTMLElement>('.kn-in')!
            const room = parseFloat(getComputedStyle(w).paddingBottom)
            return {
              n: w.dataset.n!,
              w: w.getBoundingClientRect().width,
              h: w.getBoundingClientRect().height,
              free: w.clientHeight - words.offsetTop - words.offsetHeight - room,
            }
          }),
        )
      const off = (r: Awaited<ReturnType<typeof read>>[number]) => {
        const u = r.w / 1536
        const n = (r.h - 2736 * u) / (STEP[r.n]! * u)
        if (Math.round(n) > 0) grown++
        return Math.round(n) < 0 || Math.abs(n - Math.round(n)) * STEP[r.n]! * u > 0.1 || r.free < -1.5
      }
      await expect.poll(async () => (await read()).filter(off), { timeout: 20_000 }).toEqual([])
    }
    // The long names do need more than one screen of paint.
    expect(grown).toBeGreaterThan(0)
    await page.context().close()
  }, 120_000)

  it('counts down every second, without leading zeros, as the kit does', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    const sec = page.locator('.kn-count b[data-k="sec"]')
    if ((await sec.count()) === 0) return ctx.skip()
    const before = await sec.textContent()
    await expect.poll(() => sec.textContent(), { timeout: 20_000 }).not.toBe(before)
    expect(await page.locator('.kn-count b[data-k="hours"]').textContent()).toMatch(/^(0|[1-9]\d?)$/)
    await page.context().close()
  }, 40_000)

  /** Answer everything, as a guest does. */
  async function answer(page: Page) {
    await scrollTo(page, '.kn-form')
    await page.locator('#kn-name').fill('Asha <b>Rao</b>')
    const coming = page.locator('.kn-pick input[value="coming"]')
    const count = await coming.count()
    for (let i = 0; i < count; i++) await coming.nth(i).check()
    await page.getByRole('button', { name: 'One more' }).click()
    expect(await page.locator('input[name="guestCount"]').inputValue()).toBe('2')
  }

  it('drops the letter through the painted box when the reply is saved, then says thank you', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    await answer(page)
    await page.getByRole('button', { name: 'Send reply' }).click()
    // The letter folds small on its way to the slot.
    await expect
      .poll(
        () => page.locator('.kn-letter').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a),
        { timeout: 10_000, interval: 30 },
      )
      .toBeLessThan(0.7)
    await page.waitForSelector('.kn-sent:not([hidden])', { timeout: 20_000 })
    expect(await page.locator('.kn-done').innerText()).toMatch(
      /^Thank you\s+Asha <b>Rao<\/b>, we have your reply\.$/,
    )
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    await expect.poll(() => css(page, '.kn-letter', 'transform'), { timeout: 20_000 }).toBe('none')
    expect(await page.evaluate(() => document.activeElement?.className)).toBe('kn-done')
    // The box is still on the screen, over the answer.
    const top = await page.locator('.kn-letterbox').evaluate((el) => el.getBoundingClientRect().top)
    expect(top).toBeGreaterThan(0)
    expect(top).toBeLessThan(300)
    await page.context().close()
  }, 120_000)

  it('keeps the letter where it is when the reply could not be saved', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    await page.route('**/_rsvp', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: '{"error":{"message":"Please try again."}}',
      }),
    )
    await answer(page)
    await page.getByRole('button', { name: 'Send reply' }).click()
    await expect
      .poll(() => page.locator('.kn-bad').textContent(), { timeout: 20_000 })
      .toBe('Please try again.')
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(true)
    expect(await page.locator('.kn-sent').isVisible()).toBe(false)
    await page.context().close()
  }, 40_000)

  it('starts at the top again after a reload, so the film always ends on the cover', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    await scrollTo(page, '#rsvp')
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(1_000)
    await page.reload({ waitUntil: 'load' })
    expect(await locked(page)).toBe(true)
    await openInvitation(page)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    await page.context().close()
  }, 80_000)

  it('starts the couple’s song on the tap, and keeps the floating buttons away until then', async (ctx) => {
    if (!browser) return ctx.skip()
    const sample = loadSample(SAMPLE)
    const song: EventContent = {
      ...sample,
      music: { on: true, song: { kind: 'own', id: 'sng_kavadsong1', title: 'Kesariya' } },
    }
    const html = withMapsKey(switched(song, { easyMode: true }), '/_a/song.mp3')
    const page = await phone({}, { html })
    await page.evaluate(() => {
      const audio = document.querySelector('audio')!
      audio.play = () => {
        ;(window as unknown as { played: number }).played = 1
        return Promise.resolve()
      }
    })
    await page.waitForSelector('.lme-easy', { state: 'attached', timeout: 10_000 })
    for (const b of ['.lme-easy', '.lme-song']) expect(await css(page, b, 'visibility')).toBe('hidden')
    // The song's button floats over the screen, not inside the column (a size container).
    expect(await page.locator('main .lme-song').count()).toBe(0)
    await openInvitation(page)
    expect(await page.evaluate(() => (window as unknown as { played?: number }).played)).toBe(1)
    for (const b of ['.lme-easy', '.lme-song']) expect(await css(page, b, 'visibility')).toBe('visible')
    await page.context().close()
  }, 120_000)

  it('breaks a word that is wider than the page, also in the reply and with bigger text', async (ctx) => {
    if (!browser) return ctx.skip()
    const sample = loadSample(SAMPLE)
    const long = 'Sreepadmanabhaswamikshetramkalyanamandapam'
    const html = withMapsKey(
      switched(
        {
          ...sample,
          cover: { ...sample.cover, tagline: `${long} ${long} ${long}` },
          functions: [
            {
              ...sample.functions[0]!,
              name: long,
              venueName: long,
              address: long,
              notes: long,
              dressCode: long,
            },
            ...sample.functions.slice(1),
          ],
          rsvp: { ...sample.rsvp, foodOptions: [long.slice(0, 40), 'Jain'] },
          links: [{ ...sample.links[0]!, label: long.slice(0, 40) }],
          faq: [{ q: long, a: long }],
        },
        { easyMode: true },
      ),
    )
    const page = await phone({ viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' }, { html })
    expect(await sticksOut(page, long.slice(0, 40))).toEqual([])
    await page.locator('.lme-easy').click()
    await expect.poll(() => sticksOut(page, long.slice(0, 40)), { timeout: 8_000 }).toEqual([])
    // The kit's own bigger letters, not a zoomed page; a broken heading is still easy to read.
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('20px')
    expect(parseFloat(await css(page, '.kn-fn h3', 'font-size'))).toBeGreaterThanOrEqual(22)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
    await page.context().close()
  }, 40_000)

  it('keeps every ordinary word of a heading whole', async (ctx) => {
    if (!browser) return ctx.skip()
    const html = withMapsKey(
      named(loadSample(SAMPLE), ['Grihapravesham', 'Extravaganza Night', 'Nischayathartham', 'Sangeet']),
    )
    const page = await phone({ viewport: { width: 340, height: 740 }, reducedMotion: 'reduce' }, { html })
    const cut = () =>
      page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.kn-page h2, .kn-page h3, .kn-names')]
          .filter((e) => {
            e.style.overflowWrap = 'normal'
            const over = e.scrollWidth > e.clientWidth + 1
            e.style.overflowWrap = ''
            return over
          })
          .map((e) => e.textContent),
      )
    await expect.poll(cut, { timeout: 20_000 }).toEqual([])
    await page.context().close()
  }, 40_000)

  it('shrinks very long names until the arch holds them', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' }, { sample: 'long-names.json' })
    const fits = () =>
      page.evaluate(() => {
        const words = document.querySelector('.kn-words')!.getBoundingClientRect()
        const feet = document.querySelector('.kn-cover .kn-pup')!.getBoundingClientRect()
        return words.bottom <= feet.top && words.left >= 0 && words.right <= window.innerWidth
      })
    await expect.poll(fits, { timeout: 8_000 }).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.context().close()
  }, 40_000)

  it('keeps the longest names readable and off the procession, also with bigger text for elders', async (ctx) => {
    if (!browser) return ctx.skip()
    const sample = loadSample(SAMPLE)
    const html = withMapsKey({
      ...sample,
      look: { ...sample.look, fonts: 'easy' },
      settings: { ...sample.settings, easyMode: true },
      people: {
        primary: 'Venkatanarasimharajuvaripeta Subrahmanyeswari Annapurneswari Chandrasekharan',
        secondary: 'Thiruvananthapurathukaran Padmanabhan Krishnamoorthy Ramachandran Nambiar Jr',
        hosts:
          'With the blessings of Smt. Kamalakshi Amma and Shri Raghavan Nair, grandparents Late Shri Govindan Kutty Menon & Smt. Parukutty Amma, and the whole Ambalathumkara family of Thiruvananthapuram and Koch',
      },
      city: 'Thiruvananthapuram and Sreepadmanabhapuram, Kerala',
    })
    const page = await phone({ viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' }, { html })
    const cover = () =>
      page.evaluate(() => {
        const size = (s: string) => parseFloat(getComputedStyle(document.querySelector(s)!).fontSize)
        const words = document.querySelector('.kn-words')!.getBoundingClientRect()
        const feet = document.querySelector('.kn-cover .kn-pup')!.getBoundingClientRect()
        return {
          clear: words.bottom <= feet.top,
          readable: Math.min(size('.kn-n'), size('.kn-hosts'), size('.kn-when')) >= 12,
        }
      })
    await expect.poll(cover, { timeout: 8_000 }).toEqual({ clear: true, readable: true })
    await page.locator('.lme-easy').click()
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).fontSize), {
        timeout: 5_000,
      })
      .toBe('22px')
    await expect.poll(cover, { timeout: 8_000 }).toEqual({ clear: true, readable: true })
    await page.context().close()
  }, 40_000)

  it('shows a tapped photo whole on the screen, in its own shape', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    await scrollTo(page, '#album')
    await page.locator('#album img').first().click()
    const shape = () =>
      page.evaluate(() => {
        const img = document.querySelector<HTMLImageElement>('.lme-viewer figure img')
        if (!img?.complete || !img.naturalWidth) return 'waiting'
        const r = img.getBoundingClientRect()
        const own = Number(img.getAttribute('width')) / Number(img.getAttribute('height'))
        return r.top >= 0 && r.bottom <= innerHeight && Math.abs(r.width / r.height - own) < 0.05
      })
    await expect.poll(shape, { timeout: 20_000 }).toBe(true)
    await page.context().close()
  }, 40_000)

  it('leaves no hole and no missing gap when parts are switched off', async (ctx) => {
    if (!browser) return ctx.skip()
    const all = ['countdown', 'story', 'album', 'rsvp', 'livestream', 'links', 'faq']
    const cases = [[], ...all.map((t) => [t]), ['countdown', 'story'], all.slice(0, 3), all]
    for (const off of cases)
      for (const wishes of off.length % 2 ? [false] : [false, true]) {
        const html = withMapsKey(switched(without(loadSample(SAMPLE), ...off), { wishes }))
        const page = await phone({ viewport: { width: 400, height: 860 }, reducedMotion: 'reduce' }, { html })
        const gaps = await page.evaluate(() => {
          const out: number[] = []
          for (const wall of document.querySelectorAll('.kn-wall')) {
            const box = (e: Element) => e.getBoundingClientRect()
            const parts = [...wall.children]
            parts.slice(1).forEach((p, i) => out.push(Math.round(box(p).top - box(parts[i]!).bottom)))
            out.push(Math.round(box(wall).bottom - box(parts.at(-1)!).bottom))
          }
          const blocks = [...document.querySelector('main')!.children].map((e) => e.getBoundingClientRect())
          blocks.slice(1).forEach((b, i) => out.push(Math.round(b.top - blocks[i]!.bottom)))
          return [...new Set(out)].sort((a, b) => a - b)
        })
        // 22 and 20 hundredths of a 400 px column between and under the parts of a wall; no space anywhere else.
        expect([0, 80, 88], `without ${off.join(', ')}`).toEqual(expect.arrayContaining(gaps))
        await page.context().close()
      }
  }, 240_000)

  it('goes to the reply after the opening when the link ends in #rsvp', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({}, { hash: '#rsvp' })
    await openInvitation(page)
    await expect
      .poll(() => page.locator('#rsvp').evaluate((el) => Math.abs(el.getBoundingClientRect().top)), {
        timeout: 5_000,
      })
      .toBeLessThan(4)
    await page.context().close()
  }, 120_000)

  it('fades straight to the page when the film cannot play', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await context.newPage()
    await page.route('**/opening.mp4', (route) => route.abort())
    await page.goto(base, { waitUntil: 'load' })
    expect(await css(page, 'main.page', 'visibility')).toBe('hidden')
    await page.getByRole('button', { name: 'Open the invitation' }).click()
    await page.waitForSelector('#kn-opening.is-gone', { state: 'attached', timeout: 15_000 })
    expect(await css(page, 'main.page', 'visibility')).toBe('visible')
    await expect.poll(() => opacity(page, '.kn-n'), { timeout: 20_000 }).toBe(1)
    await context.close()
  }, 40_000)

  it('works boxed in, as the website’s “Try it live” shows it', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({ viewport: { width: 900, height: 900 } })
    const page = await context.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route('**/shell', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: `<iframe sandbox="allow-scripts allow-forms" style="width:390px;height:800px;border:0" src="${base}"></iframe>`,
      }),
    )
    // A boxed-in page is a stranger to its own address: its scripts are asked for across origins.
    await page.route('**/*.js', async (route) => {
      const res = await route.fetch({ maxRetries: 3 })
      await route.fulfill({
        response: res,
        headers: { ...res.headers(), 'access-control-allow-origin': '*' },
      })
    })
    await page.route('**/render?**', (route) =>
      route.fulfill({ contentType: 'text/html', body: withMapsKey(loadSample(SAMPLE)) }),
    )
    await page.goto(new URL('/shell', base).href, { waitUntil: 'load' })
    const frame = page.frameLocator('iframe')
    await frame.getByRole('button', { name: 'Open the invitation' }).click()
    await frame.locator('#kn-opening.is-gone').waitFor({ state: 'attached', timeout: 40_000 })
    const inside = page.frames()[1]!
    await inside.evaluate(() => {
      const el = document.querySelector('#functions')!
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 200)
    })
    // The next world's pictures come before it is on the screen, also in a box.
    await expect
      .poll(
        () =>
          inside.evaluate(() =>
            [...document.querySelectorAll('.kn-world')]
              .slice(0, 2)
              .map((w) => getComputedStyle(w).backgroundImage !== 'none'),
          ),
        { timeout: 8_000 },
      )
      .toEqual([true, true])
    expect(errors).toEqual([])
    await context.close()
  }, 120_000)

  it('skips the opening with reduced motion: nothing moves and nothing waits unseen', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('#kn-opening').isVisible()).toBe(false)
    expect(await css(page, 'main.page', 'visibility')).toBe('visible')
    await scrollTo(page, '#functions')
    await expect
      .poll(() => css(page, '.kn-world', 'background-image'), { timeout: 20_000 })
      .toContain('yellow-top.webp')
    const state = await page.evaluate(() => ({
      unseen: [...document.querySelectorAll('.kn-w, .kn-write, .kn-w0')].filter(
        (el) => getComputedStyle(el).opacity !== '1',
      ).length,
      petals: document.querySelectorAll('.kn-petal').length,
      moving: document.getAnimations().length,
    }))
    expect(state).toEqual({ unseen: 0, petals: 0, moving: 0 })
    await page.locator('.kn-puppet').first().click()
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.context().close()
  }, 40_000)

  it('live map on: the map stands inside the world, which grows to hold it', async (ctx) => {
    if (!browser) return ctx.skip()
    const html = withMapsKey(switched(loadSample(SAMPLE), { liveMap: true }))
    const page = await phone({ viewport: { width: 393, height: 852 }, reducedMotion: 'reduce' }, { html })
    const inside = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('.kn-fn')].every((w) => {
          const map = w.querySelector('iframe')!.getBoundingClientRect()
          const world = w.getBoundingClientRect()
          const room = parseFloat(getComputedStyle(w).paddingBottom)
          return (
            Math.round(map.height) === 220 &&
            map.left > world.left + 40 &&
            map.right < world.right - 40 &&
            map.bottom <= world.bottom - room + 1.5
          )
        }),
      )
    await expect.poll(inside, { timeout: 20_000 }).toBe(true)
    await page.context().close()
  }, 40_000)

  it('writes Hindi and Malayalam names in the kit’s size for them, and larger letters for elders', async (ctx) => {
    if (!browser) return ctx.skip()
    const sample = loadSample('malayalam.json')
    const plain = await phone({ reducedMotion: 'reduce' }, { html: withMapsKey(sample) })
    const ratio = await plain.evaluate(() => {
      const n = document.querySelector('.kn-n .kn-name')!
      return (
        parseFloat(getComputedStyle(n).fontSize) / parseFloat(getComputedStyle(n.parentElement!).fontSize)
      )
    })
    expect(ratio).toBeCloseTo(0.72, 2)
    await plain.context().close()
    const easy = await phone(
      { reducedMotion: 'reduce' },
      { html: withMapsKey({ ...sample, look: { ...sample.look, fonts: 'easy' } }) },
    )
    expect(await easy.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('18px')
    expect(await css(easy, '.kn-fn h3', 'font-family')).toMatch(/^"?Mukta/)
    await easy.context().close()
  }, 40_000)

  it('ends with the strip, and keeps “Report this page” clear of the floating buttons', async (ctx) => {
    if (!browser) return ctx.skip()
    const html = withMapsKey(switched(loadSample(SAMPLE), { easyMode: true }))
    const page = await phone({ reducedMotion: 'reduce' }, { html })
    await page.locator('.lme-easy').click()
    const gap = () =>
      page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight)
        const box = (s: string) => document.querySelector(s)!.getBoundingClientRect()
        return {
          clear: box('.lme-easy').top - box('.kn-made p').bottom,
          strip: document.documentElement.scrollHeight - window.scrollY - box('main.page').bottom,
        }
      })
    await expect.poll(async () => (await gap()).clear, { timeout: 20_000 }).toBeGreaterThanOrEqual(0)
    expect(Math.abs((await gap()).strip)).toBeLessThanOrEqual(1)
    await page.context().close()
  }, 40_000)

  it('shows the names, the painted worlds and the reply form without JavaScript', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ javaScriptEnabled: false })
    expect(await page.locator('#kn-opening').isVisible()).toBe(false)
    expect(await css(page, 'main.page', 'visibility')).toBe('visible')
    expect(await page.locator('.kn-n').first().isVisible()).toBe(true)
    expect(await css(page, '.kn-world', 'background-image')).toContain('yellow-top.webp')
    const name = page.locator('#kn-name')
    await name.scrollIntoViewIfNeeded()
    expect(await name.isVisible()).toBe(true)
    await page.context().close()
  }, 40_000)
})
