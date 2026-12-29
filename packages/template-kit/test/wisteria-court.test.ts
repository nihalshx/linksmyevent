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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'wisteria-court')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/wisteria-court@1.0.0/assets'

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
  [...html.matchAll(/<div class="wc-m"><img src="[^"]*\/fn-(\w+)\.webp"/g)].map((m) => m[1])
/** The big pieces of the page, from top to bottom. */
const pieces = (html: string) =>
  [
    ...html.matchAll(
      /<(?:section|div) class="(?:wc-sec )?wc-(stage|invite|countdown|story|functions|venue|dress|reply|photos|live|links|know|wishbox|closing)\b/g,
    ),
  ].map((m) => m[1])
const places = (html: string) =>
  [...html.matchAll(/<div class="wc-place">.*?<\/div>\s*<\/div>/gs)].map((m) => m[0])

describe('Wisteria Court (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, options: Partial<Parameters<typeof renderLocal>[2]> = {}) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...options })
  const html = draw(content)

  it('opens on the owner’s film, behind the names and "Open invitation"', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain(`poster="${ASSETS}/film-start.webp"`)
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain('<div class="wc-opening" data-part="envelope">')
    expect(html).toContain('<p class="wc-kicker">The wedding of</p>')
    expect(html).toContain(
      '<p class="wc-names wc-openNames" aria-hidden="true"><span>Priya</span> <span class="wc-amp">&amp;</span> <span>Rahul</span></p>',
    )
    expect(html).toContain('<button class="wc-btn wc-open" type="button">Open invitation</button>')
    expect(draw({ ...content, occasion: 'engagement' })).toContain('The engagement of')
    expect(draw({ ...content, occasion: 'anniversary' })).toContain('The anniversary of')
    // The film and its panel stand on the cover's own stage, as in the kit.
    const stage = html.match(/<section class="wc-stage".*?<\/section>/s)?.[0] ?? ''
    expect(stage).toContain('<video class="wc-film"')
    expect(stage).toContain('class="wc-opening"')
    expect(html).not.toContain('<!--open-->')
  })

  it('leaves the opening out of the couple’s preview', () => {
    const preview = draw(content, { preview: 'page' })
    expect(preview).not.toContain('<video')
    expect(preview).not.toContain('<div class="wc-opening"')
    expect(preview).toContain('<h1 class="wc-names" data-part="names">')
    expect(preview).toContain(`href="${ASSETS}/film-end.webp" fetchpriority="high"`)
    expect(draw(content, { preview: 'opening' })).toContain('<div class="wc-opening" data-part="envelope">')
  })

  it('writes the hosts, the names, the tagline and the date on the painted stage', () => {
    expect(html).toContain(
      `<img class="wc-still" src="${ASSETS}/film-end.webp" alt="" width="1080" height="1920"`,
    )
    expect(html).toContain(
      '<p class="wc-hosts" data-part="above-names">With the blessings of the Menon and Nair families</p>',
    )
    expect(html).toContain(
      '<h1 class="wc-names" data-part="names"><span>Priya</span> <span class="wc-amp">&amp;</span> <span>Rahul</span></h1>',
    )
    expect(html).toContain('<p class="wc-tagline">Two families, one celebration</p>')
    expect(html).toContain('<p class="wc-date" data-part="date">Sunday, 14 February 2027</p>')
    const one = draw({ ...content, people: { primary: 'Anjali' }, cover: {} })
    expect(one).toContain('<h1 class="wc-names" data-part="names"><span>Anjali</span></h1>')
    expect(one).not.toContain('class="wc-hosts"')
    expect(one).not.toContain('class="wc-tagline"')
  })

  it('holds the cover photo in the wreath, and the first letters of the names when there is none', () => {
    expect(html).toMatch(/<div class="wc-wreath"><img class="wc-in" src="[^"]+" srcset="[^"]+"/)
    expect(html).toContain(`<img src="${ASSETS}/wreath.webp" alt="" width="859" height="1104">`)
    const bare = draw({ ...content, cover: {} })
    expect(bare).toContain(
      '<div class="wc-in wc-mono" aria-hidden="true"><span class="wc-i">P</span><span class="wc-and">&amp;</span><span class="wc-i">R</span></div>',
    )
    expect(bare).not.toContain('<img class="wc-in"')
  })

  it('picks each function’s picture from its name, as the kit’s list does; any other name gets the flower', () => {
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
      '<div class="wc-t"><h3>Haldi</h3><p><b>Friday, 12 February</b><br>9:00 am to 12:00 pm</p></div>',
    )
    expect(html).toContain('<h2>The celebrations</h2>')
    const single = draw(named(content, ['Mehendi and Mangala Snanam']))
    expect(single).toContain('<h2>The celebration</h2>')
    // A long name steps down a size.
    expect(single).toContain('<h3 class="wc-long">Mehendi and Mangala Snanam</h3>')
    expect(html).toContain('<div class="wc-way"><svg aria-hidden="true"><path></path></svg>')
  })

  it('writes one block for each place, with its functions, directions and a calendar button for each', () => {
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
    expect(two[0]).toContain('<p class="wc-for">Haldi, Mehendi</p><h3>Menon Family Home</h3>')
    // The same note written on two functions is said once.
    expect(two[0]!.match(/class="wc-notes"/g)).toHaveLength(1)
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

  it('what to wear: only functions with a dress code, and the couple’s switch hides the colour dots', () => {
    const worn = draw({
      ...content,
      functions: content.functions.map((f, i) => ({
        ...f,
        dressCode: i === 0 ? 'Yellows and whites' : undefined,
      })),
    })
    const dress = worn.match(/<section class="wc-sec wc-dress".*?<\/section>/s)?.[0] ?? ''
    expect(dress).toContain('<dt>Haldi</dt><dd>Yellows and whites</dd>')
    expect(dress.match(/<dt>/g)).toHaveLength(1)
    expect(dress).toContain(
      '<div class="wc-dots" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>',
    )
    const hidden = draw(
      switched(
        { ...content, functions: content.functions.map((f) => ({ ...f, dressCode: 'Silks' })) },
        { dressColours: false },
      ),
    )
    expect(hidden).toContain('class="wc-sec wc-dress"')
    expect(hidden).not.toContain('class="wc-dots"')
    const none = draw({
      ...content,
      functions: content.functions.map((f) => ({ ...f, dressCode: undefined })),
    })
    expect(none).not.toContain('id="dress"')
  })

  it('keeps the kit’s order whatever order the couple chose', () => {
    const kit = pieces(html)
    expect(kit.slice(0, 7)).toEqual(['stage', 'invite', 'countdown', 'story', 'functions', 'venue', 'dress'])
    expect(kit.at(-1)).toBe('closing')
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
    ])
    // Nothing is left over, and the strip under the page comes last.
    expect(mixed).not.toContain('<!--wc:')
    expect(mixed.indexOf('class="wc-made"')).toBeGreaterThan(mixed.indexOf('</main>'))
  })

  it('keeps the story’s own line breaks, and leaves the frame out when there is no photo', () => {
    const story = draw({
      ...content,
      story: { heading: 'Our story', text: 'We met at a wedding.\n\nHe offered me jalebi.' },
    })
    expect(story).toContain('<p class="wc-text">We met at a wedding.\n\nHe offered me jalebi.</p>')
    expect(story).not.toContain('class="wc-photo"')
    expect(html).toMatch(/<div class="wc-photo"><img src="[^"]+" srcset="[^"]+"/)
    const { story: _story, ...without } = content
    expect(draw(without)).not.toContain('id="story"')
  })

  it('lays the photos in the kit’s reel, and ships none of the kit’s sample photos', () => {
    const prints = [
      ...html.matchAll(/<button type="button" aria-label="Open photo (\d+)"><img src="[^"]+" srcset=/g),
    ]
    expect(prints).toHaveLength(content.album.photos.length)
    expect(html).toContain('<div class="wc-reel" tabindex="0" aria-label="Photos">')
    for (const name of ['ph1', 'ph2', 'ph3', 'ph4'])
      expect(Object.keys(bundle.assets)).not.toContain(`assets/${name}.webp`)
    // The painted opening's pictures are not needed: the film opens the page.
    for (const name of ['drapes', 'garden', 'swans', 'cover'])
      expect(Object.keys(bundle.assets)).not.toContain(`assets/${name}.webp`)
  })

  it('keeps the reply form the renderer expects, in the kit’s words, with the wishes before the closing', () => {
    expect(html).toContain('<form class="wc-form" data-rsvp')
    expect(html).toContain('<h2>Will you join us?</h2>')
    expect(html).toContain('name="fn-fn_haldi0001" value="coming" data-fn="fn_haldi0001"')
    expect(html).toContain('data-when-coming')
    expect(html).toContain('data-stepper')
    expect(html).toContain('data-turnstile')
    expect(html).toContain('data-rsvp-status')
    expect(html).toContain('<button class="wc-btn wc-send" type="submit">Send reply</button>')
    expect(html).toContain('<div class="wc-done" tabindex="-1" hidden><h3>Thank you</h3>')
    expect(html).toMatch(/<div class="wc-sec wc-wishbox"><section id="lme-wishes"/)
    const kit = pieces(html)
    expect(kit.indexOf('wishbox')).toBe(kit.indexOf('closing') - 1)
    expect(kit.indexOf('wishbox')).toBeGreaterThan(kit.indexOf('know'))
  })

  it('counts down to the day, and the countdown is gone after it', () => {
    expect(html).toMatch(/class="wc-sec wc-countdown" id="countdown"[^>]*data-wc-clock="[^"]+"/)
    expect(html).toContain('<h2>Counting the days</h2>')
    expect(html).toMatch(/<div><b>\d+<\/b><span>Days<\/span><\/div><div hidden><b>00<\/b><span>Hours<\/span>/)
    expect(draw(content, { now: new Date('2027-03-01T06:00:00Z') })).not.toContain('id="countdown"')
  })

  it('offers the kit’s two colour sets and its two other letterings', () => {
    expect(bundle.manifest.palettes.map((p) => p.id)).toEqual(['rose', 'sage'])
    expect(html).not.toMatch(/<html[^>]*data-wc-(fonts|colours)/)
    expect(draw(content, { palette: 'sage' })).toMatch(/<html[^>]*data-wc-colours="sage" style=/)
    expect(draw({ ...content, look: { ...content.look, fonts: 'easy' } })).toContain(
      'data-wc-fonts="elders" style=',
    )
    expect(draw({ ...content, look: { ...content.look, fonts: 'modern' } })).toContain(
      'data-wc-fonts="modern" style=',
    )
  })

  it('closes with the names between the flowers, and leaves out the kit’s closing line', () => {
    const closing = html.match(/<section class="wc-sec wc-closing wc-dressed".*?<\/section>/s)?.[0] ?? ''
    expect(closing).toContain('<h2>With love</h2>')
    expect(closing).toContain(
      '<p class="wc-names wc-closeNames"><span>Priya</span> <span class="wc-amp">&amp;</span> <span>Rahul</span></p>',
    )
    expect(closing.match(/class="wc-corner"/g)).toHaveLength(2)
    expect(closing).toContain(`src="${ASSETS}/path.webp"`)
    expect(closing).not.toContain('wc-lede')
  })

  it('escapes the couple’s words everywhere, marks included', () => {
    const sly = draw({
      ...content,
      people: { primary: '<!--wc:bye-->', secondary: '<b>x</b>' },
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
const locked = (page: Page) => has(page, 'wc-locked')
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
/** Past the opening the quick way: the tap, then a second tap that plays the film 2.5 times faster. */
async function open(page: Page) {
  await page.waitForFunction(() => document.documentElement.classList.contains('wc-locked'))
  await page.locator('.wc-open').click()
  await page.waitForTimeout(400)
  await page.locator('.wc-stage').click({ position: { x: 195, y: 700 } })
  await page.waitForFunction(() => document.documentElement.classList.contains('wc-set'), null, {
    timeout: 30_000,
  })
}

describe('Wisteria Court in a browser', () => {
  it('waits behind the drapes, plays the film on the tap, writes the names at 5.6 s and lifts the film away', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('wc-locked'))
    expect(await page.locator('.wc-openNames').innerText()).toContain('Priya')
    // The cover's words wait under the film, and the floating buttons wait too.
    expect(await page.locator('.wc-cover-in').evaluate((e) => getComputedStyle(e).visibility)).toBe('hidden')
    expect(await page.locator('.wc-film').evaluate((e: HTMLVideoElement) => e.paused)).toBe(true)
    const started = Date.now()
    await page.locator('.wc-open').click()
    await page.waitForSelector('.wc-opening', { state: 'detached', timeout: 5_000 })
    const film = await page
      .locator('.wc-film')
      .evaluate((e: HTMLVideoElement) => ({ paused: e.paused, muted: e.muted, rate: e.playbackRate }))
    expect(film).toEqual({ paused: false, muted: true, rate: 1 })
    expect(await locked(page)).toBe(true)
    // The names are written over the film from 5.6 s, and scrolling unlocks then.
    await page.waitForSelector('.wc-stage.wc-opened', { timeout: 30_000 })
    expect(Date.now() - started).toBeGreaterThan(5_400)
    expect(await locked(page)).toBe(false)
    expect(await page.locator('.wc-film').count()).toBe(1)
    // At 8 s the film lifts away onto the same picture.
    await page.waitForSelector('.wc-film', { state: 'detached', timeout: 30_000 })
    expect(Date.now() - started).toBeGreaterThan(7_800)
    await page.waitForFunction(() => document.documentElement.classList.contains('wc-set'))
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    for (const sel of ['.wc-cover-in .wc-names', '.wc-hosts', '.wc-tagline', '.wc-date'])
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
    await page.waitForFunction(() => document.documentElement.classList.contains('wc-locked'))
    const started = Date.now()
    await page.locator('.wc-open').click()
    await page.waitForTimeout(400)
    await page.locator('.wc-stage').click({ position: { x: 195, y: 700 } })
    expect(await page.locator('.wc-film').evaluate((e: HTMLVideoElement) => e.playbackRate)).toBe(2.5)
    await page.waitForSelector('.wc-film', { state: 'detached', timeout: 30_000 })
    expect(Date.now() - started).toBeLessThan(6_500)
    expect(await locked(page)).toBe(false)
    await page.context().close()
  }, 60_000)

  it('a film that cannot play falls back to the cover, as the kit does', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({}, SAMPLE, async (p) => {
      await p.route('**/opening.mp4', (route) => route.abort())
    })
    await page.waitForFunction(() => document.documentElement.classList.contains('wc-locked'))
    await page.locator('.wc-open').click()
    await page.waitForSelector('.wc-film', { state: 'detached', timeout: 10_000 })
    expect(await locked(page)).toBe(false)
    await page.waitForFunction(() => document.documentElement.classList.contains('wc-set'))
    expect(await page.locator('.wc-cover-in .wc-names').isVisible()).toBe(true)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('keeps the water moving on the painted stage and lets petals fall', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone()
    await open(page)
    // The WebGL picture is drawn at the stage's size; without WebGL the kit's plain picture stays.
    const scene = page.locator('.wc-scene')
    if (await scene.count()) {
      expect(await scene.evaluate((c: HTMLCanvasElement) => c.width)).toBeGreaterThan(300)
      const ink = () =>
        page.locator('.wc-petals').evaluate((c: HTMLCanvasElement) => {
          const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
          for (let i = 3; i < d.length; i += 4) if (d[i]) return true
          return false
        })
      await expect.poll(ink, { timeout: 15_000 }).toBe(true)
    }
    expect(await page.locator('.wc-still').isVisible()).toBe(true)
    await page.context().close()
  }, 60_000)

  it('draws the vine between the functions as the guest scrolls, and the pictures pop in', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await open(page)
    const offset = () =>
      page.locator('.wc-way path').evaluate((e) => parseFloat(getComputedStyle(e).strokeDashoffset))
    expect(await page.locator('.wc-way path').getAttribute('d')).toMatch(/^M[\d.]+ [\d.]+C/)
    const before = await offset()
    expect(before).toBeGreaterThan(100)
    await page.evaluate(() => {
      const way = document.querySelector('.wc-way')!
      window.scrollTo(0, way.getBoundingClientRect().bottom + window.scrollY - 200)
    })
    await expect.poll(offset, { timeout: 10_000 }).toBeLessThan(before * 0.2)
    await expect
      .poll(
        () =>
          page
            .locator('.wc-fn .wc-m img')
            .last()
            .evaluate((e) => getComputedStyle(e).transform),
        {
          timeout: 10_000,
        },
      )
      .toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/)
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
    await page.locator('#wc-name').fill('Asha')
    const coming = page.locator('.wc-pick input[value="coming"]')
    for (let i = 0; i < (await coming.count()); i++) await coming.nth(i).check({ force: true })
    // The kit's stepper, on the field the reply is read from.
    await page.getByRole('button', { name: 'One more' }).click()
    expect(await page.locator('.wc-step input').inputValue()).toBe('2')
    await page.getByRole('button', { name: 'Send reply' }).click()
    await page.waitForSelector('.wc-done:not([hidden])', { state: 'attached', timeout: 15_000 })
    expect(await page.locator('.wc-done h3').textContent()).toBe('Thank you')
    expect(await page.locator('.wc-doneText').textContent()).toBe('We can’t wait to see you.')
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('counts down every second', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    const cells = page.locator('.wc-clock > div')
    expect(await cells.count()).toBe(4)
    for (let i = 0; i < 4; i++) expect(await cells.nth(i).isVisible()).toBe(true)
    const seconds = page.locator('.wc-clock b').last()
    const first = await seconds.innerText()
    await expect.poll(() => seconds.innerText(), { timeout: 5_000 }).not.toBe(first)
    await page.context().close()
  }, 60_000)

  it('with less motion: no opening, nothing hidden, nothing moves', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.wc-opening').count()).toBe(0)
    expect(await page.locator('.wc-film').count()).toBe(0)
    expect(await page.locator('.wc-scene').count()).toBe(0)
    expect(await page.locator('.wc-petals').count()).toBe(0)
    expect(await locked(page)).toBe(false)
    expect(await has(page, 'wc-move')).toBe(false)
    for (const sel of [
      '.wc-cover-in .wc-names',
      '.wc-hosts',
      '.wc-wreath',
      '.wc-fn .wc-m img',
      '.wc-place',
      '.wc-form',
      '.wc-closing .wc-names',
    ])
      expect(
        await page
          .locator(sel)
          .first()
          .evaluate((e) => {
            const s = getComputedStyle(e)
            return `${s.visibility} ${s.opacity} ${s.transform}`
          }),
      ).toBe('visible 1 none')
    // The vine is simply there.
    expect(await page.locator('.wc-way path').getAttribute('d')).toMatch(/^M/)
    expect(await page.locator('.wc-way path').evaluate((e) => getComputedStyle(e).strokeDasharray)).toBe(
      'none',
    )
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('shrinks very long names until the cover and the opening hold them, with no sideways scroll', async (ctx) => {
    if (!browser) return ctx.skip()
    for (const width of [360, 430]) {
      const { page } = await phone({ viewport: { width, height: 800 } }, 'long-names.json')
      await page.waitForFunction(() => document.documentElement.classList.contains('wc-locked'))
      const fits = (sel: string) =>
        page.locator(sel).evaluate((e) => {
          const box = e.getBoundingClientRect()
          const words = [...e.querySelectorAll('span')].map((s) => s.getBoundingClientRect())
          return {
            size: parseFloat(getComputedStyle(e).fontSize),
            inside: words.every((w) => w.left >= -1 && w.right <= window.innerWidth + 1),
            wide: e.scrollWidth <= e.clientWidth + 1,
            height: box.height,
          }
        })
      const plate = await fits('.wc-openNames')
      expect(plate.size).toBeLessThan(76)
      expect(plate.inside && plate.wide).toBe(true)
      expect(plate.height).toBeLessThanOrEqual(800 * 0.4 + 1)
      await page.locator('.wc-open').click()
      await page.waitForTimeout(400)
      await page.locator('.wc-stage').click({ position: { x: width / 2, y: 700 } })
      await page.waitForFunction(() => document.documentElement.classList.contains('wc-set'), null, {
        timeout: 30_000,
      })
      const names = await fits('.wc-cover-in .wc-names')
      expect(names.size).toBeLessThan(84)
      expect(names.inside && names.wide).toBe(true)
      expect(await sideways(page)).toBe(0)
      await page.context().close()
    }
  }, 120_000)

  it('without JavaScript: no opening, and the names, the functions and the reply form are there', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ javaScriptEnabled: false })
    expect(await page.locator('.wc-opening').isVisible()).toBe(false)
    expect(await page.locator('.wc-film').isVisible()).toBe(false)
    expect(await page.locator('.wc-cover-in .wc-names').isVisible()).toBe(true)
    expect(await page.locator('.wc-fn').count()).toBe(5)
    expect(await page.locator('.wc-clock > div:visible').count()).toBe(1)
    expect(await page.locator('form[data-rsvp] button[type=submit]').isVisible()).toBe(true)
    await page.context().close()
  }, 60_000)
})
