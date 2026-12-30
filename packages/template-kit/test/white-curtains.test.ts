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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'white-curtains')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/white-curtains@1.0.0/assets'
const NAMES = '<span>Priya</span> <span class="wj-amp">&amp;</span> <span>Rahul</span>'
const DRAPES = '<div class="wj-shut" aria-hidden="true"><i></i><i></i></div>'

const named = (content: EventContent, names: string[]): EventContent => ({
  ...content,
  functions: names.map((name, i) => ({ ...content.functions[0]!, id: `fn_test${i}`, name })),
})
/** The same page with only these sections, in this order. */
const ordered = (content: EventContent, types: string[]): EventContent => ({
  ...content,
  sections: types.map((type) => ({ type, enabled: true })) as EventContent['sections'],
})
const switched = (content: EventContent, settings: Partial<EventContent['settings']>): EventContent => ({
  ...content,
  settings: { ...content.settings, ...settings },
})
/** The plaster medallion each function gets, in order. */
const medals = (html: string) =>
  [...html.matchAll(/<img class="wj-medal" src="[^"]*\/fn-(\w+)\.webp"/g)].map((m) => m[1])
/** The big pieces of the page, from top to bottom. */
const pieces = (html: string) =>
  [
    ...html.matchAll(
      /<(?:section|div|footer) class="(?:wj-sec )?(?:wj-green )?wj-(stage|invite|countdown|story|functions|venue|dress|reply|photos|live|links|know|wishbox|closing|made)\b/g,
    ),
  ].map((m) => m[1])
const places = (html: string) =>
  [...html.matchAll(/<div class="wj-card"><p class="wj-for">.*?<\/div>\s*<\/div>/gs)].map((m) => m[0])

describe('White Curtains (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, options: Partial<Parameters<typeof renderLocal>[2]> = {}) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...options })
  const html = draw(content)

  it('opens on the owner’s film: the closed curtains, the names and "Open invitation"', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain(`poster="${ASSETS}/film-start.webp"`)
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain(
      `<div class="wj-opening" data-part="envelope"><p class="wj-names wj-openNames wj-two" aria-hidden="true">${NAMES}</p><button class="wj-btn wj-open" type="button">Open invitation</button></div>`,
    )
    // The two curtain halves and the film lie on the cover's own plate, over the falling flowers, as in the kit.
    const stage = html.match(/<section class="wj-stage".*?<\/section>/s)?.[0] ?? ''
    const plate = stage.match(/<div class="wj-plate">.*<\/video>/s)?.[0] ?? ''
    expect(plate).toContain(`${DRAPES}<video class="wj-film"`)
    expect(plate.indexOf('class="wj-drift"')).toBeLessThan(plate.indexOf('class="wj-shut"'))
    expect(stage).toContain('class="wj-opening"')
    expect(html).not.toContain('<!--open-->')
    expect(html).not.toContain('<!--film-->')
    expect(html).toContain(`href="${ASSETS}/film-start.webp" fetchpriority="high"`)
    // The curtains are cut from the film's first frame.
    expect(html).toMatch(new RegExp(`<html[^>]*--wj-drapes:url\\(${ASSETS}/film-start\\.webp\\)`))
  })

  it('leaves the opening out of the couple’s preview', () => {
    const preview = draw(content, { preview: 'page' })
    expect(preview).not.toContain('<video')
    expect(preview).not.toContain('<div class="wj-opening"')
    expect(preview.match(/<section class="wj-stage".*?<\/section>/s)?.[0]).not.toContain('class="wj-shut"')
    expect(preview).toContain('<h1 class="wj-names wj-two" data-part="names">')
    expect(preview).toContain(`href="${ASSETS}/cover.webp" fetchpriority="high"`)
    expect(draw(content, { preview: 'opening' })).toContain('<div class="wj-opening" data-part="envelope">')
  })

  it('writes the hosts, the names, the tagline and the date in the open window', () => {
    expect(html).toContain(
      `<img class="wj-still" src="${ASSETS}/cover.webp" alt="" width="1080" height="1920"`,
    )
    expect(html).toContain(
      '<p class="wj-hosts" data-part="above-names">With the blessings of the Menon and Nair families</p>',
    )
    expect(html).toContain(`<h1 class="wj-names wj-two" data-part="names">${NAMES}</h1>`)
    expect(html).toContain('<p class="wj-tagline">Two families, one celebration</p>')
    expect(html).toContain('<p class="wj-date" data-part="date">Sunday, 14 February 2027</p>')
    const one = draw({ ...content, people: { primary: 'Anjali' }, cover: {} })
    expect(one).toContain('<h1 class="wj-names wj-two" data-part="names"><span>Anjali</span></h1>')
    expect(one).not.toContain('class="wj-hosts"')
    expect(one).not.toContain('class="wj-tagline"')
  })

  it('lets ten jasmine flowers fall across the cover, each with the kit’s place, size and time', () => {
    const drift = html.match(/<div class="wj-drift" aria-hidden="true">(.*?)<\/div>/s)?.[1] ?? ''
    const flowers = [
      ...drift.matchAll(
        /<img src="[^"]*\/jas(\d)\.webp"[^>]*style="left:([\d.]+)%;--w:([\d.]+)%;--d:(\d+)s;--y:(-?\d+)s">/g,
      ),
    ].map((m) => [+m[1]!, +m[2]!, +m[3]!, +m[4]!, +m[5]!])
    expect(flowers).toEqual([
      [1, 12, 5, 17, 0],
      [2, 31, 3.6, 21, -9],
      [3, 52, 4.4, 19, -4],
      [1, 70, 3.4, 23, -14],
      [2, 86, 5, 18, -11],
      [3, 43, 3, 25, -19],
      [1, 21, 3.2, 20, -16],
      [2, 62, 5, 22, -7],
      [3, 78, 3.8, 19, -2],
      [1, 6, 3.4, 24, -12],
    ])
  })

  it('holds the cover photo in an arched window behind its curtains; without a photo the window shows the garden', () => {
    const invite = html.match(/<section class="wj-sec wj-invite".*?<\/section>/s)?.[0] ?? ''
    expect(invite).toMatch(
      /<div class="wj-arch"><div class="wj-win"><img src="[^"]+" srcset="[^"]+"[^>]*alt="[^"]+"[^>]*><div class="wj-shut wj-drawn" aria-hidden="true"><i><\/i><i><\/i><\/div><\/div><img class="wj-leaves" src="[^"]*\/garland\.webp" alt="" width="1100" height="533"><\/div>/,
    )
    expect(invite).toContain('<div class="wj-sill"></div>')
    expect(invite).toContain('<p class="wj-lede">We are getting married</p>')
    expect(invite).toContain(
      `<p class="wj-lede wj-say">With love, we invite you to our wedding</p><p class="wj-names wj-inviteNames wj-two">${NAMES}</p>`,
    )
    const engaged = draw({ ...content, occasion: 'engagement' })
    expect(engaged).toContain('We are getting engaged')
    expect(engaged).toContain('With love, we invite you to our engagement')
    const years = draw({ ...content, occasion: 'anniversary' })
    expect(years).toContain('We are celebrating')
    expect(years).toContain('With love, we invite you to our anniversary')
    const bare = draw({ ...content, cover: {} })
    expect(bare).toContain(
      `<div class="wj-win"><img class="wj-garden" src="${ASSETS}/cover.webp" alt="" width="1080" height="1920" loading="lazy">`,
    )
  })

  it('picks each function’s medallion from its name, with the kit’s list in the kit’s order; any other name gets the doves', () => {
    expect(medals(html)).toEqual(['haldi', 'mehendi', 'sangeet', 'wedding', 'reception'])
    expect(
      medals(
        draw(
          named(content, [
            'Mehndi night',
            'Nikah',
            'Shaadi',
            'Muhurtham',
            'Ring ceremony',
            'हल्दी',
            'വിവാഹം',
            'Wedding reception',
            'Engagement',
            'Manjal',
            'Mylanchi',
            'सगाई',
            'സൽക്കാരം',
            'Nischayam',
            'संगीत',
          ]),
        ),
      ),
    ).toEqual([
      'mehendi',
      'wedding',
      'wedding',
      'wedding',
      'other',
      'haldi',
      'wedding',
      // the kit looks for "reception" before "wedding"
      'reception',
      'wedding',
      'haldi',
      'mehendi',
      'wedding',
      'reception',
      'wedding',
      'sangeet',
    ])
    // The Malayalam sample's own names find their medallions too.
    expect(medals(draw(loadSample('malayalam.json')))).toEqual([
      'haldi',
      'mehendi',
      'sangeet',
      'wedding',
      'reception',
    ])
    expect(html).toContain(
      `<img class="wj-medal" src="${ASSETS}/fn-haldi.webp" alt="" width="300" height="293" loading="lazy"><div><h3>Haldi</h3><p>Friday, 12 February<br>9:00 am to 12:00 pm</p></div></div>`,
    )
    // The green room, under its garland.
    expect(html).toMatch(
      /<section class="wj-sec wj-green wj-functions" id="functions" data-part="celebrations"><img class="wj-leaves"[^>]*><h2>The celebrations<\/h2>/,
    )
    expect(draw(named(content, ['Mehendi and Mangala Snanam']))).toContain('<h2>The celebration</h2>')
  })

  it('writes one white arched card for each place, with its functions, directions and a calendar button for each', () => {
    expect(places(html)).toHaveLength(new Set(content.functions.map((f) => f.venueName)).size)
    expect(places(html)[0]).toContain('>Add to calendar</a>')
    const shared = draw({
      ...content,
      functions: content.functions.map((f, i) => ({
        ...f,
        venueName: i < 2 ? 'Menon Family Home' : 'The Lake Pavilion',
        notes: i < 2 ? 'Shoes off at the gate, please.' : undefined,
      })),
    })
    const two = places(shared)
    expect(two).toHaveLength(2)
    expect(two[0]).toContain('<p class="wj-for">Haldi, Mehendi</p><h3>Menon Family Home</h3>')
    // The same note written on two functions is said once.
    expect(two[0]!.match(/class="wj-notes"/g)).toHaveLength(1)
    expect(two[0]!.match(/>Get directions<\/a>/g)).toHaveLength(1)
    expect(two[0]).toContain('>Add Haldi to calendar</a>')
    expect(two[0]).toContain('>Add Mehendi to calendar</a>')
    expect(two[1]!.match(/to calendar<\/a>/g)).toHaveLength(3)
    expect(two[0]).toContain('href="/_ics/evt_preview/fn_haldi0001.ics" download')
  })

  it('shows a live map of each place only when the couple switch it on', () => {
    expect(html).not.toContain('<iframe')
    // The map needs Linksmyevent's map key; without one the directions button stands alone.
    const live = draw(switched(content, { liveMap: true }))
    if (live.includes('<iframe'))
      expect(live).toMatch(/<iframe src="https:\/\/www\.google\.com\/maps\/embed[^"]*" title="Map of /)
    expect(bundle.manifest.options).toEqual(['liveMap', 'dressColours'])
  })

  it('what to wear: only functions with a dress code, and the couple’s switch hides the five arches of colour', () => {
    const worn = draw({
      ...content,
      functions: content.functions.map((f, i) => ({
        ...f,
        dressCode: i === 0 ? 'Yellows and whites' : undefined,
      })),
    })
    const dress = worn.match(/<section class="wj-sec wj-dress".*?<\/section>/s)?.[0] ?? ''
    expect(dress).toContain('<dt>Haldi</dt><dd>Yellows and whites</dd>')
    expect(dress.match(/<dt>/g)).toHaveLength(1)
    expect(dress).toContain(
      '<div class="wj-hues" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>',
    )
    const hidden = draw(
      switched(
        { ...content, functions: content.functions.map((f) => ({ ...f, dressCode: 'Silks' })) },
        { dressColours: false },
      ),
    )
    expect(hidden).toContain('class="wj-sec wj-dress"')
    expect(hidden).not.toContain('class="wj-hues"')
    const none = draw({
      ...content,
      functions: content.functions.map((f) => ({ ...f, dressCode: undefined })),
    })
    expect(none).not.toContain('id="dress"')
  })

  it('keeps the kit’s order whatever order the couple chose', () => {
    const kit = pieces(html)
    expect(kit.slice(0, 7)).toEqual(['stage', 'invite', 'countdown', 'story', 'functions', 'venue', 'dress'])
    expect(kit.slice(-2)).toEqual(['closing', 'made'])
    expect(kit.indexOf('reply')).toBeLessThan(kit.indexOf('photos'))
    expect(kit.indexOf('live')).toBeLessThan(kit.indexOf('links'))
    expect(kit.indexOf('links')).toBeLessThan(kit.indexOf('know'))
    const mixed = draw(
      ordered(content, ['footer', 'album', 'rsvp', 'functions', 'story', 'countdown', 'cover']),
    )
    expect(pieces(mixed).filter((p) => p !== 'wishbox')).toEqual([
      'stage',
      'invite',
      'countdown',
      'story',
      'functions',
      'venue',
      'dress',
      'reply',
      'photos',
      'closing',
      'made',
    ])
    // Nothing is left over, and the strip under the closing lies on the same plaster, inside the page.
    expect(mixed).not.toContain('<!--wj:')
    expect(mixed.indexOf('class="wj-made"')).toBeLessThan(mixed.indexOf('</main>'))
  })

  it('sets the story photo in the carved plaster frame, keeps the story’s own line breaks, and leaves the frame out without a photo', () => {
    expect(html).toMatch(
      new RegExp(
        `<div class="wj-carved"><img class="wj-rim" src="${ASSETS}/frame\\.webp" alt="" width="800" height="1185" loading="lazy"><img class="wj-pic" src="[^"]+" srcset="[^"]+"[^>]*></div><h2>`,
      ),
    )
    const story = draw({
      ...content,
      story: { heading: 'Our story', text: 'We met at a wedding.\n\nHe offered me jalebi.' },
    })
    expect(story).toContain('<p class="wj-text">We met at a wedding.\n\nHe offered me jalebi.</p>')
    expect(story).not.toContain('class="wj-carved"')
    expect(story).toContain('<h2 class="wj-nopic">Our story</h2>')
    const { story: _story, ...without } = content
    expect(draw(without)).not.toContain('id="story"')
  })

  it('lays the photos in the kit’s reel of arched prints, and ships none of the kit’s sample photos', () => {
    const prints = [
      ...html.matchAll(/<button type="button" aria-label="Open photo (\d+)"><img src="[^"]+" srcset=/g),
    ]
    expect(prints).toHaveLength(content.album.photos.length)
    expect(html).toContain('<div class="wj-reel" tabindex="0" aria-label="Photos">')
    for (const name of ['ph1', 'ph2', 'ph3', 'ph4'])
      expect(Object.keys(bundle.assets)).not.toContain(`assets/${name}.webp`)
  })

  it('keeps the reply form the renderer expects, on the kit’s white sheet in the green room, with the wishes before the closing', () => {
    expect(html).toMatch(
      /<section class="wj-sec wj-green wj-reply" id="rsvp" data-part="reply"><img class="wj-leaves"[^>]*><div class="wj-sheet"><h2>Will you be there\?<\/h2><form class="wj-form" data-rsvp/,
    )
    expect(html).toContain('name="fn-fn_haldi0001" value="coming" data-fn="fn_haldi0001"')
    expect(html).toContain('data-when-coming')
    expect(html).toContain('data-stepper')
    expect(html).toContain('data-turnstile')
    expect(html).toContain('data-rsvp-status')
    expect(html).toContain('<button class="wj-btn wj-send" type="submit">Send reply</button>')
    expect(html).toContain('<div class="wj-done" tabindex="-1" hidden><h3>Thank you</h3>')
    expect(html).toMatch(/<div class="wj-sec wj-wishbox"><section id="lme-wishes"/)
    const kit = pieces(html)
    expect(kit.indexOf('wishbox')).toBe(kit.indexOf('closing') - 1)
    expect(kit.indexOf('wishbox')).toBeGreaterThan(kit.indexOf('know'))
  })

  it('counts down to the day under the white roses, and the countdown is gone after it', () => {
    expect(html).toMatch(/class="wj-sec wj-countdown" id="countdown"[^>]*data-wj-clock="[^"]+"/)
    expect(html).toContain(
      `<img class="wj-roses" src="${ASSETS}/roses.webp" alt="" width="620" height="683" loading="lazy"><h2>Counting down</h2>`,
    )
    expect(html).toMatch(
      /<p class="wj-big wj-n">\d+<\/p><p>days to go<\/p><div class="wj-hms" hidden><div><b class="wj-n">00<\/b><span>hours<\/span>/,
    )
    expect(draw(content, { now: new Date('2027-03-01T06:00:00Z') })).not.toContain('id="countdown"')
  })

  it('offers the kit’s two colour sets and its two other letterings', () => {
    expect(bundle.manifest.palettes.map((p) => p.id)).toEqual(['garden', 'mist'])
    expect(html).not.toMatch(/<html[^>]*data-wj-(fonts|colours)/)
    expect(draw(content, { palette: 'mist' })).toMatch(/<html[^>]*data-wj-colours="mist" style=/)
    expect(draw({ ...content, look: { ...content.look, fonts: 'easy' } })).toContain(
      'data-wj-fonts="elders" style=',
    )
    expect(draw({ ...content, look: { ...content.look, fonts: 'modern' } })).toContain(
      'data-wj-fonts="modern" style=',
    )
  })

  it('closes on the first window with its curtains and the names on them, and leaves out the kit’s closing line', () => {
    const closing = html.match(/<section class="wj-sec wj-closing".*?<\/section>/s)?.[0] ?? ''
    expect(closing).toContain(
      `<div class="wj-last"><div><img class="wj-still" src="${ASSETS}/cover.webp" alt="" width="1080" height="1920" loading="lazy">${DRAPES}<div class="wj-bye"><p class="wj-love">With love</p><p class="wj-names wj-closeNames wj-two">${NAMES}</p></div></div></div>`,
    )
    expect(closing).not.toContain('class="wj-lede"')
  })

  it('escapes the couple’s words everywhere, marks included', () => {
    const sly = draw({
      ...content,
      people: { primary: '<!--wj:bye-->', secondary: '<b>x</b>' },
      story: { heading: '<!--open-->', text: '<script>1</script><!--film-->' },
    })
    expect(sly).not.toContain('<b>x</b>')
    expect(sly).not.toContain('<script>1</script>')
    expect(pieces(sly).filter((p) => p === 'closing')).toHaveLength(1)
    expect(sly.match(/<video/g)).toHaveLength(1)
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
  before?: (page: Page) => Promise<void>,
): Promise<{ page: Page; errors: string[] }> {
  const context = await browser!.newContext({ viewport: { width: 390, height: 844 }, ...options })
  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  if (before) await before(page)
  await page.goto(base + sample, { waitUntil: 'load' })
  return { page, errors }
}
const has = (page: Page, name: string) =>
  page.evaluate((n) => document.documentElement.classList.contains(n), name)
const locked = (page: Page) => has(page, 'wj-locked')
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
/** Past the opening the quick way: the tap, then a second tap that plays the film 2.5 times faster. */
async function open(page: Page, x = 195) {
  await page.waitForFunction(() => document.documentElement.classList.contains('wj-locked'))
  await page.locator('.wj-open').click()
  await page.waitForTimeout(400)
  await page.locator('.wj-stage').click({ position: { x, y: 300 } })
  await page.waitForFunction(() => document.documentElement.classList.contains('wj-set'), null, {
    timeout: 30_000,
  })
}
const toTop = (page: Page, sel: string, from = 0.3) =>
  page.evaluate(
    ([s, f]) => {
      const el = document.querySelector(s as string)!
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - window.innerHeight * (f as number))
    },
    [sel, from] as const,
  )
/** How an element stands: "opacity transform". At rest it is "1 none" (or the same thing written as a matrix). */
const stands = (page: Page, sel: string, last = false) =>
  (last ? page.locator(sel).last() : page.locator(sel).first()).evaluate(
    (e) => `${getComputedStyle(e).opacity} ${getComputedStyle(e).transform}`,
  )
const REST = /^1 (none|matrix\(1, 0, 0, 1, 0, 0\))$/

describe('White Curtains in a browser', () => {
  it('waits on the closed curtains, plays the film on the tap, writes the names at 5.2 s and fades the film away', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('wj-locked'))
    // The names write in over the closed curtains (0.3 to 1.9 s), then the button.
    expect(await page.locator('.wj-openNames').innerText()).toContain('Priya')
    await expect
      .poll(() => page.locator('.wj-open').evaluate((e) => getComputedStyle(e).opacity), { timeout: 5_000 })
      .toBe('1')
    // The cover's words wait under the film.
    expect(await page.locator('.wj-cover-in').evaluate((e) => getComputedStyle(e).visibility)).toBe('hidden')
    expect(await page.locator('.wj-film').evaluate((e: HTMLVideoElement) => e.paused)).toBe(true)
    expect(await page.locator('.wj-plate .wj-shut').count()).toBe(1)
    const started = Date.now()
    await page.locator('.wj-open').click()
    await page.waitForSelector('.wj-opening', { state: 'detached', timeout: 5_000 })
    const film = await page
      .locator('.wj-film')
      .evaluate((e: HTMLVideoElement) => ({ paused: e.paused, muted: e.muted, rate: e.playbackRate }))
    expect(film).toEqual({ paused: false, muted: true, rate: 1 })
    expect(await locked(page)).toBe(true)
    // The names are written over the film from 5.2 s, and scrolling unlocks then.
    await page.waitForSelector('.wj-stage.wj-opened', { timeout: 30_000 })
    expect(Date.now() - started).toBeGreaterThan(5_000)
    expect(await locked(page)).toBe(false)
    // At 6 s the film fades (0.6 s) onto the same picture, the open window, and is removed with the curtains.
    await page.waitForSelector('.wj-film', { state: 'detached', timeout: 30_000 })
    expect(Date.now() - started).toBeGreaterThan(6_000)
    expect(await page.locator('.wj-plate .wj-shut').count()).toBe(0)
    await page.waitForFunction(() => document.documentElement.classList.contains('wj-set'))
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    for (const sel of ['.wj-cover-in .wj-names', '.wj-hosts', '.wj-tagline', '.wj-date'])
      await expect
        .poll(() =>
          page.locator(sel).evaluate((e) => {
            const s = getComputedStyle(e)
            return `${s.visibility} ${s.opacity} ${s.clipPath}`
          }),
        )
        .toBe('visible 1 none')
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('a second tap plays the film 2.5 times faster', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('wj-locked'))
    const started = Date.now()
    await page.locator('.wj-open').click()
    await page.waitForTimeout(400)
    await page.locator('.wj-stage').click({ position: { x: 195, y: 300 } })
    expect(await page.locator('.wj-film').evaluate((e: HTMLVideoElement) => e.playbackRate)).toBe(2.5)
    await page.waitForSelector('.wj-film', { state: 'detached', timeout: 30_000 })
    expect(Date.now() - started).toBeLessThan(5_000)
    expect(await locked(page)).toBe(false)
    await page.context().close()
  }, 60_000)

  it('a film that cannot play gives way to the kit’s own opening: the two halves of the curtain draw apart', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({}, SAMPLE, async (p) => {
      await p.route('**/opening.mp4', (route) => route.abort())
    })
    await page.waitForFunction(() => document.documentElement.classList.contains('wj-locked'))
    const started = Date.now()
    await page.locator('.wj-open').click()
    await page.waitForSelector('.wj-film', { state: 'detached', timeout: 10_000 })
    expect(await locked(page)).toBe(true)
    // Each half gathers to its own side (to 0.27 of its width over 3 s).
    const width = () =>
      page
        .locator('.wj-plate .wj-shut i')
        .first()
        .evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a)
    await expect.poll(width, { timeout: 5_000 }).toBeLessThan(0.9)
    // The names write in 2.4 s into it.
    await page.waitForSelector('.wj-stage.wj-opened', { timeout: 15_000 })
    expect(Date.now() - started).toBeGreaterThan(2_300)
    expect(await locked(page)).toBe(false)
    await page.waitForSelector('.wj-plate .wj-shut', { state: 'detached', timeout: 10_000 })
    await page.waitForFunction(() => document.documentElement.classList.contains('wj-set'))
    expect(await page.locator('.wj-cover-in .wj-names').isVisible()).toBe(true)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('a few jasmine flowers fall slowly across the cover, each in its own time, for as long as the page is open', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone()
    await open(page)
    const flowers = await page.evaluate(() =>
      [...document.querySelectorAll('.wj-drift img')].map((img) =>
        img.getAnimations().map((a) => {
          const t = a.effect!.getComputedTiming()
          const frames = (a.effect as KeyframeEffect).getKeyframes()
          return {
            ms: t.duration,
            delay: t.delay,
            forever: t.iterations === Infinity,
            at: frames.map((f) => `${f.offset}:${f.transform ?? f.opacity}`).join(' '),
          }
        }),
      ),
    )
    expect(flowers).toHaveLength(10)
    expect(flowers.map((f) => f[0]!.ms)).toEqual([
      17000, 21000, 19000, 23000, 18000, 25000, 20000, 22000, 19000, 24000,
    ])
    expect(flowers.map((f) => f[0]!.delay)).toEqual([
      0, -9000, -4000, -14000, -11000, -19000, -16000, -7000, -2000, -12000,
    ])
    for (const [fall, show] of flowers) {
      expect(fall!.forever && show!.forever).toBe(true)
      expect(fall!.at).toBe(
        '0:none 0.25:translate(18px, 28cqh) rotate(80deg) 0.5:translate(-14px, 56cqh) rotate(170deg) 0.75:translate(20px, 84cqh) rotate(250deg) 1:translate(0px, 112cqh) rotate(350deg)',
      )
      expect(show!.at).toBe('0:0 0.06:1 0.92:1 1:0')
    }
    // They really move down the picture.
    const y = () =>
      page
        .locator('.wj-drift img')
        .nth(1)
        .evaluate((e) => e.getBoundingClientRect().top)
    const first = await y()
    await page.waitForTimeout(700)
    expect(await y()).not.toBe(first)
    await page.context().close()
  }, 60_000)

  it('opens the photo window’s curtains when it comes into view, drops the garlands, and rolls the medallions in from alternate sides', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await open(page)
    // The window's curtains are closed until it comes into view, then gather to the sides.
    const half = () =>
      page
        .locator('.wj-win .wj-shut i')
        .first()
        .evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a)
    expect(await page.locator('.wj-win .wj-shut.wj-drawn').count()).toBe(0)
    expect(await half()).toBe(1)
    await toTop(page, '.wj-win', 0.3)
    await expect.poll(half, { timeout: 10_000 }).toBeCloseTo(0.27, 2)
    // The medallions wait at their own side, turned, then roll in.
    const side = (n: number) =>
      page
        .locator('.wj-medal')
        .nth(n)
        .evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).e)
    expect(await side(3)).toBe(190)
    expect(await side(4)).toBe(-190)
    await toTop(page, '.wj-functions', 0.1)
    await expect.poll(() => stands(page, '.wj-functions .wj-leaves'), { timeout: 10_000 }).toMatch(REST)
    await toTop(page, '.wj-fn:last-of-type', 0.5)
    for (const n of [3, 4])
      await expect
        .poll(
          () =>
            page
              .locator('.wj-medal')
              .nth(n)
              .evaluate((e) => `${getComputedStyle(e).opacity} ${getComputedStyle(e).transform}`),
          { timeout: 10_000 },
        )
        .toMatch(REST)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('at the end the curtains close again, and then the names appear on them', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await open(page)
    const half = () =>
      page
        .locator('.wj-last .wj-shut i')
        .first()
        .evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a)
    const bye = () => page.locator('.wj-bye').evaluate((e) => getComputedStyle(e).opacity)
    expect(await half()).toBeCloseTo(0.27, 2)
    expect(await bye()).toBe('0')
    await toTop(page, '.wj-last', 0.2)
    const started = Date.now()
    await expect.poll(half, { timeout: 10_000 }).toBe(1)
    expect(Date.now() - started).toBeGreaterThan(2_000)
    await expect.poll(bye, { timeout: 10_000 }).toBe('1')
    expect(Date.now() - started).toBeGreaterThan(3_400)
    expect(await page.locator('.wj-closeNames').isVisible()).toBe(true)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('no garland lies over a heading at 360 to 430 px, with five functions, long names and Malayalam', async (ctx) => {
    if (!browser) return ctx.skip()
    for (const [sample, width] of [
      [SAMPLE, 390],
      ['long-names.json', 360],
      ['malayalam.json', 430],
    ] as const) {
      const { page } = await phone({ viewport: { width, height: 844 }, reducedMotion: 'reduce' }, sample)
      const clear = await page.evaluate(() =>
        [...document.querySelectorAll('.wj-green')].every((room) => {
          const leaves = room.querySelector('.wj-leaves')!.getBoundingClientRect()
          const range = document.createRange()
          range.selectNodeContents(room.querySelector('h2')!)
          return [...range.getClientRects()].every((r) => r.top >= leaves.bottom - 4)
        }),
      )
      expect(clear, sample).toBe(true)
      // On the cover the line above the names starts under the garland of the picture (its leaves end 13% down).
      const hosts = await page.evaluate(() => {
        const plate = document.querySelector('.wj-plate')!.getBoundingClientRect()
        const first = document.querySelector('.wj-cover-in')!.firstElementChild!.getBoundingClientRect()
        return first.top - (plate.top + plate.height * 0.13)
      })
      expect(hosts, sample).toBeGreaterThan(0)
      expect(await sideways(page)).toBe(0)
      await page.context().close()
    }
  }, 90_000)

  it('in Mist the art turns to cool blue and the couple’s own photos keep their colours', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' }, SAMPLE + '&palette=mist')
    const filter = (sel: string) =>
      page
        .locator(sel)
        .first()
        .evaluate((e) => getComputedStyle(e).filter)
    for (const sel of ['.wj-still', '.wj-rim', '.wj-roses', '.wj-leaves', '.wj-win .wj-shut i'])
      expect(await filter(sel), sel).toContain('hue-rotate(92deg) saturate(0.45)')
    for (const sel of ['.wj-win > img', '.wj-carved', '.wj-carved .wj-pic', '.wj-reel img'])
      expect(await filter(sel), sel).not.toContain('hue-rotate')
    expect(
      await page
        .locator('.wj-green')
        .first()
        .evaluate((e) => getComputedStyle(e).backgroundColor),
    ).toBe('rgb(43, 68, 99)')
    await page.context().close()
  }, 60_000)

  it('once the reply is saved the kit’s card takes the form’s place', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await open(page)
    await page.route('**/_rsvp', (route) =>
      route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) }),
    )
    await toTop(page, '#rsvp', 0)
    await page.locator('#wj-name').fill('Asha')
    await page.evaluate(() => {
      for (const r of document.querySelectorAll<HTMLInputElement>('.wj-pick input[value="coming"]')) {
        r.checked = true
        r.dispatchEvent(new Event('input', { bubbles: true }))
        r.dispatchEvent(new Event('change', { bubbles: true }))
      }
    })
    // The kit's stepper, on the field the reply is read from.
    await page.getByRole('button', { name: 'One more' }).click()
    expect(await page.locator('.wj-step input').inputValue()).toBe('2')
    await page.getByRole('button', { name: 'Send reply' }).click()
    await page.waitForSelector('.wj-done:not([hidden])', { state: 'attached', timeout: 15_000 })
    expect(await page.locator('.wj-done h3').textContent()).toBe('Thank you')
    expect(await page.locator('.wj-doneText').textContent()).toBe('We can’t wait to see you.')
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('counts down every second', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.wj-hms').isVisible()).toBe(true)
    const cells = page.locator('.wj-countdown .wj-n')
    expect(await cells.count()).toBe(4)
    const seconds = cells.last()
    const first = await seconds.innerText()
    await expect.poll(() => seconds.innerText(), { timeout: 5_000 }).not.toBe(first)
    await page.context().close()
  }, 60_000)

  it('with less motion: no opening, nothing hidden, nothing moves', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.wj-opening').count()).toBe(0)
    expect(await page.locator('.wj-film').count()).toBe(0)
    expect(await page.locator('.wj-plate .wj-shut').count()).toBe(0)
    expect(await locked(page)).toBe(false)
    expect(await has(page, 'wj-set')).toBe(false)
    for (const sel of [
      '.wj-cover-in .wj-names',
      '.wj-hosts',
      '.wj-win > img',
      '.wj-leaves',
      '.wj-roses',
      '.wj-carved',
      '.wj-medal',
      '.wj-card',
      '.wj-sheet',
      '.wj-form',
      '.wj-bye',
      '.wj-closing .wj-names',
    ])
      expect(
        await page
          .locator(sel)
          .first()
          .evaluate((e) => {
            const s = getComputedStyle(e)
            return `${s.visibility} ${s.opacity} ${s.transform}`
          }),
        sel,
      ).toBe('visible 1 none')
    // The photo window stands open, the last curtains stand closed with the names on them, and no flower falls.
    expect(await page.locator('.wj-win .wj-shut.wj-drawn').count()).toBe(1)
    expect(
      await page
        .locator('.wj-last .wj-shut i')
        .first()
        .evaluate((e) => getComputedStyle(e).transform),
    ).toBe('none')
    expect(
      await page.evaluate(() =>
        [...document.querySelectorAll('.wj-drift img')].reduce((n, e) => n + e.getAnimations().length, 0),
      ),
    ).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('shrinks very long names until the cover, the opening and the last curtains hold them, with no sideways scroll', async (ctx) => {
    if (!browser) return ctx.skip()
    for (const width of [360, 430]) {
      const { page } = await phone({ viewport: { width, height: 800 } }, 'long-names.json')
      await page.waitForFunction(() => document.documentElement.classList.contains('wj-locked'))
      const fits = (sel: string) =>
        page.locator(sel).evaluate((e) => {
          const box = e.getBoundingClientRect()
          const words = [...e.querySelectorAll('span')].map((s) => s.getBoundingClientRect())
          return {
            size: parseFloat(getComputedStyle(e).fontSize),
            inside: words.every((w) => w.left >= -1 && w.right <= window.innerWidth + 1),
            wide: e.scrollWidth <= e.clientWidth + 1,
            top: box.top,
            bottom: box.bottom,
          }
        })
      const first = await fits('.wj-openNames')
      expect(first.size).toBeLessThan(110)
      expect(first.inside).toBe(true)
      // The names end above the button.
      const button = (await page.locator('.wj-open').boundingBox())!
      expect(first.bottom).toBeLessThanOrEqual(button.y)
      await open(page, width / 2)
      const names = await fits('.wj-cover-in .wj-names')
      expect(names.size).toBeLessThan(104)
      expect(names.inside && names.wide).toBe(true)
      // The cover's words stay inside their place in the window: under the garland, above the garden's roses.
      const room = await page.evaluate(() => {
        const plate = document.querySelector('.wj-plate')!.getBoundingClientRect()
        const kids = [...document.querySelector('.wj-cover-in')!.children].map((e) =>
          e.getBoundingClientRect(),
        )
        return {
          top: Math.min(...kids.map((k) => k.top)) - (plate.top + plate.height * 0.13),
          bottom: plate.top + plate.height * 0.7 - Math.max(...kids.map((k) => k.bottom)),
        }
      })
      expect(room.top).toBeGreaterThan(0)
      expect(room.bottom).toBeGreaterThan(0)
      const last = await fits('.wj-closeNames')
      expect(last.inside && last.wide).toBe(true)
      expect(await sideways(page)).toBe(0)
      await page.context().close()
    }
  }, 120_000)

  it('without JavaScript: no opening, and the names, the functions and the reply form are there', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ javaScriptEnabled: false })
    expect(await page.locator('.wj-opening').isVisible()).toBe(false)
    expect(await page.locator('.wj-film').isVisible()).toBe(false)
    expect(await page.locator('.wj-plate .wj-shut').isVisible()).toBe(false)
    expect(await page.locator('.wj-cover-in .wj-names').isVisible()).toBe(true)
    expect(await page.locator('.wj-fn').count()).toBe(5)
    expect(await page.locator('.wj-big').isVisible()).toBe(true)
    expect(await page.locator('.wj-hms').isVisible()).toBe(false)
    expect(await page.locator('.wj-closeNames').isVisible()).toBe(true)
    expect(await page.locator('form[data-rsvp] button[type=submit]').isVisible()).toBe(true)
    expect(await sideways(page)).toBe(0)
    await page.context().close()
  }, 60_000)
})
