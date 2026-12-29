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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'velvet-hour')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/velvet-hour@1.0.0/assets'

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
/** The picture each function gets, in order. */
const pictures = (html: string) =>
  [...html.matchAll(/<div class="vh-stub"><i class="vh-k-(\w+)" style="--m:url\([^)]*\/fn-\1\.webp\)"/g)].map(
    (m) => m[1],
  )
/** The big pieces of the page, from top to bottom. */
const pieces = (html: string) =>
  [
    ...html.matchAll(
      /<(?:section|div|footer) class="(?:vh-sec )?vh-(stage|machine|invite|countdown|story|functions|venue|dress|reply|photos|live|links|know|wishbox|closing|made)\b/g,
    ),
  ].map((m) => m[1])
const places = (html: string) =>
  [...html.matchAll(/<div class="vh-card">.*?<\/div>\s*<\/div>/gs)].map((m) => m[0])

describe('Velvet Hour (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, options: Partial<Parameters<typeof renderLocal>[2]> = {}) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...options })
  const html = draw(content)
  const section = (name: string, from = html) =>
    from.match(new RegExp(`<section class="(?:vh-sec )?vh-${name}\\b.*?</section>`, 's'))?.[0] ?? ''

  it('opens on the owner’s film, behind the names and "Open invitation"', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain(`poster="${ASSETS}/film-start.webp"`)
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain(
      '<div class="vh-opening" data-part="envelope"><p class="vh-names vh-openNames" aria-hidden="true"><span>Priya</span> <span class="vh-amp">&amp;</span> <span>Rahul</span></p><button class="vh-btn vh-ghost vh-open" type="button">Open invitation</button></div>',
    )
    // The film and its panel stand on the cover's own stage, as in the kit.
    const stage = section('stage')
    expect(stage).toContain('<video class="vh-film"')
    expect(stage).toContain('class="vh-opening"')
    expect(html).not.toContain('<!--open-->')
    // The film is copied as the kit has it, and the kit's own GSAP files are not shipped.
    expect(Object.keys(bundle.assets)).toContain('assets/opening.mp4')
    expect(Object.keys(bundle.assets).filter((k) => /gsap|ScrollTrigger/i.test(k))).toEqual([])
  })

  it('leaves the opening out of the couple’s preview', () => {
    const preview = draw(content, { preview: 'page' })
    expect(preview).not.toContain('<video')
    expect(preview).not.toContain('<div class="vh-opening"')
    expect(preview).toContain('<h1 class="vh-names" data-part="names">')
    expect(preview).toContain(`href="${ASSETS}/cover.webp" fetchpriority="high"`)
    expect(draw(content, { preview: 'opening' })).toContain('<div class="vh-opening" data-part="envelope">')
  })

  it('writes the hosts, the names, the tagline and the date on the silk', () => {
    expect(html).toContain(
      `<img class="vh-still" src="${ASSETS}/cover.webp" alt="" width="1080" height="1920"`,
    )
    expect(html).toContain('<canvas class="vh-scene" aria-hidden="true"></canvas>')
    expect(html).toContain(
      '<p class="vh-hosts" data-part="above-names">With the blessings of the Menon and Nair families</p>',
    )
    expect(html).toContain(
      '<h1 class="vh-names" data-part="names"><span>Priya</span> <span class="vh-amp">&amp;</span> <span>Rahul</span></h1>',
    )
    expect(html).toContain('<p class="vh-tagline">Two families, one celebration</p>')
    expect(html).toContain('<p class="vh-date" data-part="date">Sunday, 14 February 2027</p>')
    const one = draw({ ...content, people: { primary: 'Anjali' }, cover: {} })
    expect(one).toContain('<h1 class="vh-names" data-part="names"><span>Anjali</span></h1>')
    expect(one).not.toContain('class="vh-hosts"')
    expect(one).not.toContain('class="vh-tagline"')
  })

  it('the machine prints the first four album photos; with fewer, the cover photo; with none, the initials', () => {
    const machine = section('machine')
    expect(machine).toContain('<p class="vh-kicker">We are getting married</p>')
    expect(machine.match(/<div class="vh-grid">(.*?)<\/div>/s)?.[1]?.match(/<img /g)).toHaveLength(4)
    // The machine is drawn twice: its hood lies over the photo, so the photo comes from behind it.
    expect(machine.match(new RegExp(`src="${ASSETS}/machine.webp"`, 'g'))).toHaveLength(2)
    expect(machine).toContain('<b class="vh-lamp"></b>')
    expect(machine).toContain('<i class="vh-flash" aria-hidden="true"></i>')
    // With the four in the machine, the cover photo lies beside the paper card.
    const invite = section('invite')
    expect(invite).toMatch(/<div class="vh-snap"><img src="[^"]+" srcset="[^"]+"/)
    expect(invite).not.toContain('vh-solo')
    expect(invite).toContain('<p>With love, we invite you to our wedding</p>')
    expect(invite).toContain(`<img class="vh-seal" src="${ASSETS}/seal.webp"`)
    expect(invite).toContain(`<img src="${ASSETS}/paper.webp"`)

    const three = draw({ ...content, album: { ...content.album, photos: content.album.photos.slice(0, 3) } })
    expect(section('machine', three)).not.toContain('vh-grid')
    expect(section('machine', three)).toMatch(/<div class="vh-print"><img src="[^"]+" srcset="[^"]+"/)
    expect(section('invite', three)).toContain('vh-solo')
    expect(section('invite', three)).not.toContain('vh-snap')

    const bare = draw({ ...content, cover: {}, album: { ...content.album, photos: [] } })
    expect(section('machine', bare)).toContain(
      '<div class="vh-mono" aria-hidden="true"><span class="vh-i">P</span><span class="vh-and">&amp;</span><span class="vh-i">R</span></div>',
    )
    expect(section('invite', bare)).toContain('vh-solo')

    const engaged = draw({ ...content, occasion: 'engagement' })
    expect(engaged).toContain('<p class="vh-kicker">We are getting engaged</p>')
    expect(engaged).toContain('<p>With love, we invite you to our engagement</p>')
    const years = draw({ ...content, occasion: 'anniversary' })
    expect(years).toContain('<p class="vh-kicker">We are celebrating</p>')
    expect(years).toContain('<p>With love, we invite you to our anniversary</p>')
  })

  it('writes each function as a ticket, its picture picked from its name; any other name gets the rose', () => {
    expect(pictures(html)).toEqual(['haldi', 'mehendi', 'sangeet', 'wedding', 'reception'])
    expect(
      pictures(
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
          ]),
        ),
      ),
    ).toEqual(['mehendi', 'wedding', 'wedding', 'wedding', 'other', 'haldi', 'wedding', 'wedding'])
    // The Malayalam sample's own names find their pictures too.
    expect(pictures(draw(loadSample('malayalam.json')))).toEqual([
      'haldi',
      'mehendi',
      'sangeet',
      'wedding',
      'reception',
    ])
    expect(html).toContain(
      '<div class="vh-info"><h3>Haldi</h3><p><b>Friday, 12 February</b><br>9:00 am to 12:00 pm</p></div>',
    )
    expect(html).toContain('<h2>The celebrations</h2>')
    expect(draw(named(content, ['Mehendi and Mangala Snanam']))).toContain('<h2>The celebration</h2>')
  })

  it('writes one card for each place, the bow on the first, with directions and a calendar button for each function', () => {
    expect(places(html)).toHaveLength(new Set(content.functions.map((f) => f.venueName)).size)
    expect(places(html)[0]).toContain('>Add to calendar</a>')
    expect(html.match(/class="vh-bow"/g)).toHaveLength(1)
    expect(places(html)[0]).toContain(`<img class="vh-bow" src="${ASSETS}/bow.webp"`)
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
    expect(two[0]).toContain('<p class="vh-for">Haldi, Mehendi</p><h3>Menon Family Home</h3>')
    // The same note written on two functions is said once.
    expect(two[0]!.match(/class="vh-notes"/g)).toHaveLength(1)
    expect(two[0]!.match(/>Get directions<\/a>/g)).toHaveLength(1)
    expect(two[0]).toContain('>Add Haldi to calendar</a>')
    expect(two[0]).toContain('>Add Mehendi to calendar</a>')
    expect(two[1]!.match(/to calendar<\/a>/g)).toHaveLength(3)
    expect(two[1]).not.toContain('vh-bow')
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

  it('what to wear: only functions with a dress code, and the couple’s switch hides the colour dots', () => {
    const worn = draw({
      ...content,
      functions: content.functions.map((f, i) => ({
        ...f,
        dressCode: i === 0 ? 'Yellows and whites' : undefined,
      })),
    })
    const dress = section('dress', worn)
    expect(dress).toContain('<dt>Haldi</dt><dd>Yellows and whites</dd>')
    expect(dress.match(/<dt>/g)).toHaveLength(1)
    expect(dress).toContain(
      '<div class="vh-dots" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>',
    )
    const hidden = draw(
      switched(
        { ...content, functions: content.functions.map((f) => ({ ...f, dressCode: 'Silks' })) },
        { dressColours: false },
      ),
    )
    expect(hidden).toContain('class="vh-sec vh-dress"')
    expect(hidden).not.toContain('class="vh-dots"')
    const none = draw({
      ...content,
      functions: content.functions.map((f) => ({ ...f, dressCode: undefined })),
    })
    expect(none).not.toContain('id="dress"')
  })

  it('keeps the kit’s order whatever order the couple chose', () => {
    const kit = pieces(html)
    expect(kit.slice(0, 8)).toEqual([
      'stage',
      'machine',
      'invite',
      'countdown',
      'story',
      'functions',
      'venue',
      'dress',
    ])
    expect(kit.slice(-2)).toEqual(['closing', 'made'])
    expect(kit.indexOf('reply')).toBeLessThan(kit.indexOf('photos'))
    expect(kit.indexOf('photos')).toBeLessThan(kit.indexOf('live'))
    expect(kit.indexOf('live')).toBeLessThan(kit.indexOf('links'))
    expect(kit.indexOf('links')).toBeLessThan(kit.indexOf('know'))
    const mixed = draw(
      ordered(content, ['footer', 'album', 'rsvp', 'functions', 'story', 'countdown', 'cover']),
    )
    expect(pieces(mixed).filter((p) => p !== 'wishbox')).toEqual([
      'stage',
      'machine',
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
    // Nothing is left over, and the strip under the tray lies on the same silk, inside the page.
    expect(mixed).not.toContain('<!--vh:')
    expect(mixed.indexOf('class="vh-made"')).toBeLessThan(mixed.indexOf('</main>'))
  })

  it('the velvet heart holds the story photo; without one the heading sits inside it', () => {
    const story = section('story')
    expect(story).toMatch(/<div class="vh-heart"><img class="vh-pic" src="[^"]+" srcset="[^"]+"/)
    expect(story).toContain(`<img class="vh-velvet" src="${ASSETS}/heart.webp"`)
    expect(story).toMatch(/<div class="vh-words"><h2>[^<]+<\/h2><p class="vh-text">/)
    const plain = draw({
      ...content,
      story: { heading: 'Our story', text: 'We met at a wedding.\n\nHe offered me jalebi.' },
    })
    expect(plain).toContain('<p class="vh-text">We met at a wedding.\n\nHe offered me jalebi.</p>')
    expect(section('story', plain)).toContain(
      '<div class="vh-heart"><h2>Our story</h2><img class="vh-velvet"',
    )
    expect(section('story', plain)).toContain('<div class="vh-words vh-nopic"><p class="vh-text">')
    expect(plain).not.toContain('class="vh-pic"')
    const { story: _story, ...without } = content
    expect(draw(without)).not.toContain('id="story"')
  })

  it('lays the photos on the kit’s film strip, and ships none of the kit’s sample photos', () => {
    const prints = [
      ...html.matchAll(/<button type="button" aria-label="Open photo (\d+)"><img src="[^"]+" srcset=/g),
    ]
    expect(prints).toHaveLength(content.album.photos.length)
    expect(html).toContain('<div class="vh-reel" tabindex="0" aria-label="Photos">')
    for (const name of ['ph1', 'ph2', 'ph3', 'ph4', 'booth1', 'booth2', 'booth3', 'booth4'])
      expect(Object.keys(bundle.assets)).not.toContain(`assets/${name}.webp`)
    // The stage opening's curtain picture is not needed: the film opens the page.
    expect(Object.keys(bundle.assets)).not.toContain('assets/curtain.webp')
    expect(bundle.manifest.photoSpots?.gallery).toBe(12)
  })

  it('keeps the reply form the renderer expects, in the kit’s words, with the wishes before the closing', () => {
    expect(html).toContain('<form class="vh-form" data-rsvp')
    expect(html).toContain('<h2>Will you be there?</h2>')
    expect(html).toContain('name="fn-fn_haldi0001" value="coming" data-fn="fn_haldi0001"')
    expect(html).toContain('data-when-coming')
    expect(html).toContain('data-stepper')
    expect(html).toContain('data-turnstile')
    expect(html).toContain('data-rsvp-status')
    expect(html).toContain('<button class="vh-btn vh-send" type="submit">Send reply</button>')
    expect(html).toContain('<div class="vh-done" tabindex="-1" hidden><h3>Thank you</h3>')
    expect(html).toMatch(/<div class="vh-sec vh-wishbox"><section id="lme-wishes"/)
    const kit = pieces(html)
    expect(kit.indexOf('wishbox')).toBe(kit.indexOf('closing') - 1)
    expect(kit.indexOf('wishbox')).toBeGreaterThan(kit.indexOf('know'))
  })

  it('counts down on the record, and the countdown is gone after the day', () => {
    expect(html).toMatch(/class="vh-sec vh-countdown" id="countdown"[^>]*data-vh-clock="[^"]+"/)
    expect(html).toContain('<h2>Counting down</h2>')
    expect(html).toMatch(
      new RegExp(
        `<div class="vh-disc" role="timer"><img src="${ASSETS}/record.webp"[^>]*><div><b class="vh-n">\\d+</b><span>days</span></div></div>`,
      ),
    )
    expect(html).toContain('<div class="vh-hms" hidden>')
    expect(draw(content, { now: new Date('2027-03-01T06:00:00Z') })).not.toContain('id="countdown"')
  })

  it('offers the kit’s two colour sets and its two other letterings', () => {
    expect(bundle.manifest.palettes.map((p) => p.id)).toEqual(['velvet', 'noir'])
    expect(html).not.toMatch(/<html[^>]*data-vh-(fonts|colours)/)
    expect(draw(content, { palette: 'noir' })).toMatch(/<html[^>]*data-vh-colours="noir" style=/)
    expect(draw({ ...content, look: { ...content.look, fonts: 'easy' } })).toContain(
      'data-vh-fonts="elders" style=',
    )
    expect(draw({ ...content, look: { ...content.look, fonts: 'modern' } })).toContain(
      'data-vh-fonts="modern" style=',
    )
    // No design may use CSS keyframes: the record's turn runs from script.js.
    expect(bundle.files['styles.css']).not.toContain('@keyframes')
  })

  it('closes with the card on the silver tray, and leaves out the kit’s closing line', () => {
    const closing = section('closing')
    expect(closing).toContain(`<div class="vh-tray"><img src="${ASSETS}/tray.webp"`)
    expect(closing).toContain(
      '<div class="vh-note"><p>With love</p><p class="vh-names vh-closeNames"><span>Priya</span> <span class="vh-amp">&amp;</span> <span>Rahul</span></p></div>',
    )
    expect(closing).not.toContain('vh-lede')
  })

  it('escapes the couple’s words everywhere, marks included', () => {
    const sly = draw({
      ...content,
      people: { primary: '<!--vh:bye-->', secondary: '<b>x</b>' },
      story: { heading: '<!--open-->', text: '<script>1</script>' },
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
const locked = (page: Page) => has(page, 'vh-locked')
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
/** Past the opening the quick way: the tap, then a second tap that plays the film 2.5 times faster. */
async function open(page: Page) {
  await page.waitForFunction(() => document.documentElement.classList.contains('vh-locked'))
  await page.locator('.vh-open').click()
  await page.waitForTimeout(400)
  await page.locator('.vh-stage').click({ position: { x: 195, y: 700 } })
  await page.waitForFunction(() => document.documentElement.classList.contains('vh-set'), null, {
    timeout: 30_000,
  })
}

describe('Velvet Hour in a browser', () => {
  it('waits behind the curtain, plays the film on the tap, writes the names at 4.9 s and fades the film at 5.4 s', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('vh-locked'))
    expect(await page.locator('.vh-openNames').innerText()).toContain('Priya')
    // Short names stay on one line on the curtain, as in the kit.
    expect(await page.locator('.vh-openNames').getAttribute('class')).toContain('vh-line')
    // The cover's words wait under the film, and the floating buttons wait too.
    expect(await page.locator('.vh-cover-in').evaluate((e) => getComputedStyle(e).visibility)).toBe('hidden')
    expect(await page.locator('.vh-film').evaluate((e: HTMLVideoElement) => e.paused)).toBe(true)
    // Before the tap the names write themselves and the button comes in (0.4 to 2.5 s).
    await expect
      .poll(() => page.locator('.vh-open').evaluate((e) => getComputedStyle(e).opacity), { timeout: 6_000 })
      .toBe('1')
    const started = Date.now()
    await page.locator('.vh-open').click()
    await page.waitForSelector('.vh-opening', { state: 'detached', timeout: 5_000 })
    const film = await page
      .locator('.vh-film')
      .evaluate((e: HTMLVideoElement) => ({ paused: e.paused, muted: e.muted, rate: e.playbackRate }))
    expect(film).toEqual({ paused: false, muted: true, rate: 1 })
    expect(await locked(page)).toBe(true)
    // The names are written over the film from 4.9 s, and scrolling unlocks then.
    await page.waitForSelector('.vh-stage.vh-opened', { timeout: 30_000 })
    expect(Date.now() - started).toBeGreaterThan(4_700)
    expect(await locked(page)).toBe(false)
    expect(await page.locator('.vh-film').count()).toBe(1)
    // From 5.4 s the film fades (0.6 s) onto the same silk and is removed.
    await page.waitForSelector('.vh-film', { state: 'detached', timeout: 30_000 })
    expect(Date.now() - started).toBeGreaterThan(5_800)
    await page.waitForFunction(() => document.documentElement.classList.contains('vh-set'))
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    for (const sel of ['.vh-cover-in .vh-names', '.vh-hosts', '.vh-tagline', '.vh-date'])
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
    await page.waitForFunction(() => document.documentElement.classList.contains('vh-locked'))
    const started = Date.now()
    await page.locator('.vh-open').click()
    await page.waitForTimeout(400)
    await page.locator('.vh-stage').click({ position: { x: 195, y: 700 } })
    expect(await page.locator('.vh-film').evaluate((e: HTMLVideoElement) => e.playbackRate)).toBe(2.5)
    await page.waitForSelector('.vh-film', { state: 'detached', timeout: 30_000 })
    expect(Date.now() - started).toBeLessThan(5_000)
    expect(await locked(page)).toBe(false)
    await page.context().close()
  }, 60_000)

  it('a film that cannot play falls back to the cover, as the kit does', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({}, SAMPLE, async (p) => {
      await p.route('**/opening.mp4', (route) => route.abort())
    })
    await page.waitForFunction(() => document.documentElement.classList.contains('vh-locked'))
    await page.locator('.vh-open').click()
    await page.waitForSelector('.vh-film', { state: 'detached', timeout: 10_000 })
    expect(await locked(page)).toBe(false)
    await page.waitForFunction(() => document.documentElement.classList.contains('vh-set'))
    expect(await page.locator('.vh-cover-in .vh-names').isVisible()).toBe(true)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('keeps the silk breathing on the cover, and the record turning', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone()
    await open(page)
    // The WebGL picture is drawn at the stage's size; without WebGL the kit's plain picture stays.
    const scene = page.locator('.vh-scene')
    if (await scene.count())
      expect(await scene.evaluate((c: HTMLCanvasElement) => c.width)).toBeGreaterThan(300)
    expect(await page.locator('.vh-still').isVisible()).toBe(true)
    const turn = () => page.locator('.vh-disc img').evaluate((e) => getComputedStyle(e).transform)
    const first = await turn()
    await expect.poll(turn, { timeout: 5_000 }).not.toBe(first)
    await page.context().close()
  }, 60_000)

  it('the photo machine rolls the photo out when it scrolls into view, and the tickets slide in', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await open(page)
    // The print waits inside the machine.
    const y = () =>
      page.locator('.vh-print').evaluate((e) => {
        const box = e.getBoundingClientRect()
        return box.top - e.parentElement!.getBoundingClientRect().top
      })
    const height = await page.locator('.vh-print').evaluate((e) => (e as HTMLElement).offsetHeight)
    expect(await y()).toBeLessThan(-height * 0.95)
    await page.evaluate(() => {
      const booth = document.querySelector('.vh-booth')!
      window.scrollTo(0, booth.getBoundingClientRect().top + window.scrollY - 200)
    })
    // Lamp and flash first (1.5 s), then the photo comes out in jerks: part-way out in the middle of the roll.
    await page.waitForTimeout(3_000)
    const mid = await y()
    expect(mid).toBeGreaterThan(-height * 0.9)
    expect(mid).toBeLessThan(-height * 0.1)
    await expect.poll(y, { timeout: 8_000 }).toBeGreaterThan(-8)
    await page.evaluate(() => {
      const tix = document.querySelector('.vh-tix')!
      window.scrollTo(0, tix.getBoundingClientRect().bottom + window.scrollY - 400)
    })
    await expect
      .poll(
        () =>
          page
            .locator('.vh-tick')
            .last()
            .evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).m41),
        { timeout: 10_000 },
      )
      .toBe(0)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('once the reply is saved the kit’s card takes the form’s place', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await open(page)
    await page.route('**/_rsvp', (route) =>
      route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) }),
    )
    await page.evaluate(() => {
      const el = document.querySelector('#rsvp')!
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY })
    })
    await page.locator('#vh-name').fill('Asha')
    const coming = page.locator('.vh-pick input[value="coming"]')
    for (let i = 0; i < (await coming.count()); i++) await coming.nth(i).check({ force: true })
    // The kit's stepper, on the field the reply is read from.
    await page.getByRole('button', { name: 'One more' }).click()
    expect(await page.locator('.vh-step input').inputValue()).toBe('2')
    await page.getByRole('button', { name: 'Send reply' }).click()
    await page.waitForSelector('.vh-done:not([hidden])', { state: 'attached', timeout: 15_000 })
    expect(await page.locator('.vh-done h3').textContent()).toBe('Thank you')
    expect(await page.locator('.vh-doneText').textContent()).toBe('We can’t wait to see you.')
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('counts down every second', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    const cells = page.locator('.vh-hms > div')
    expect(await cells.count()).toBe(3)
    for (let i = 0; i < 3; i++) expect(await cells.nth(i).isVisible()).toBe(true)
    const seconds = page.locator('.vh-hms b').last()
    const first = await seconds.innerText()
    await expect.poll(() => seconds.innerText(), { timeout: 5_000 }).not.toBe(first)
    await page.context().close()
  }, 60_000)

  it('with less motion: no opening, nothing hidden, nothing moves', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.vh-opening').count()).toBe(0)
    expect(await page.locator('.vh-film').count()).toBe(0)
    expect(await page.locator('.vh-scene').count()).toBe(0)
    expect(await locked(page)).toBe(false)
    expect(await has(page, 'vh-move')).toBe(false)
    for (const sel of [
      '.vh-cover-in .vh-names',
      '.vh-hosts',
      '.vh-print',
      '.vh-letter',
      '.vh-seal',
      '.vh-disc',
      '.vh-disc img',
      '.vh-velvet',
      '.vh-tick',
      '.vh-card',
      '.vh-bow',
      '.vh-form',
      '.vh-tray',
      '.vh-note',
      '.vh-closeNames',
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
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('shrinks very long names until the curtain, the cover, the paper card and the tray card hold them, with no sideways scroll', async (ctx) => {
    if (!browser) return ctx.skip()
    for (const width of [360, 430]) {
      const { page } = await phone({ viewport: { width, height: 800 } }, 'long-names.json')
      await page.waitForFunction(() => document.documentElement.classList.contains('vh-locked'))
      const fits = (sel: string) =>
        page.locator(sel).evaluate((e) => {
          const box = e.getBoundingClientRect()
          const hold = e.parentElement!.getBoundingClientRect()
          const words = [...e.querySelectorAll('span')].map((s) => s.getBoundingClientRect())
          return {
            size: parseFloat(getComputedStyle(e).fontSize),
            inside: words.every((w) => w.left >= hold.left - 1 && w.right <= hold.right + 1),
            wide: e.scrollWidth <= e.clientWidth + 1,
            height: box.height,
          }
        })
      const plate = await fits('.vh-openNames')
      expect(plate.size).toBeLessThan(88)
      expect(plate.inside && plate.wide).toBe(true)
      expect(plate.height).toBeLessThanOrEqual(800 * 0.45 + 1)
      await page.locator('.vh-open').click()
      await page.waitForTimeout(400)
      await page.locator('.vh-stage').click({ position: { x: width / 2, y: 700 } })
      await page.waitForFunction(() => document.documentElement.classList.contains('vh-set'), null, {
        timeout: 30_000,
      })
      const names = await fits('.vh-cover-in .vh-names')
      expect(names.size).toBeLessThan(112)
      expect(names.inside && names.wide).toBe(true)
      // The cover's words stay inside the stage.
      expect(
        await page.locator('.vh-cover-in').evaluate((e) => {
          const hold = e.closest('.vh-stage')!.getBoundingClientRect()
          return [...e.children].every((c) => {
            const b = c.getBoundingClientRect()
            return b.top >= hold.top - 1 && b.bottom <= hold.bottom + 1
          })
        }),
      ).toBe(true)
      for (const sel of ['.vh-cardNames', '.vh-closeNames']) {
        const card = await fits(sel)
        expect(card.inside && card.wide, sel).toBe(true)
      }
      expect(await sideways(page)).toBe(0)
      await page.context().close()
    }
  }, 120_000)

  it('without JavaScript: no opening, and the names, the functions and the reply form are there', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ javaScriptEnabled: false })
    expect(await page.locator('.vh-opening').isVisible()).toBe(false)
    expect(await page.locator('.vh-film').isVisible()).toBe(false)
    expect(await page.locator('.vh-cover-in .vh-names').isVisible()).toBe(true)
    expect(await page.locator('.vh-print').isVisible()).toBe(true)
    expect(await page.locator('.vh-tick').count()).toBe(5)
    expect(await page.locator('.vh-disc b').isVisible()).toBe(true)
    expect(await page.locator('.vh-hms').isVisible()).toBe(false)
    expect(await page.locator('form[data-rsvp] button[type=submit]').isVisible()).toBe(true)
    await page.context().close()
  }, 60_000)
})
