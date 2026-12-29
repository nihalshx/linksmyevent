import { join } from 'node:path'
import type { Server } from 'node:http'
import type { Browser, BrowserContextOptions, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { EventContent } from '@linksmyevent/content'
import { buildBundle } from '../src/bundle'
import { launchBrowser } from '../src/check/browser'
import { renderLocal } from '../src/local-render'
import { startPreview } from '../src/preview'
import { loadSample } from '../src/samples'

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'sakura-drive')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/sakura-drive@1.0.0/assets'

/** The same page with only these sections, in this order. */
const ordered = (content: EventContent, types: string[]): EventContent => ({
  ...content,
  sections: types.map((type) => ({ type, enabled: true })) as EventContent['sections'],
})
/** The big pieces of the page, from top to bottom. */
const pieces = (html: string) =>
  [
    ...html.matchAll(
      /<(?:section|div|footer) class="sd-(cover|road|garden|reply|fount|live|links|know|closing|made)"/g,
    ),
  ].map((m) => m[1])
/** The stops along the road: the side each stands on, and what it is. */
const stops = (html: string) =>
  [...html.matchAll(/<section class="sd-stop sd-([rl])"([^>]*)>/g)].map(
    (m) => m[1] + ':' + (m[2]!.match(/data-part="([^"]+)"/)?.[1] ?? 'function'),
  )
/** The place painted beside each function, in order. */
const places = (html: string) => [...html.matchAll(/class="sd-prop sd-scene sd-s-(\w+)"/g)].map((m) => m[1])

/** The kit's own way of giving each celebration a place, word for word, to hold the Liquid against. */
const KIND: [RegExp, string][] = [
  [/danc|music|sang[ei]+t|party|garba|dj|संगीत|സംഗീത|சங்கீத/i, 'bandstand'],
  [
    /ceremony|wedding|marriage|vow|church|nikk?ah|engag|ring|phera|vivah|kalyan|muhu?rt|विवाह|शादी|सगाई|വിവാഹ|കല്യാണ|നിശ്ചയ|திருமண|நிச்சய/i,
    'pergola',
  ],
  [/recept|dinner|supper|lunch|feast|anniv|sadhya|रिसेप्शन|भोज|റിസപ്ഷൻ|സദ്യ|வரவேற்பு/i, 'table'],
  [/haldi|me+he?n?di|henna|puja|pooja|bless|brunch|हल्दी|मेह|ഹൽദി|മെഹ|மெஹ|மஞ்சள்/i, 'courtyard'],
  [/welcome|drinks|cocktail|breakfast|coffee|tea|toast|aperi|स्वागत|സ്വാഗത/i, 'cafe'],
]
const ALL = ['cafe', 'courtyard', 'table', 'pergola', 'bandstand']
function kitPlaces(names: string[]): string[] {
  const hit = names.map((name) => (KIND.find(([r]) => r.test(name)) || [])[1])
  const free = ALL.filter((a) => !hit.includes(a))
  let n = 0
  return hit.map((h) => h || free[n++] || ALL[n++ % ALL.length]!)
}

describe('Sakura Drive (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, now?: Date) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...(now ? { now } : {}) })
  const html = draw(content)
  const named = (names: string[]) =>
    draw({
      ...content,
      functions: names.map((name, i) => ({ ...content.functions[0]!, id: `fn_test${i}`, name })),
    })

  it('opens under blossoms on the windscreen: the glass, two wipers, the dashboard, the key and one button', () => {
    const opening = html.match(/<div class="sd-opening" data-part="envelope">.*?<\/button>/s)?.[0] ?? ''
    expect(opening).toContain('<div class="sd-glass"><canvas aria-hidden="true"></canvas>')
    expect(opening.match(new RegExp(`src="${ASSETS}/wiper.webp"`, 'g'))).toHaveLength(2)
    expect(opening).toContain(`<img class="sd-dash" src="${ASSETS}/dash.webp"`)
    expect(opening).toContain(`<div class="sd-key"><img src="${ASSETS}/key.webp"`)
    expect(opening).toContain('<button type="button" aria-label="Open the invitation"></button>')
    // The opening is drawn in the page: this kit has no film.
    expect(html).not.toContain('<video')
    expect(Object.keys(bundle.assets).some((f) => f.endsWith('.mp4'))).toBe(false)
  })

  it('leaves the opening out of the couple’s preview', () => {
    const preview = renderLocal(bundle, content, { origin: 'http://localhost', preview: 'page' })
    expect(preview).not.toContain('class="sd-opening"')
    expect(preview).toContain('class="sd-cover"')
  })

  it('writes the hosts, the names, the date and the city on the cover, in the sky above the street', () => {
    expect(html).toContain(`<div class="sd-card"><img src="${ASSETS}/hero.webp"`)
    expect(html).toContain(
      '<p class="sd-hosts" data-part="above-names">With the blessings of the Menon and Nair families</p>',
    )
    expect(html).toContain(
      '<h1 data-part="names"><span class="sd-n sd-big" data-sd-s>Priya</span><span class="sd-amp">and</span><span class="sd-n sd-big" data-sd-s>Rahul</span></h1>',
    )
    expect(html).toContain('<p class="sd-when" data-part="date">14 February 2027<br>Kochi</p>')
    const one = draw({ ...content, city: undefined, people: { primary: 'Anjali' } })
    expect(one).toContain('<h1 data-part="names"><span class="sd-n sd-big" data-sd-s>Anjali</span></h1>')
    expect(one).toContain('<p class="sd-when" data-part="date">14 February 2027</p>')
    expect(one).not.toContain('class="sd-hosts')
  })

  it('lays one road past every part, the stops on alternate sides, the first on the right', () => {
    expect(stops(html)).toEqual([
      'r:welcome',
      'l:countdown',
      'r:celebrations',
      'l:function',
      'r:function',
      'l:function',
      'r:function',
      'l:what-to-wear',
      'r:story',
      'l:photos',
    ])
    // The road itself is drawn by the script; its parts wait in the page.
    for (const part of ['sd-low', 'sd-kerb', 'sd-top', 'sd-gap', 'sd-in1'])
      expect(html).toContain(`<path class="${part}"`)
    expect(html).toContain('<div class="sd-stones" aria-hidden="true"></div>')
    expect(html).toContain('<g class="sd-fallen"></g>')
    expect(html).toContain(`<div class="sd-wall" data-part="gate"><img src="${ASSETS}/gate.webp"`)
  })

  it('a missing part closes up, and the sides still alternate', () => {
    const bare = draw({
      ...ordered(content, ['cover', 'functions', 'rsvp', 'footer']),
      cover: {},
      functions: content.functions.slice(0, 2).map((f) => ({ ...f, dressCode: undefined })),
    })
    expect(stops(bare)).toEqual(['r:celebrations', 'l:function'])
    const none = draw({ ...ordered(content, ['cover', 'footer']), cover: {} })
    expect(stops(none)).toEqual([])
    // The road still runs from the street to the gate.
    expect(pieces(none)).toEqual(['cover', 'road', 'garden', 'fount', 'closing', 'made'])
    expect(none).not.toContain('class="sd-prop sd-dec')
  })

  it('more functions make the road longer: a stop for each, and three trees and three small things for every stop', () => {
    const count = (h: string, cls: string) =>
      h.match(new RegExp(`class="sd-prop sd-dec ${cls}"`, 'g'))?.length
    expect(count(html, 'sd-big')).toBe(30)
    expect(count(html, 'sd-sml')).toBe(30)
    const eight = draw(loadSample('long-names.json'))
    expect(stops(eight)).toHaveLength(13)
    expect(count(eight, 'sd-big')).toBe(39)
    // Trees take turns, and so do the bougainvillea, the pots and the lamp.
    const decs = [...html.matchAll(/class="sd-prop sd-dec sd-\w+" data-w="(\d+)"/g)].map((m) => m[1])
    expect(decs.slice(0, 6)).toEqual(['58', '22', '50', '24', '58', '9'])
  })

  it('puts the cover photo in its frame at the first stop, with the tagline under it', () => {
    const first = html.match(/<section class="sd-stop sd-r" data-part="welcome">.*?<\/section>/s)?.[0] ?? ''
    expect(first).toMatch(/<div class="sd-frame sd-w"><img src="[^"]+" srcset="[^"]+"/)
    expect(first).toContain('alt="Priya and Rahul in a garden"')
    expect(first).toContain('<p class="sd-tagline sd-write" data-sd-s>Two families, one celebration</p>')
    const words = draw({ ...content, cover: { tagline: 'Hello' } })
    expect(words).toContain('data-part="welcome"')
    expect(words).not.toContain('class="sd-frame sd-w"><img src="/_p')
    expect(words).toContain('>Hello</p>')
    expect(draw({ ...content, cover: {} })).not.toContain('data-part="welcome"')
  })

  it('gives each celebration the place that suits its name, as the kit does', () => {
    expect(places(html)).toEqual(['courtyard', 'courtyard', 'bandstand', 'pergola', 'table'])
    expect(places(html)).toEqual(kitPlaces(content.functions.map((f) => f.name)))
    for (const sample of ['long-names.json', 'malayalam.json', 'engagement.json', 'anniversary.json']) {
      const c = loadSample(sample)
      expect(places(draw(c)), sample).toEqual(kitPlaces(c.functions.map((f) => f.name)))
    }
    // Names the kit does not know take the next free place; past the fifth the places come round again.
    for (const names of [
      ['Welcome drinks', 'The ceremony', 'Dinner', 'Dancing'],
      ['Day one', 'Day two', 'Day three', 'Day four', 'Day five', 'Day six', 'Day seven', 'Day eight'],
      ['Nikah', 'Walima', 'Mehndi night', 'Baraat', 'Sangit', 'Pooja', 'Cocktail hour', 'After hours'],
      ['संगीत', 'हल्दी', 'शादी', 'रिसेप्शन', 'स्वागत', 'विदाई'],
    ])
      expect(places(named(names)), names.join(', ')).toEqual(kitPlaces(names))
  })

  it('writes every function at its own stop, and the dress codes together at "What to wear"', () => {
    expect(html).toContain(
      '<h3 class="sd-write" data-sd-s>Haldi</h3><div class="sd-w"><p class="sd-day">Friday, 12 February</p><p>9:00 am to 12:00 pm</p><address><b>Menon House</b>',
    )
    expect(html).toContain('href="/_ics/evt_preview/fn_haldi0001.ics" download')
    expect(html).toContain('aria-label="Directions to Haldi">Directions</a>')
    // A function with no end time runs "onwards", as in the kit.
    expect(html).toContain('<p>7:00 pm onwards</p>')
    const wear =
      html.match(/<section class="sd-stop sd-l" data-part="what-to-wear">.*?<\/section>/s)?.[0] ?? ''
    expect(wear).toContain('<h2 class="sd-write">What to wear</h2>')
    expect(wear).toContain(`src="${ASSETS}/shop.webp"`)
    expect(wear).toContain('<div><dt>Haldi</dt><dd>Yellow</dd></div>')
    // One line for every function that has a dress code; the reception has none.
    expect(wear.match(/<dt>/g)).toHaveLength(4)
    expect(wear).not.toContain('<dt>Reception</dt>')
    // The dress code is not said twice.
    expect(html).not.toContain('Dress code')
    const plain = draw({
      ...content,
      functions: content.functions.map((f) => ({ ...f, dressCode: undefined })),
    })
    expect(plain).not.toContain('data-part="what-to-wear"')
  })

  it('names the functions for each occasion', () => {
    expect(bundle.manifest.occasions).toEqual(['wedding', 'engagement', 'anniversary'])
    expect(html).toContain('<h2 class="sd-write">The celebrations</h2>')
    expect(draw({ ...content, occasion: 'engagement' })).toContain('<h2 class="sd-write">The engagement</h2>')
    expect(draw({ ...content, occasion: 'anniversary' })).toContain(
      '<h2 class="sd-write">The anniversary</h2>',
    )
  })

  it('lists the kit’s live map switch; without a Maps key the function keeps its Directions link only', () => {
    expect(bundle.manifest.options).toEqual(['liveMap'])
    expect(html).not.toContain('<iframe')
    // The local preview has no Maps key, so no map can be drawn live.
    const on = draw({ ...content, settings: { ...content.settings, liveMap: true } })
    expect(on).not.toContain('<iframe')
    expect(on.match(/>Directions<\/a>/g)).toHaveLength(content.functions.length)
  })

  it('keeps the kit’s order whatever order the couple chose', () => {
    expect(pieces(html)).toEqual([
      'cover',
      'road',
      'garden',
      'reply',
      'fount',
      'live',
      'links',
      'know',
      'closing',
      'made',
    ])
    const mixed = draw(
      ordered(content, ['footer', 'album', 'rsvp', 'functions', 'story', 'countdown', 'cover']),
    )
    expect(pieces(mixed)).toEqual(['cover', 'road', 'garden', 'reply', 'fount', 'closing', 'made'])
    expect(stops(mixed)).toEqual(stops(html))
    // Nothing is left over, and the strip under the page is the last thing on it.
    expect(mixed).not.toContain('<!--sd:')
    expect(mixed).toMatch(/<footer class="sd-made">.*?<\/footer>\s*<\/main>/s)
  })

  it('gathers watch live, links and good to know on one card behind the gate, and the wishes under it', () => {
    expect(html).toMatch(/<div class="sd-note1 sd-onecard">\s*<section class="sd-live" id="livestream">/)
    expect(html).toContain('<a class="sd-btn sd-w sd-stream"')
    expect(html).toMatch(/<div class="sd-note1 sd-onecard sd-wishbox"><section id="lme-wishes"/)
    // A missing part closes up without a gap.
    const bare = draw(ordered(content, ['cover', 'functions', 'rsvp', 'footer']))
    expect(bare).not.toContain('class="sd-note1 sd-onecard">')
  })

  it('shows every photo as a pile of prints with buttons; one photo needs none', () => {
    const prints = html.match(/<section class="sd-stop sd-l" id="album".*?<\/section>/s)?.[0] ?? ''
    expect(prints.match(/<figure>/g)).toHaveLength(content.album.photos.length)
    expect(prints).toContain('role="group" aria-label="Photos, use the arrow keys"')
    expect(prints).toContain('data-go="-1" aria-label="Previous photo"')
    expect(prints).toContain('data-go="1" aria-label="Next photo"')
    const one = draw({ ...content, album: { ...content.album, photos: content.album.photos.slice(0, 1) } })
    expect(one).not.toContain('class="sd-turn"')
    // None of the kit's sample photos of people is shipped.
    for (const name of ['photo-1', 'photo-2'])
      expect(Object.keys(bundle.assets)).not.toContain(`assets/${name}.webp`)
  })

  it('keeps the reply form the renderer expects, in the kit’s words, with the thank-you and the car behind it', () => {
    expect(html).toContain('<form class="sd-form" data-rsvp')
    expect(html).toContain('<h2 class="sd-write">Will you come?</h2>')
    expect(html).toContain('<p>Please tell us by 31 January.</p>')
    expect(html).toContain('name="fn-fn_haldi0001" value="coming" data-fn="fn_haldi0001"')
    expect(html).toContain('data-when-coming')
    expect(html).toContain('data-stepper')
    expect(html).toContain('data-turnstile')
    expect(html).toContain('data-rsvp-status')
    expect(html).toContain('<button class="sd-btn sd-full sd-send" type="submit">Send reply</button>')
    expect(html).toContain(`<div class="sd-thanks" hidden><img class="sd-thx" src="${ASSETS}/car-front.webp"`)
    expect(html).toContain('<b>Thank you</b><span class="sd-who"></span>, we have your reply.</p>')
  })

  it('counts down on the petrol pump, and the countdown is gone after the day', () => {
    expect(html).toMatch(/<div class="sd-count sd-w" role="timer" data-sd-clock="[^"]+">/)
    expect(html).toContain('<h2 class="sd-write">Days to go</h2>')
    expect(html).toContain(`--sd-pump:url(${ASSETS}/pump.webp)`)
    const after = draw(content, new Date('2027-03-01T06:00:00Z'))
    expect(after).not.toContain('id="countdown"')
    expect(stops(after)).toHaveLength(9)
  })

  it('closes on the same street in the evening, with the names in its sky', () => {
    const closing = html.match(/<section class="sd-closing".*?<\/section>/s)?.[0] ?? ''
    expect(closing).toContain(`<img src="${ASSETS}/evening.webp"`)
    expect(closing).toContain(
      '<p class="sd-names sd-write"><span data-sd-s>Priya</span> <i>and</i> <span data-sd-s>Rahul</span></p>',
    )
  })

  it('uses the kit’s letters for the couple’s two font choices', () => {
    expect(html).not.toMatch(/<html[^>]*data-sd-fonts/)
    expect(draw({ ...content, look: { ...content.look, fonts: 'easy' } })).toContain(
      'data-sd-fonts="elders" style=',
    )
    expect(draw({ ...content, look: { ...content.look, fonts: 'modern' } })).toContain(
      'data-sd-fonts="modern" style=',
    )
  })

  it('escapes the couple’s words everywhere, marks included', () => {
    const sly = draw({
      ...content,
      people: { primary: '<!--sd:fin-->', secondary: '<b>x</b>' },
      story: { heading: '<section class="sd-stop"', text: '<script>1</script>' },
    })
    expect(sly).not.toContain('<b>x</b>')
    expect(sly).not.toContain('<script>1</script>')
    expect(pieces(sly).filter((p) => p === 'closing')).toHaveLength(1)
    expect(stops(sly)).toEqual(stops(html))
  })
})

// ---------------------------------------------------------------- in a browser
let browser: Browser | null = null
let server: Server | undefined
let base = ''

beforeAll(async () => {
  browser = await launchBrowser()
  if (!browser) return
  const preview = await startPreview(dir, 0, { quiet: true })
  server = preview.server
  base = `http://localhost:${preview.port}/render?sample=`
}, 60_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
})

async function phone(
  options: BrowserContextOptions = {},
  sample = SAMPLE,
): Promise<{ page: Page; errors: string[] }> {
  const context = await browser!.newContext({ viewport: { width: 390, height: 844 }, ...options })
  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(base + sample, { waitUntil: 'load' })
  return { page, errors }
}
const locked = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('sd-locked'))
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const opacity = (page: Page, sel: string) =>
  page
    .locator(sel)
    .first()
    .evaluate((e) => getComputedStyle(e).opacity)
/** Past the opening: one tap, the wipers, and the view moves out onto the street. */
async function past(page: Page) {
  await page.waitForFunction(() => document.documentElement.classList.contains('sd-locked'))
  await page.locator('.sd-opening button').click()
  await page.waitForSelector('.sd-opening', { state: 'detached', timeout: 30_000 })
}
const toPart = (page: Page, sel: string) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)!
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 120 })
  }, sel)
/** Where the car stands: its point on the road (in the road's own measure) and which drawing shows. */
const carNow = (page: Page) =>
  page.evaluate(() => {
    const car = document.querySelector<HTMLElement>('.sd-car')!
    const m = car.style.transform.match(/translate\(([-\d.]+)px,\s*([-\d.]+)px\) scale\(([\d.]+)\)/)!
    const road = document.querySelector<HTMLElement>('.sd-road')!
    const u = road.clientWidth / 100
    const top = document.querySelector<SVGGeometryElement>('.sd-top')!
    const x = +m[1]!
    const y = +m[2]!
    return {
      x,
      y,
      scale: +m[3]!,
      // The drawn road starts 18 parts above the road's own top edge.
      onRoad: top.isPointInFill(new DOMPoint(x, y + 18 * u)),
      onScreen: y + road.getBoundingClientRect().top,
      view: [...car.querySelectorAll('img')].findIndex((i) => i.classList.contains('sd-on')),
      gate: document.querySelector<HTMLElement>('.sd-wall')!.offsetTop,
      u,
    }
  })
/**
 * How many points of the stops' words and pictures lie on the road, the largest share of any planted tree, bush or
 * lamp that lies on the paving, and how many of them lie on words. The mouth of the road, where the painted street
 * fans out into the drawn one, is the kit's own and is left out: the first bush stands on its edge there.
 */
const clashes = (page: Page) =>
  page.evaluate(() => {
    const road = document.querySelector<HTMLElement>('.sd-road')!
    const u = road.clientWidth / 100
    const r0 = road.getBoundingClientRect()
    const kerb = document.querySelector<SVGGeometryElement>('.sd-kerb')!
    const paving = document.querySelector<SVGGeometryElement>('.sd-in1')!
    const on = (path: SVGGeometryElement, x: number, y: number) =>
      path.isPointInFill(new DOMPoint(x - r0.left, y - r0.top + 18 * u))
    let words = 0
    let lines = 0
    const boxes: DOMRect[] = []
    for (const stop of road.querySelectorAll('.sd-stop')) {
      const walk = document.createTreeWalker(stop, NodeFilter.SHOW_TEXT)
      for (let t = walk.nextNode(); t; t = walk.nextNode()) {
        const range = document.createRange()
        range.selectNodeContents(t)
        for (const k of range.getClientRects()) {
          if (k.width < 2) continue
          lines++
          boxes.push(k)
          for (let x = k.left; x <= k.right; x += 4)
            for (let y = k.top + 2; y <= k.bottom - 2; y += 4) if (on(kerb, x, y)) words++
        }
      }
      for (const img of stop.querySelectorAll('.sd-scene img:not(.sd-sh), .sd-frame img, .sd-pile')) {
        const k = img.getBoundingClientRect()
        for (let x = k.left + k.width * 0.1; x <= k.right - k.width * 0.1; x += 6)
          for (let y = k.top + k.height * 0.1; y <= k.bottom - k.height * 0.1; y += 6)
            if (on(paving, x, y)) words++
      }
    }
    let trees = 0
    let overWords = 0
    let checked = 0
    const planted = [...road.querySelectorAll<HTMLElement>('.sd-dec.sd-in')]
    for (const dec of planted) {
      const k = dec.querySelector('img:not(.sd-sh)')!.getBoundingClientRect()
      // The script keeps the picture's own box (a little inside its edges) off the paving and off the words.
      const box = {
        left: Math.max(r0.left, k.left + k.width * 0.06),
        right: Math.min(r0.right, k.right - k.width * 0.06),
        top: k.top + k.height * 0.06,
        bottom: k.bottom - k.height * 0.02,
      }
      if (k.top - r0.top < 45 * u) continue
      checked++
      let all = 0
      let hit = 0
      for (let x = box.left; x <= box.right; x += 5)
        for (let y = box.top; y <= box.bottom; y += 5) {
          all++
          if (on(paving, x, y)) hit++
        }
      // The road's edge is rounded after the trees are placed, so a corner may touch it by a hair.
      trees = Math.max(trees, Math.round((hit / all) * 100))
      if (
        boxes.some(
          (b) => b.left < box.right && b.right > box.left && b.top < box.bottom && b.bottom > box.top,
        )
      )
        overWords++
    }
    return { words, trees, overWords, lines, planted: checked }
  })

describe('Sakura Drive in a browser', () => {
  it('waits under the blossoms, sweeps them away on the tap, shows the names on the glass and moves out onto the street', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('sd-locked'))
    const vis = (sel: string) => page.locator(sel).evaluate((e) => getComputedStyle(e).visibility)
    // The names wait behind the blossoms, and the car has not left the house.
    expect(await vis('.sd-cover .sd-words')).toBe('hidden')
    expect(await vis('.sd-car')).toBe('hidden')
    // The key's tag carries the couple's first letters.
    expect(await page.locator('.sd-key span').innerText()).toMatch(/P\s*&\s*R/)
    // Blossoms lie on the glass: the canvas is painted.
    const glass = page.locator('.sd-glass canvas')
    await expect
      .poll(() => glass.evaluate((c: HTMLCanvasElement) => c.width), { timeout: 5_000 })
      .toBeGreaterThan(300)
    const rest = await page.locator('.sd-w1').evaluate((e: HTMLElement) => e.style.transform)
    expect(rest).toBe('rotate(84deg)')
    const started = Date.now()
    await page.locator('.sd-opening button').click()
    // The names appear in the middle of the glass, and the wipers swing.
    expect(await vis('.sd-cover .sd-words')).toBe('visible')
    await expect
      .poll(
        () => page.locator('.sd-w1').evaluate((e: HTMLElement) => parseFloat(e.style.transform.slice(7))),
        {
          timeout: 4_000,
        },
      )
      .toBeLessThan(0)
    expect(await locked(page)).toBe(true)
    await page.waitForSelector('.sd-opening', { state: 'detached', timeout: 30_000 })
    // Four strokes of the wipers (about 4.3 s with the start), then the view moves out over 1.9 s.
    expect(Date.now() - started).toBeGreaterThan(5_800)
    expect(await locked(page)).toBe(false)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    expect(await vis('.sd-car')).toBe('visible')
    expect(await page.locator('.sd-cover .sd-card').evaluate((e: HTMLElement) => e.style.translate)).toBe('')
    expect(await page.locator('.sd-cover h1').isVisible()).toBe(true)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('a link that ends in #rsvp goes to the reply after the opening', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await context.newPage()
    await page.goto(base + SAMPLE + '#rsvp', { waitUntil: 'load' })
    await past(page)
    await expect
      .poll(() => page.locator('#rsvp').evaluate((e) => Math.abs(e.getBoundingClientRect().top)), {
        timeout: 5_000,
      })
      .toBeLessThan(40)
    await context.close()
  }, 90_000)

  it('draws the road from wherever the stops land: no words, pictures or trees stand on it, from 360 to 430 px wide', async (ctx) => {
    if (!browser) return ctx.skip()
    for (const sample of [SAMPLE, 'long-names.json', 'malayalam.json'])
      for (const width of [360, 390, 430]) {
        const { page } = await phone({ viewport: { width, height: 844 }, reducedMotion: 'reduce' }, sample)
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(300)
        const found = await clashes(page)
        expect(found.lines, `${sample} at ${width}px`).toBeGreaterThan(30)
        expect(found.planted, `${sample} at ${width}px`).toBeGreaterThan(8)
        expect({ words: found.words, overWords: found.overWords }, `${sample} at ${width}px`).toEqual({
          words: 0,
          overWords: 0,
        })
        expect(found.trees, `${sample} at ${width}px`).toBeLessThanOrEqual(2)
        await page.context().close()
      }
  }, 180_000)

  it('the road grows with the functions and runs out through the gate', async (ctx) => {
    if (!browser) return ctx.skip()
    const measure = async (sample: string) => {
      const { page } = await phone({ reducedMotion: 'reduce' }, sample)
      const out = await page.evaluate(() => {
        const road = document.querySelector<HTMLElement>('.sd-road')!
        const u = road.clientWidth / 100
        const way = road.querySelector<SVGElement>('.sd-way')!
        return {
          stops: road.querySelectorAll('.sd-stop').length,
          drawn: parseFloat(way.style.height) / u,
          gate: road.querySelector<HTMLElement>('.sd-wall')!.offsetTop / u,
          clipped: road.querySelector<HTMLElement>('.sd-stones')!.style.clipPath.startsWith('path('),
          fallen: road.querySelectorAll('.sd-fallen image').length,
        }
      })
      await page.context().close()
      return out
    }
    const two = await measure('engagement.json')
    const five = await measure(SAMPLE)
    const eight = await measure('long-names.json')
    expect(two.stops).toBeLessThan(five.stops)
    expect(five.stops).toBeLessThan(eight.stops)
    expect(two.drawn).toBeLessThan(five.drawn)
    expect(five.drawn).toBeLessThan(eight.drawn)
    for (const road of [two, five, eight]) {
      // From 18 parts above the road's top to 62 parts past the wall: through the gate.
      expect(road.drawn).toBeCloseTo(road.gate + 80, 0)
      expect(road.clipped).toBe(true)
      expect(road.fallen).toBeGreaterThan(20)
    }
  }, 90_000)

  it('the car drives down the road with the scroll, stays on it, turns with the bends and stops before the gate', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await past(page)
    // It comes out of the house small, on the painted street.
    const first = await carNow(page)
    expect(first.scale).toBeLessThan(1)
    const seen = new Set<number>()
    const height = await page.evaluate(() => document.documentElement.scrollHeight)
    let last = first.y
    for (let y = 400; y < height - 844; y += 420) {
      await page.evaluate((top) => window.scrollTo({ top }), y)
      // The car follows the scroll and comes to rest a little below the middle of the screen.
      await expect
        .poll(
          async () => {
            const c = await carNow(page)
            return Math.abs(c.onScreen - 844 * 0.58) < 6 || c.y >= c.gate - 7 * c.u - 2
          },
          { timeout: 8_000 },
        )
        .toBe(true)
      const c = await carNow(page)
      expect(c.onRoad, `at ${y}px`).toBe(true)
      expect(c.y).toBeGreaterThanOrEqual(last - 1)
      expect(c.y).toBeLessThanOrEqual(c.gate - 7 * c.u + 1)
      last = c.y
      seen.add(c.view)
    }
    // On the bends the side of the car shows (to the left and to the right), on the straights its front.
    expect([...seen].sort()).toEqual([0, 1, 2])
    // Scrolling back up brings it back.
    await page.evaluate(() => window.scrollTo({ top: 1200 }))
    await expect.poll(async () => (await carNow(page)).y, { timeout: 8_000 }).toBeLessThan(last - 1000)
    expect(errors).toEqual([])
    await page.context().close()
  }, 180_000)

  it('a tap on the car makes it hop, and petals fly up', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await context.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    // Count every sound the page could start.
    await page.addInitScript(() => {
      const w = window as unknown as { sounds: number; AudioContext: typeof AudioContext }
      w.sounds = 0
      w.AudioContext = class extends w.AudioContext {
        constructor() {
          super()
          w.sounds++
        }
      }
    })
    await page.goto(base + SAMPLE, { waitUntil: 'load' })
    await past(page)
    await page.evaluate(() => window.scrollTo({ top: 2400 }))
    await expect
      .poll(async () => Math.abs((await carNow(page)).onScreen - 844 * 0.58), { timeout: 8_000 })
      .toBeLessThan(6)
    expect(await page.locator('canvas.sd-air').count()).toBe(1)
    const car = page.locator('.sd-car')
    expect(await car.getAttribute('aria-label')).toBe('Tap the car')
    const hops = () =>
      car.evaluate(
        (e) => e.getAnimations().filter((a) => a.effect?.getComputedTiming().duration === 520).length,
      )
    expect(await hops()).toBe(0)
    await car.click({ force: true })
    expect(await hops()).toBe(1)
    // The page stays silent: the kit's horn is left out.
    expect(await page.evaluate(() => (window as unknown as { sounds: number }).sounds)).toBe(0)
    await expect.poll(hops, { timeout: 3_000 }).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('the prints turn with a swipe, the buttons and the arrow keys', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' })
    const top = () =>
      page.evaluate(() => {
        const figs = [...document.querySelectorAll<HTMLElement>('.sd-pile figure')]
        const first = figs.reduce((a, b) => (+a.style.zIndex > +b.style.zIndex ? a : b))
        return figs.indexOf(first)
      })
    expect(await top()).toBe(0)
    await toPart(page, '.sd-pile')
    await page.getByRole('button', { name: 'Next photo' }).click()
    expect(await top()).toBe(1)
    await page.locator('.sd-pile').focus()
    await page.keyboard.press('ArrowRight')
    expect(await top()).toBe(2)
    const box = (await page.locator('.sd-pile').boundingBox())!
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.4)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.4, { steps: 6 })
    await page.mouse.up()
    expect(await top()).toBe(3)
    // Only the top print can be reached.
    expect(await page.locator('.sd-pile figure:not([inert])').count()).toBe(1)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('once the reply is saved the card stays and its words change to the thank-you with the car', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await past(page)
    await page.route('**/_rsvp', (route) =>
      route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) }),
    )
    await toPart(page, '#rsvp')
    await page.locator('#sd-name').fill('Asha')
    const coming = page.locator('.sd-pick input[value="coming"]')
    for (let i = 0; i < (await coming.count()); i++) await coming.nth(i).check({ force: true })
    await page.getByRole('button', { name: 'Send reply' }).click()
    await page.waitForSelector('.sd-thanks:not([hidden])', { timeout: 15_000 })
    expect(await page.locator('.sd-done').innerText()).toMatch(/Thank you\s*Asha, we have your reply\./)
    expect(await page.locator('.sd-thx').isVisible()).toBe(true)
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    // The card itself is still there, on the grass behind the gate.
    expect(await page.locator('.sd-letter').isVisible()).toBe(true)
    await expect.poll(() => opacity(page, '.sd-letter'), { timeout: 10_000 }).toBe('1')
    // "Change my reply" brings the form back.
    const back = page.locator('.lme-ty-back')
    await back.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {})
    if (await back.isVisible()) await back.click()
    await page.locator('.sd-again').click()
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(true)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('counts down every second on the petrol pump', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.sd-count .sd-c3').isVisible()).toBe(true)
    const sec = page.locator('.sd-count [data-k=sec]')
    const first = await sec.innerText()
    await expect.poll(() => sec.innerText(), { timeout: 5_000 }).not.toBe(first)
    await page.context().close()
  }, 60_000)

  it('"Bigger text" makes the letters larger without zooming the page, and the road is drawn again around them', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    const size = () => page.locator('.sd-storytext').evaluate((e) => parseFloat(getComputedStyle(e).fontSize))
    const drawn = () =>
      page
        .locator('.sd-way')
        .first()
        .evaluate((e: SVGElement) => parseFloat(e.style.height))
    const before = await size()
    const road = await drawn()
    await page.evaluate(() => (document.documentElement.dataset.easy = 'true'))
    expect(await size()).toBeCloseTo(before * 1.25, 1)
    expect(await page.evaluate(() => getComputedStyle(document.body).zoom)).toBe('1')
    await expect.poll(drawn, { timeout: 5_000 }).toBeGreaterThan(road + 200)
    const found = await clashes(page)
    expect({ words: found.words, overWords: found.overWords }).toEqual({ words: 0, overWords: 0 })
    expect(found.trees).toBeLessThanOrEqual(2)
    expect(await sideways(page)).toBe(0)
    await page.context().close()
  }, 60_000)

  it('with less motion: no opening, no petals, nothing hidden, nothing moves, and the car stands at the start of the road', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.sd-opening').count()).toBe(0)
    expect(await locked(page)).toBe(false)
    for (const sel of [
      '.sd-cover h1 .sd-n',
      '.sd-hosts',
      '.sd-fn h3',
      '.sd-fn .sd-w',
      '.sd-form',
      '.sd-tagline',
      '.sd-pile',
    ])
      expect(await opacity(page, sel)).toBe('1')
    expect(await page.locator('.sd-cover .sd-words').evaluate((e) => getComputedStyle(e).visibility)).toBe(
      'visible',
    )
    expect(await page.locator('canvas.sd-air').count()).toBe(0)
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
    // The road and the trees are still drawn, and the car stands on the road.
    const car = await carNow(page)
    expect(car.onRoad).toBe(true)
    expect(car.y).toBeCloseTo(-6 * car.u, 0)
    await page.evaluate(() => window.scrollTo({ top: 3000 }))
    await page.waitForTimeout(400)
    expect((await carNow(page)).y).toBe(car.y)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('shrinks very long names, lets the sky grow for them, and never scrolls sideways', async (ctx) => {
    if (!browser) return ctx.skip()
    for (const width of [360, 430]) {
      const { page } = await phone(
        { viewport: { width, height: 844 }, reducedMotion: 'reduce' },
        'long-names.json',
      )
      await page.evaluate(() => document.fonts.ready)
      for (const n of await page.locator('.sd-cover h1 .sd-n').all())
        expect(await n.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
      // The words end above the bell tower: at 23.2 parts in 100 of the picture, which the grown sky pushes down.
      // (The kit measures before the sky grows, and the taller cover makes the names' own margins a hair larger.)
      const fits = await page.evaluate(() => {
        const cover = document.querySelector<HTMLElement>('.sd-cover')!
        const words = document.querySelector<HTMLElement>('.sd-words')!
        const tall = parseFloat(cover.style.getPropertyValue('--tall'))
        const sky = parseFloat(cover.style.getPropertyValue('--sky')) || 0
        return { room: tall * 0.232 + sky - words.offsetHeight, tall, height: cover.offsetHeight, sky }
      })
      expect(fits.room).toBeGreaterThanOrEqual(-3)
      expect(fits.sky).toBeGreaterThan(0)
      expect(fits.height).toBeCloseTo(fits.tall + fits.sky, 0)
      for (const h of await page.locator('.sd-fn h3, .sd-closing .sd-names, .sd-tagline').all())
        expect(await h.evaluate((e) => e.scrollWidth <= e.clientWidth + 2)).toBe(true)
      expect(await sideways(page)).toBe(0)
      await page.context().close()
    }
  }, 60_000)

  it('without JavaScript: no opening and no car, and the names, the date, the functions and the reply form are there', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ javaScriptEnabled: false })
    expect(await page.locator('.sd-opening').isVisible()).toBe(false)
    expect(await page.locator('.sd-car').isVisible()).toBe(false)
    expect(await page.locator('.sd-cover h1').isVisible()).toBe(true)
    expect(await page.locator('.sd-when').isVisible()).toBe(true)
    expect(await page.locator('.sd-count [data-k=days]').isVisible()).toBe(true)
    expect(await page.locator('.sd-fn').count()).toBe(5)
    expect(await page.locator('.sd-fn').first().isVisible()).toBe(true)
    expect(await page.locator('form[data-rsvp] button[type=submit]').isVisible()).toBe(true)
    expect(await sideways(page)).toBe(0)
    await page.context().close()
  }, 60_000)
})
