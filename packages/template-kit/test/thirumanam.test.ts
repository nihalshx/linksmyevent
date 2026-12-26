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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'thirumanam')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/thirumanam@1.0.1/assets'
const LOCAL = { origin: 'http://localhost' }

/** The page as the page server draws it with a Google Maps key (the local preview has none). */
function withMapsKey(content: EventContent) {
  return renderEventPage({
    bundle: buildBundle(dir),
    content: {
      ...content,
      look: { ...content.look, templateId: 'thirumanam', introAnimation: 'none' },
    },
    runtime: {
      eventId: 'evt_preview',
      pageUrl: 'http://localhost/',
      rsvpUrl: '/_rsvp',
      showBadge: true,
      now: new Date('2026-12-25T06:00:00Z'),
      assetBase: '/_t/thirumanam@1.0.1',
      runtimeBase: '/_lme',
      icsBase: '/_ics/evt_preview',
      reportUrl: 'https://linksmyevent.com/report',
      mediaUrl: (ref, w) => `/_m/evt_preview/${ref.id}/${w}.webp`,
      mapsEmbedKey: 'test-key',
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
const ornaments = (html: string) =>
  [...html.matchAll(/class="tm-art" src="[^"]*\/([a-z]+)\.webp"/g)].map((m) => m[1])
const rooms = (html: string) => [...html.matchAll(/class="tm-room tm-(\w+)/g)].map((m) => m[1])
/** What stands on the seams, from the top of the page to the bottom. */
const rides = (html: string) =>
  [...html.matchAll(/src="[^"]*\/(car-1|elephant|car-2)\.webp"/g)].map((m) => m[1])

describe('Thirumanam (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  // Before the day, whatever today is.
  const html = renderLocal(bundle, content, { ...LOCAL, now: new Date('2027-02-01T06:00:00Z') })

  it('opens with the owner’s film of the temple doors, playing only the seconds the kit names', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain('data-cut="0 7.75"')
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(film).toContain('preload="auto"')
    expect(html).toContain(`<img class="tm-still" src="${ASSETS}/opening.webp"`)
    expect(html).toContain('<p class="tm-tip">Tap to open the doors</p>')
    expect(html).toContain('aria-label="Open the invitation"')
    expect(html).toContain('data-part="envelope"')
  })

  it('puts no initials on the doors: the kit has none', () => {
    const opening = html.match(/<div class="tm-opening".*?<\/div>/s)?.[0] ?? ''
    expect(opening.replace(/<[^>]+>/g, '').trim()).toBe('Tap to open the doors')
  })

  it('writes the names in the sky, and the tagline on the carpet inside the temple', () => {
    expect(html).toContain('data-part="above-names">With the blessings of the Menon and Nair families</p>')
    expect(html).toContain(
      '<span class="tm-w tm-nm">Priya</span><i class="tm-w">weds</i><span class="tm-w tm-nm">Rahul</span>',
    )
    expect(html).toContain('data-part="date">14 February 2027, Kochi</p>')
    expect(html).toContain('data-part="tagline"><b>Two families, one celebration</b></p>')
    expect(html).toMatch(/<div class="tm-arch tm-w">.*?<div class="tm-pic"><img[^>]*>/s)
    expect(html.match(/<div class="tm-pic"><img[^>]*>/)?.[0]).toContain(`/${content.cover.photo!.id}/`)
  })

  it('says “weds” only at a wedding, and holds one name alone', () => {
    const engagement = renderLocal(bundle, loadSample('engagement.json'), LOCAL)
    expect(engagement).toContain('<i class="tm-w">&amp;</i>')
    expect(engagement).toContain('<h2 class="tm-w">The<br>engagement</h2>')
    const anniversary = renderLocal(bundle, loadSample('anniversary.json'), LOCAL)
    expect(anniversary).toContain('<h2 class="tm-w">The<br>anniversary</h2>')
    const { secondary: _secondary, ...people } = content.people
    const one = renderLocal(bundle, { ...content, people }, LOCAL)
    expect(one).toContain('<span class="tm-w tm-nm">Priya</span></h1>')
    expect(one).toContain('<p class="tm-bye tm-w">Priya</p>')
  })

  it('walks through the kit’s rooms in the kit’s order, with the cars and the elephant on the seams', () => {
    expect(rooms(html)).toEqual(['green', 'lilac', 'lime'])
    expect(rides(html)).toEqual(['car-1', 'elephant', 'car-2'])
    const at = (s: string) => {
      const i = html.indexOf(s)
      expect(i, s).toBeGreaterThan(-1)
      return i
    }
    const order = [
      'id="cover"',
      'class="tm-hello"',
      'id="functions"',
      'id="story"',
      'id="album"',
      'id="rsvp"',
      'id="livestream"',
      'id="tm-night"',
      'id="countdown"',
      'id="lme-wishes"',
      'id="footer"',
      'class="tm-lit"',
      'class="tm-made"',
    ].map(at)
    expect(order).toEqual([...order].sort((a, b) => a - b))
    // The markers that sort the pieces never reach the guest.
    expect(html).not.toContain('<!--tm:')
    expect(html).not.toContain('<!--/tm-->')
  })

  it('leaves out an empty room, and the elephant still comes', () => {
    const { story: _story, ...rest } = content
    const none = renderLocal(
      bundle,
      { ...rest, album: { ...content.album, photos: [] } } as EventContent,
      LOCAL,
    )
    expect(rooms(none)).toEqual(['green', 'lime'])
    expect(rides(none)).toEqual(['elephant', 'car-2'])
  })

  it('carries the second film, the elephant’s, over its painting', () => {
    expect(html).toMatch(
      new RegExp(
        `<canvas id="tm-ele" width="720" height="960" data-film="${ASSETS}/elephant\\.mp4" aria-hidden="true">`,
      ),
    )
    expect(html).toContain('alt="A temple elephant in gold, under a silk parasol"')
    expect(Object.keys(bundle.assets).filter((a) => a.endsWith('.mp4'))).toHaveLength(2)
  })

  it('hangs a gold card for each celebration with its details', () => {
    const cards = [...html.matchAll(/<article class="tm-card tm-swing" id="([^"]+)">/g)].map((m) => m[1])
    expect(cards).toEqual(content.functions.map((fn) => fn.id))
    expect(html).toContain('<h3>Haldi</h3>')
    expect(html).toContain('<p class="tm-day">Friday, 12 February</p>')
    expect(html).toContain('<p>9:00 am to 12:00 pm</p>')
    // No end time: "onwards", as the kit writes it.
    expect(html).toContain('<p>4:00 pm onwards</p>')
    expect(html).toContain('<b>Menon House</b><br>14 Temple Road, Tripunithura, Kochi')
    expect(html).toContain('<b>Dress code</b><br>Yellow')
    expect(html.match(/<\/svg>Directions<\/a>/g) ?? []).toHaveLength(content.functions.length)
    expect(html.match(/<\/svg>Add to calendar<\/a>/g) ?? []).toHaveLength(content.functions.length)
    expect(html).toContain('href="/_ics/evt_preview/fn_haldi0001.ics" download')
  })

  it('picks the ornament from the celebration’s name, as the kit’s list does', () => {
    const pick = (...names: string[]) => ornaments(renderLocal(bundle, named(content, names), LOCAL))
    expect(pick('Nichayam', 'Mehendi', 'Sangeet', 'Muhurtham', 'Reception')).toEqual([
      'kalasam',
      'jasmine',
      'nadaswaram',
      'lamp',
      'lotus',
    ])
    expect(pick('நிச்சயதார்த்தம்', 'മെഹന്തി', 'संगीत', 'திருமணம்', 'റിസപ്ഷൻ')).toEqual([
      'kalasam',
      'jasmine',
      'nadaswaram',
      'lamp',
      'lotus',
    ])
    // Any other name takes the next ornament that is free.
    expect(pick('Wedding', 'Breakfast', 'Farewell')).toEqual(['lamp', 'bell', 'lotus'])
  })

  it('frames the story photo in carved wood, and shows six photos at most', () => {
    expect(bundle.manifest.photoSpots).toMatchObject({ cover: true, story: true, gallery: 6 })
    expect(html).toContain('<h2 class="tm-w">How it started</h2>')
    expect(html.match(/<div class="tm-win"><img[^>]*>/)?.[0]).toContain(`/${content.story!.photo!.id}/`)
    expect(html).toContain(`src="${ASSETS}/frame.webp"`)
    const photo = content.album.photos[0]!
    const photos = Array.from({ length: 9 }, (_, i) => ({ ...photo, id: `med_many${i}` }))
    const many = renderLocal(bundle, { ...content, album: { ...content.album, photos } }, LOCAL)
    expect(many.match(/<figure><img/g) ?? []).toHaveLength(6)
  })

  it('draws no empty frame when there are no photos', () => {
    const none = renderLocal(bundle, loadSample('no-photos.json'), LOCAL)
    expect(none).toContain('id="story"')
    for (const s of ['class="tm-arch', 'class="tm-photo', 'id="album"', '/_m/']) expect(none).not.toContain(s)
  })

  it('keeps the reply form the renderer expects, in the kit’s words', () => {
    expect(html).toContain('<h2 class="tm-w">Will you<br>be there?</h2>')
    expect(html).toContain('Please tell us by 31 January.')
    expect(html).toMatch(/<form[^>]*data-rsvp/)
    for (const fn of content.functions) expect(html).toContain(`name="fn-${fn.id}"`)
    expect(html.match(/<span>Can’t come<\/span>/g) ?? []).toHaveLength(content.functions.length)
    expect(html).toContain('How many people, with you')
    expect(html).toContain('<input type="radio" name="food" value="Jain"><span>Jain</span>')
    expect(html).toContain('A note for us')
    expect(html).toContain('href="https://linksmyevent.com/privacy"')
    expect(html).toContain('data-turnstile')
    expect(html).toContain('type="submit">Send reply</button>')
    expect(html).toContain('<p class="tm-done" role="status" tabindex="-1" hidden></p>')
  })

  it('counts the days in the night room, and stops after the day', () => {
    expect(html).toContain('<h2 class="tm-w">Days to go</h2>')
    expect(html).toContain('data-tm-clock="2027-02-14T05:00:00.000Z"')
    expect(html).toContain('<b data-k="days">13</b><span>days</span>')
    const after = renderLocal(bundle, content, { ...LOCAL, now: new Date('2027-02-20T06:00:00Z') })
    expect(after).not.toContain('id="countdown"')
    expect(after).toContain('id="tm-night"')
  })

  it('ends with the names, the tower lit at night, the badge and the report link', () => {
    expect(html).toContain('<p class="tm-bye tm-w">Priya <i>&amp;</i> Rahul</p>')
    expect(html).toContain('alt="The temple tower lit up at night"')
    expect(html).toContain('Made with Linksmyevent')
    expect(html).toContain('Report this page')
    const plain = renderLocal(bundle, content, { ...LOCAL, showBadge: false })
    expect(plain).not.toContain('Made with Linksmyevent')
    expect(plain).toContain('Report this page')
  })

  it('offers the live map switch only; off or missing, the page is as drawn', () => {
    expect(bundle.manifest.options).toEqual(['liveMap'])
    const off = withMapsKey(switched(content, { liveMap: false }))
    expect(off).not.toContain('<iframe')
    expect(off).toBe(withMapsKey(content))
  })

  it('live map on: a Google map under each card, and Directions stays', () => {
    const on = withMapsKey(switched(content, { liveMap: true }))
    const maps = on.match(/<div class="tm-map"><iframe[^>]*>/g) ?? []
    expect(maps).toHaveLength(content.functions.length)
    for (const map of maps) {
      expect(map).toContain('src="https://www.google.com/maps/embed/v1/place?key=test-key&amp;q=')
      expect(map).toContain('loading="lazy"')
      expect(map).toMatch(/title="Map: [^"]+"/)
    }
    expect(on.match(/<\/svg>Directions<\/a>/g) ?? []).toHaveLength(content.functions.length)
  })

  it('ships none of the kit’s sample photos', () => {
    expect(Object.keys(bundle.assets).filter((a) => /couple|photo/.test(a))).toEqual([])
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

async function phone(options: BrowserContextOptions = {}, url = base): Promise<Page> {
  const context = await browser!.newContext({ viewport: { width: 390, height: 844 }, ...options })
  const page = await context.newPage()
  await page.goto(url, { waitUntil: 'load' })
  return page
}

const visibility = (page: Page) => page.locator('#tm-page').evaluate((el) => getComputedStyle(el).visibility)
const opacity = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).opacity)

/** Tap the doors and wait for the opening film to finish (about eight seconds, as in the owner's kit). */
async function openInvitation(page: Page) {
  await page.getByRole('button', { name: 'Open the invitation' }).click()
  await page.waitForSelector('#tm-opening.is-gone', { state: 'attached', timeout: 45_000 })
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

/** Something is painted on this canvas (the lanterns are drawn there). */
const painted = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) => {
    const cv = el as HTMLCanvasElement
    const data = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data
    for (let i = 3; i < data.length; i += 4) if (data[i]! > 200) return true
    return false
  })

describe('Thirumanam in a browser', () => {
  it('hides the page behind the doors until the tap, plays the whole film, then brings in the names', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    expect(await visibility(page)).toBe('hidden')
    expect(await page.evaluate(() => document.documentElement.classList.contains('tm-locked'))).toBe(true)
    const started = Date.now()
    await openInvitation(page)
    // The kit plays 0 s to 7.75 s and fades out over the last frames.
    expect(Date.now() - started).toBeGreaterThan(7_300)
    expect(await visibility(page)).toBe('visible')
    expect(await page.evaluate(() => document.documentElement.classList.contains('tm-locked'))).toBe(false)
    await expect.poll(() => opacity(page, '.tm-nm'), { timeout: 10_000 }).toBe('1')
    await expect.poll(() => painted(page, '#tm-near'), { timeout: 10_000 }).toBe(true)
    await page.context().close()
  }, 90_000)

  it('walks in through the doorway: the tower goes, the hall and the words on the carpet come', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({}, `${base}#rsvp`)
    await openInvitation(page)
    // A reminder link lands on the reply after the opening.
    await expect
      .poll(() => page.locator('#rsvp').evaluate((el) => Math.abs(el.getBoundingClientRect().top)), {
        timeout: 5_000,
      })
      .toBeLessThan(4)
    await page.evaluate(() => {
      const gate = document.querySelector<HTMLElement>('.tm-gate')!
      window.scrollTo({ top: gate.offsetHeight - window.innerHeight })
    })
    await expect.poll(() => opacity(page, '.tm-welcome'), { timeout: 5_000 }).toBe('1')
    expect(await page.locator('.tm-tower').evaluate((el) => getComputedStyle(el).visibility)).toBe('hidden')
    expect(await page.locator('.tm-hall').evaluate((el) => getComputedStyle(el).visibility)).toBe('visible')
    // The gold plates are cut to the size of their cards.
    expect(await page.locator('.tm-card .tm-plate path').count()).toBeGreaterThan(5)
    await page.context().close()
  }, 90_000)

  it('plays the elephant’s film over its painting while the elephant is on screen', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    const webgl = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl'))
    if (!webgl) return ctx.skip()
    await openInvitation(page)
    await scrollTo(page, '.tm-tusker', -200)
    await page.waitForSelector('#tm-ele[data-playing="true"]', { state: 'attached', timeout: 30_000 })
    expect(await page.locator('.tm-tusker img').evaluate((el) => getComputedStyle(el).visibility)).toBe(
      'hidden',
    )
    await page.context().close()
  }, 90_000)

  it('fades straight to the page when the film cannot play, and keeps the painted elephant', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await context.newPage()
    await page.route('**/*.mp4', (route) => route.abort())
    await page.goto(base, { waitUntil: 'load' })
    await openInvitation(page)
    expect(await visibility(page)).toBe('visible')
    await scrollTo(page, '.tm-tusker', -200)
    expect(await page.locator('.tm-tusker img').evaluate((el) => getComputedStyle(el).visibility)).toBe(
      'visible',
    )
    await context.close()
  }, 60_000)

  it('skips the opening with reduced motion, and nothing waits unseen', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('#tm-opening').isVisible()).toBe(false)
    expect(await visibility(page)).toBe('visible')
    const unseen = await page.evaluate(
      () =>
        [...document.querySelectorAll('.tm-w')].filter((el) => getComputedStyle(el).opacity === '0').length,
    )
    expect(unseen).toBe(0)
    expect(await page.locator('#tm-ele').count()).toBe(0)
    await expect.poll(() => painted(page, '#tm-near'), { timeout: 10_000 }).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.context().close()
  }, 40_000)

  it('counts down every second, and says thank you in the form’s place once a reply is sent', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    const sec = page.locator('.tm-count b[data-k="sec"]')
    if ((await sec.count()) > 0) {
      const before = await sec.textContent()
      await expect.poll(() => sec.textContent(), { timeout: 5_000 }).not.toBe(before)
    }
    await scrollTo(page, '#rsvp')
    await page.locator('#tm-name').fill('Anu Thomas')
    const coming = page.locator('.tm-pick input[value="coming"]')
    const count = await coming.count()
    for (let i = 0; i < count; i++) await coming.nth(i).check()
    await page.getByRole('button', { name: 'One more' }).click()
    expect(await page.locator('input[name="guestCount"]').inputValue()).toBe('2')
    // The number never makes its row taller than the kit's 52 px, in any font.
    expect((await page.locator('.tm-step input').boundingBox())!.height).toBe(52)
    await page.getByRole('button', { name: 'Send reply' }).click()
    await page.waitForSelector('.tm-done:not([hidden])', { timeout: 10_000 })
    expect(await page.locator('.tm-done').textContent()).toBe('Thank you, Anu Thomas.')
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    await page.context().close()
  }, 40_000)

  it('shrinks very long names until the cover holds them', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' }, base.replace(SAMPLE, 'long-names.json'))
    const fits = () =>
      page.evaluate(() => {
        const box = document.querySelector<HTMLElement>('.tm-names')!
        const stage = document.querySelector<HTMLElement>('.tm-stage')!
        const names = [...document.querySelectorAll<HTMLElement>('.tm-nm')]
        return (
          box.offsetTop + box.offsetHeight <= stage.clientHeight * 0.7 + 1 &&
          names.every((n) => n.scrollWidth <= n.clientWidth + 1)
        )
      })
    await expect.poll(fits, { timeout: 8_000 }).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.context().close()
  }, 40_000)

  it('plays the elephant’s film on the website’s sample page too, which is boxed in as a stranger', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await context.newPage()
    // As the page server sends it: the page in a sandbox, its files readable by any address.
    await page.route('**/render?**', async (route) => {
      const response = await route.fetch({ maxRetries: 3 })
      await route.fulfill({
        response,
        headers: { ...response.headers(), 'content-security-policy': 'sandbox allow-scripts allow-forms' },
      })
    })
    await page.route(/\/(_t|_lme)\//, async (route) => {
      const response = await route.fetch({ maxRetries: 3 })
      await route.fulfill({
        response,
        headers: { ...response.headers(), 'access-control-allow-origin': '*' },
      })
    })
    await page.goto(base, { waitUntil: 'load' })
    const webgl = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl'))
    if (!webgl) return ctx.skip()
    expect(await page.evaluate(() => self.origin)).toBe('null')
    await openInvitation(page)
    await scrollTo(page, '.tm-tusker', -200)
    await page.waitForSelector('#tm-ele[data-playing="true"]', { state: 'attached', timeout: 30_000 })
    await context.close()
  }, 90_000)

  it('keeps a very long tagline on the carpet, and every word of a long function name whole', async (ctx) => {
    if (!browser) return ctx.skip()
    const content = loadSample(SAMPLE)
    const tagline =
      'Two cups of filter coffee, one very big family, and a promise to be home before the rice is cold, every single day of our lives together, always, in Madurai'
    const html = renderLocal(
      buildBundle(dir),
      {
        ...named(content, ['Nichayathartham and betrothal ceremony of the two families']),
        cover: { ...content.cover, tagline },
      },
      LOCAL,
    )
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    await page.route('**/render?**', (route) => route.fulfill({ contentType: 'text/html', body: html }))
    await page.goto(base, { waitUntil: 'load' })
    await expect
      .poll(
        () => page.locator('.tm-welcome').evaluate((el) => (el as HTMLElement).offsetHeight / innerHeight),
        { timeout: 8_000 },
      )
      .toBeLessThanOrEqual(0.27)
    // The first word stands on one line.
    const lines = () =>
      page
        .locator('.tm-card h3')
        .first()
        .evaluate((el) => {
          const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode() as Text
          const from = text.data.search(/\S/)
          const range = document.createRange()
          range.setStart(text, from)
          range.setEnd(text, text.data.indexOf(' ', from))
          return range.getClientRects().length
        })
    await expect.poll(lines, { timeout: 8_000 }).toBe(1)
    await context.close()
  }, 40_000)

  it('live map on: the map is in the column and nothing scrolls sideways', async (ctx) => {
    if (!browser) return ctx.skip()
    const html = withMapsKey(switched(loadSample(SAMPLE), { liveMap: true }))
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    // The page with a Maps key, served in place of the preview's own (its files still come from the preview).
    await page.route('**/render?**', (route) => route.fulfill({ contentType: 'text/html', body: html }))
    await page.route('https://www.google.com/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '' }),
    )
    await page.goto(base, { waitUntil: 'load' })
    await scrollTo(page, '.tm-map')
    const box = (await page.locator('.tm-map iframe').first().boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(390)
    expect(Math.round(box.height)).toBe(230)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await context.close()
  }, 40_000)

  it('shows the names, the words on the carpet, the cards and the reply form without JavaScript', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ javaScriptEnabled: false })
    expect(await page.locator('#tm-opening').isVisible()).toBe(false)
    expect(await visibility(page)).toBe('visible')
    for (const s of ['.tm-nm', '.tm-carpet', '.tm-card h3', '#tm-name', '.tm-made a'])
      expect(await page.locator(s).first().isVisible(), s).toBe(true)
    await page.context().close()
  }, 40_000)
})
