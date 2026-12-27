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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'bordeaux')
const SAMPLE = 'wedding-5-functions.json'

/** The page as the page server draws it with a Google Maps key (the local preview has none). */
function withMapsKey(content: EventContent) {
  return renderEventPage({
    bundle: buildBundle(dir),
    content: { ...content, look: { ...content.look, templateId: 'bordeaux', introAnimation: 'none' } },
    runtime: {
      eventId: 'evt_preview',
      pageUrl: 'http://localhost/',
      rsvpUrl: '/_rsvp',
      showBadge: true,
      now: new Date(),
      assetBase: '/_t/bordeaux@1.1.0',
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

describe('Bordeaux (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const html = renderLocal(bundle, content, { origin: 'http://localhost' })

  it('opens with the owner’s film behind its sealed still, playing only the seconds the kit names', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain('src="/_t/bordeaux@1.1.0/assets/opening.mp4"')
    expect(film).toContain('data-cut="0.28 4.16"')
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain('<img class="bx-still" src="/_t/bordeaux@1.1.0/assets/opening.webp"')
    expect(html).toContain('<p class="bx-tip bx-cap">Tap on<br>the envelope</p>')
    expect(html).toContain('aria-label="Open the invitation"')
    // The kit's envelope carries a drawn rose, not initials.
    expect(html).not.toContain('data-at=')
  })

  it('writes the first screen as the kit does: the line above, the names around “&”, day / month / year', () => {
    expect(html).toContain('>Wedding invitation</p>')
    expect(html).toMatch(/<span>Priya<\/span><span class="bx-amp">&amp;<\/span><span>Rahul<\/span>/)
    expect(html).toContain('14<b>/</b>February<b>/</b>2027')
    expect(html).toContain('Scroll down')
  })

  it('names the occasion above the names', () => {
    const engagement = renderLocal(bundle, loadSample('engagement.json'), { origin: 'http://localhost' })
    expect(engagement).toContain('>Engagement invitation</p>')
    const anniversary = renderLocal(bundle, loadSample('anniversary.json'), { origin: 'http://localhost' })
    expect(anniversary).toContain('>Anniversary invitation</p>')
  })

  it('shows the day large as DD · MM · YY with its weekday and the first time of that day', () => {
    expect(html).toContain('<p class="bx-day bx-cap bx-rv">Sunday</p>')
    expect(html).toContain('14<i>·</i>02<i>·</i>27')
    expect(html).toContain('<p class="bx-time bx-cap bx-rv">10:30 am</p>')
  })

  it('shows each venue once with View on map, and every function in the schedule, left then right', () => {
    const venues = new Set(content.functions.map((fn) => fn.venueName))
    expect(html.match(/class="bx-venue /g) ?? []).toHaveLength(venues.size)
    expect(html.match(/>View on map</g) ?? []).toHaveLength(venues.size)
    expect(html).toContain('https://www.google.com/maps/')
    const rows = html.match(/<li class="bx-ev bx-[lr]"/g) ?? []
    expect(rows).toHaveLength(content.functions.length)
    expect(rows[0]).toContain('bx-l')
    expect(rows[1]).toContain('bx-r')
    for (const fn of content.functions) expect(html).toContain(`id="${fn.id}"`)
    expect(html).toContain(`style="--bx-n:${content.functions.length}"`)
    // The kit's three icons, in turn.
    expect(html).toContain('assets/icon1.webp')
    expect(html).toContain('assets/icon2.webp')
    expect(html).toContain('assets/icon3.webp')
  })

  it('says “The venue” when there is one place, as the kit does', () => {
    const one = renderLocal(bundle, loadSample('birthday.json'), { origin: 'http://localhost' })
    expect(one).toContain('<p class="bx-lab bx-cap bx-rv">The venue</p>')
  })

  it('writes each function’s dress code over the four colours and the gown rail; no dress code, no page', () => {
    expect(html).toContain('<p class="bx-para bx-cap bx-rv">Haldi: Yellow</p>')
    expect(html).toContain('assets/gowns.webp')
    expect(html.match(/<div class="bx-sw"[^>]*>(<span><\/span>){4}<\/div>/)).not.toBeNull()
    const bare = renderLocal(
      bundle,
      { ...content, functions: content.functions.map(({ dressCode: _dressCode, ...fn }) => fn) },
      { origin: 'http://localhost' },
    )
    expect(bare).not.toContain('data-part="dress-code"')
    expect(bare).not.toContain('assets/gowns.webp')
  })

  it('hangs the next page’s fabric over each page: satin before satin, petals before petals', () => {
    // Names → welcome (satin) → date and venue (petals) → schedule (satin) → dress code (petals) → guest form (petals)
    const edges = [...html.matchAll(/<div class="bx-edge is-(\w+)"/g)].map((m) => m[1])
    expect(edges.slice(0, 5)).toEqual(['satin', 'petals', 'satin', 'petals', 'petals'])
    expect(edges.at(-1)).toBe('end')
    // Without the story the names lead straight into the petals.
    const noStory = renderLocal(
      bundle,
      { ...content, story: { ...content.story!, text: '' } },
      { origin: 'http://localhost' },
    )
    expect(noStory).not.toContain('id="story"')
    expect([...noStory.matchAll(/<div class="bx-edge is-(\w+)"/g)][0]?.[1]).toBe('petals')
  })

  it('draws no countdown and no photos: the kit’s page has neither', () => {
    expect(html).not.toContain('data-countdown-clock')
    expect(html).not.toContain('id="album"')
    expect(html).not.toContain('/_m/')
    expect(bundle.manifest.photoSpots).toMatchObject({ cover: false, story: false, gallery: 0 })
  })

  it('offers the couple both switches', () => {
    expect(bundle.manifest.options).toEqual(['liveMap', 'dressColours'])
  })

  it('live map off or missing: no map, only View on map, as the kit has it', () => {
    expect(withMapsKey(content)).not.toContain('<iframe')
    const off = withMapsKey(switched(content, { liveMap: false }))
    expect(off).not.toContain('<iframe')
    expect(off).not.toContain('class="bx-map')
    expect(off).toBe(withMapsKey(content))
  })

  it('live map on: a Google map for each venue once, above its View on map', () => {
    const on = withMapsKey(switched(content, { liveMap: true }))
    const venues = new Set(content.functions.map((fn) => fn.venueName))
    const maps = on.match(/<div class="bx-map bx-rv"><iframe[^>]*>/g) ?? []
    expect(maps).toHaveLength(venues.size)
    for (const map of maps) {
      expect(map).toContain('src="https://www.google.com/maps/embed/v1/place?key=test-key&amp;q=')
      expect(map).toContain('loading="lazy"')
      expect(map).toMatch(/title="Map to [^"]+"/)
    }
    expect(on.match(/>View on map</g) ?? []).toHaveLength(venues.size)
    expect(on).toMatch(/<\/iframe><\/div>\s*<a class="bx-pill bx-cap bx-rv"/)
    // Three functions at one place share one map.
    const onePlace = withMapsKey(
      switched(
        { ...content, functions: content.functions.map((fn) => ({ ...fn, venueName: 'Rosewood Hall' })) },
        {
          liveMap: true,
        },
      ),
    )
    expect(onePlace.match(/<iframe/g) ?? []).toHaveLength(1)
  })

  it('dress colours on or missing: the four circles; off: none, and the gown rail stays', () => {
    const circles = /<div class="bx-sw"/
    expect(html).toMatch(circles)
    const on = renderLocal(bundle, switched(content, { dressColours: true }), { origin: 'http://localhost' })
    expect(on).toMatch(circles)
    const off = renderLocal(bundle, switched(content, { dressColours: false }), {
      origin: 'http://localhost',
    })
    expect(off).not.toMatch(circles)
    expect(off).toContain('data-part="dress-code"')
    expect(off).toContain('assets/gowns.webp')
    expect(off).toContain('Haldi: Yellow')
  })

  it('keeps the reply form the renderer expects, with a reply for each function and the kit’s words', () => {
    expect(html).toMatch(/<form[^>]*data-rsvp/)
    for (const fn of content.functions) expect(html).toContain(`name="fn-${fn.id}"`)
    expect(html).toContain('Please confirm by 31.01.2027')
    expect(html).toContain('Your first and last name:')
    expect(html).toContain('I will be there')
    expect(html).toContain('I can’t come')
    expect(html).toContain('href="https://linksmyevent.com/privacy"')
    expect(html).toContain('type="submit">Send</button>')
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

async function phone(options: BrowserContextOptions = {}, hash = ''): Promise<Page> {
  const context = await browser!.newContext({ viewport: { width: 390, height: 844 }, ...options })
  const page = await context.newPage()
  await page.goto(base + hash, { waitUntil: 'load' })
  return page
}

const visibility = (page: Page) => page.locator('main.page').evaluate((el) => getComputedStyle(el).visibility)

/** Tap the envelope and wait for the opening film to finish (about four seconds, as in the owner's kit). */
async function openInvitation(page: Page) {
  await page.getByRole('button', { name: 'Open the invitation' }).click()
  await page.waitForSelector('#bx-opening.is-gone', { state: 'attached', timeout: 15_000 })
}

/** Bring a part of the page to the top of the screen, the way a guest scrolls to it. */
async function scrollTo(page: Page, selector: string) {
  await page.evaluate((s) => {
    const el = document.querySelector(s)!
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY })
  }, selector)
}

describe('Bordeaux in a browser', () => {
  it('hides the page behind the sealed still until the guest taps it, then plays the film to its end', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    expect(await visibility(page)).toBe('hidden')
    expect(await page.evaluate(() => document.documentElement.classList.contains('bx-locked'))).toBe(true)
    const started = Date.now()
    await openInvitation(page)
    // The kit plays 0.28 s to 4.16 s and fades from 0.35 s before the end over 0.9 s: a little over four seconds.
    expect(Date.now() - started).toBeGreaterThan(3_000)
    expect(await visibility(page)).toBe('visible')
    expect(await page.evaluate(() => document.documentElement.classList.contains('bx-locked'))).toBe(false)
    // The names have arrived.
    await expect
      .poll(() => page.locator('.bx-names').evaluate((el) => getComputedStyle(el).opacity), {
        timeout: 5_000,
      })
      .toBe('1')
    await page.context().close()
  }, 40_000)

  it('brings each line in as it reaches the screen, and draws the schedule down its line', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    const heading = page.locator('#schedule h2')
    expect(await heading.evaluate((el) => getComputedStyle(el).opacity)).toBe('0')
    await scrollTo(page, '#schedule')
    await expect
      .poll(() => heading.evaluate((el) => getComputedStyle(el).opacity), { timeout: 5_000 })
      .toBe('1')
    const first = page.locator('.bx-ev .bx-card').first()
    await expect
      .poll(() => first.evaluate((el) => getComputedStyle(el).opacity), { timeout: 8_000 })
      .toBe('1')
    await page.context().close()
  }, 40_000)

  it('has the guest form in the page: a tick fills its square, and the reply is sent', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    await scrollTo(page, '#rsvp')
    await page.locator('#bx-name').fill('Anu Thomas')
    const ticks = page.locator('.bx-tick')
    const count = await ticks.count()
    // "I will be there" for every function.
    for (let i = 0; i < count; i += 2) await ticks.nth(i).click()
    expect(await page.locator('.bx-tick input:checked').count()).toBe(count / 2)
    const filled = await ticks
      .first()
      .locator('.bx-box')
      .evaluate((el) => getComputedStyle(el, '::after').transform)
    expect(filled).toBe('matrix(1, 0, 0, 1, 0, 0)')
    await page.getByRole('button', { name: 'Send', exact: true }).click()
    await expect
      .poll(() => page.locator('[data-rsvp-status]').textContent(), { timeout: 10_000 })
      .toContain('Thank you')
    await page.context().close()
  }, 40_000)

  it('goes to the guest form after the opening when the link ends in #rsvp', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({}, '#rsvp')
    await openInvitation(page)
    await expect
      .poll(() => page.locator('#rsvp').evaluate((el) => Math.abs(el.getBoundingClientRect().top)), {
        timeout: 5_000,
      })
      .toBeLessThan(4)
    await page.context().close()
  }, 40_000)

  it('skips the opening with reduced motion, and nothing waits unseen', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('#bx-opening').isVisible()).toBe(false)
    expect(await visibility(page)).toBe('visible')
    const unseen = await page.evaluate(
      () =>
        [
          ...document.querySelectorAll<HTMLElement>('.bx-rv, .bx-card, .bx-dot, .bx-line, .bx-sw span'),
        ].filter(
          (el) =>
            getComputedStyle(el).opacity === '0' ||
            getComputedStyle(el).transform === 'matrix(0, 0, 0, 0, 0, 0)',
        ).length,
    )
    expect(unseen).toBe(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.context().close()
  }, 40_000)

  it('live map on: the map’s frame is on screen in the column and nothing scrolls sideways', async (ctx) => {
    if (!browser) return ctx.skip()
    const content = loadSample(SAMPLE)
    const html = withMapsKey(switched(content, { liveMap: true }))
    const context = await browser.newContext({
      viewport: { width: 393, height: 852 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    // The page with a Maps key, served in place of the preview's own (its files still come from the preview).
    await page.route('**/render?**', (route) => route.fulfill({ contentType: 'text/html', body: html }))
    await page.route('https://www.google.com/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '' }),
    )
    await page.goto(base, { waitUntil: 'load' })
    const map = page.locator('.bx-map').first()
    await scrollTo(page, '.bx-map')
    expect(await map.isVisible()).toBe(true)
    const box = (await map.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(393)
    expect(Math.round((box.width / box.height) * 100)).toBe(133)
    const frame = (await map.locator('iframe').boundingBox())!
    expect(frame.width).toBeGreaterThan(box.width - 4)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(393)
    await context.close()
  }, 40_000)

  it('shows the page and the guest form without JavaScript', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ javaScriptEnabled: false })
    expect(await page.locator('#bx-opening').isVisible()).toBe(false)
    expect(await visibility(page)).toBe('visible')
    expect(await page.locator('.bx-names').evaluate((el) => getComputedStyle(el).opacity)).toBe('1')
    const name = page.locator('#bx-name')
    await name.scrollIntoViewIfNeeded()
    expect(await name.isVisible()).toBe(true)
    await page.context().close()
  }, 40_000)
})
