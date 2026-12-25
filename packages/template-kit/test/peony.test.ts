import { join } from 'node:path'
import type { Server } from 'node:http'
import type { Browser, BrowserContextOptions, Page } from 'playwright-core'
import type { EventContent } from '@linksmyevent/content'
import { renderEventPage } from '@linksmyevent/renderer'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildBundle } from '../src/bundle'
import { launchBrowser } from '../src/check/browser'
import { renderLocal } from '../src/local-render'
import { startPreview } from '../src/preview'
import { loadSample } from '../src/samples'

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'peony')
const SAMPLE = 'wedding-5-functions.json'

describe('Peony (markup)', () => {
  const content = loadSample(SAMPLE)
  const html = renderLocal(buildBundle(dir), content, { origin: 'http://localhost' })

  it('opens with the owner’s film behind its sealed still, playing only the seconds the kit names', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain('src="/_t/peony@1.0.1/assets/opening.mp4"')
    expect(film).toContain('data-cut="0.36 4.52"')
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain('<img class="pe-still" src="/_t/peony@1.0.1/assets/opening.webp"')
    expect(html).toContain('Touch the cameo')
    expect(html.match(/aria-label="Open the invitation"/g)).toHaveLength(1)
  })

  it('writes the couple’s names, their photo and the date on the cover card, never the kit’s sample', () => {
    expect(html).toContain('<span class="pe-nm pe-scr">Priya</span>')
    expect(html).toContain('<span class="pe-nm pe-scr">Rahul</span>')
    expect(html).toContain('With the blessings of the Menon and Nair families')
    expect(html).toMatch(/<span aria-hidden="true">14 · 02 · 2027<\/span>/)
    expect(html).toMatch(/<div class="pe-ph"[^>]*><img src="[^"]*med_sample0001/)
    expect(html).not.toMatch(/Émilie|James|photo\.webp/)
  })

  it('puts the day on the date card and offers the main function for the guest’s calendar', () => {
    expect(html).toContain(
      '<p class="pe-d">Sunday</p><p class="pe-n">14</p><p class="pe-m">February 2027</p><p class="pe-t">At 10:30 am</p>',
    )
    expect(html).toContain('Keep this date')
    expect(html).toMatch(/fn_wedding001\.ics/)
    expect(html).toContain('<span data-countdown-days="2027-02-14">')
  })

  it('numbers the kit’s six blocks in the order the couple chose', () => {
    for (const label of [
      '01 / A day to keep',
      '02 / A note from our hearts',
      '03 / Meet us in the garden',
      '04 / The days unfold',
      '05 / A touch of romance',
      '06 / Your place is waiting',
    ])
      expect(html).toContain(label)
  })

  it('gives every function a pearl plaque on the timeline and its own place', () => {
    expect(html.match(/<li class="pe-ev /g)).toHaveLength(content.functions.length)
    expect(html.match(/<article class="pe-plaque/g)).toHaveLength(content.functions.length)
    for (const fn of content.functions) expect(html).toContain(`id="${fn.id}"`)
    expect(html.match(/Find the garden/g)).toHaveLength(content.functions.length)
  })

  it('shows one place once when every function is at the same venue, as the kit does', () => {
    const one = structuredClone(content)
    for (const fn of one.functions) fn.venueName = 'Château de Villette'
    const page = renderLocal(buildBundle(dir), one, { origin: 'http://localhost' })
    expect(page.match(/<article class="pe-plaque/g)).toHaveLength(1)
    expect(page).toContain('id="fn_wedding001"')
  })

  it('keeps the reply form the renderer expects, with a reply for each function', () => {
    expect(html).toMatch(/<form[^>]*data-rsvp/)
    for (const fn of content.functions) expect(html).toContain(`name="fn-${fn.id}"`)
    expect(html).toContain('href="https://linksmyevent.com/privacy"')
    expect(html).toContain('Kindly reply by 31 January 2027.')
  })

  it('hides the dress code when no function has one, and draws no photo gallery or guest uploads', () => {
    const plain = structuredClone(content)
    for (const fn of plain.functions) delete fn.dressCode
    const page = renderLocal(buildBundle(dir), plain, { origin: 'http://localhost' })
    expect(page).not.toContain('data-part="dress-code"')
    expect(page).toContain('05 / Your place is waiting')
    expect(html).not.toContain('id="album"')
    expect(html).not.toMatch(/type="file"/)
  })

  it('leaves the photo ring empty when the couple has no cover photo', () => {
    const page = renderLocal(buildBundle(dir), loadSample('no-photos.json'), { origin: 'http://localhost' })
    expect(page).not.toContain('class="pe-ph"')
    expect(page).toContain('class="pe-ring"')
  })
})

// ---- the couple's switches ----

/** The page as the page server renders it with a Maps key (the local preview has none). */
function withMapsKey(content: EventContent, origin = 'http://localhost') {
  return renderEventPage({
    bundle: buildBundle(dir),
    content: { ...content, look: { ...content.look, templateId: 'peony', introAnimation: 'none' } },
    runtime: {
      eventId: 'evt_preview',
      pageUrl: `${origin}/`,
      rsvpUrl: '/_rsvp',
      showBadge: true,
      now: new Date('2026-12-25T10:00:00Z'),
      assetBase: '/_t/peony@1.0.1',
      runtimeBase: '/_lme',
      icsBase: '/_ics/evt_preview',
      reportUrl: 'https://linksmyevent.com/report',
      mapsEmbedKey: 'TESTKEY',
      mediaUrl: (ref, w) => `/_m/evt_preview/${ref.id}/${w}.webp`,
    },
  })
}
const switched = (settings: Partial<EventContent['settings']>) => {
  const content = structuredClone(loadSample(SAMPLE))
  content.settings = { ...content.settings, ...settings }
  return content
}

describe('Peony (the couple’s switches)', () => {
  it('lists both switches', () => {
    expect(buildBundle(dir).manifest.options).toEqual(['liveMap', 'dressColours'])
  })

  it('live map on: a Google map under each venue’s plaque, once for each venue, and the button stays', () => {
    const content = switched({ liveMap: true })
    const page = withMapsKey(content)
    const maps = page.match(/<div class="pe-map pe-rv"><iframe[^>]*>/g) ?? []
    expect(maps).toHaveLength(content.functions.length)
    for (const map of maps) {
      expect(map).toContain('src="https://www.google.com/maps/embed/v1/place?key=TESTKEY&amp;q=')
      expect(map).toContain('loading="lazy"')
      expect(map).toMatch(/title="Map to [^"]+"/)
    }
    expect(page.match(/Find the garden/g)).toHaveLength(content.functions.length)
    // Two functions at one venue share one map.
    content.functions[1]!.venueName = content.functions[0]!.venueName
    expect(withMapsKey(content).match(/<div class="pe-map/g)).toHaveLength(content.functions.length - 1)
  })

  it('live map off or never set: no map, the page as drawn', () => {
    const asDrawn = withMapsKey(loadSample(SAMPLE))
    expect(asDrawn).not.toContain('class="pe-map')
    expect(asDrawn).not.toContain('<iframe')
    expect(withMapsKey(switched({ liveMap: false }))).toBe(asDrawn)
  })

  it('dress colours off: no swatches; on or never set: the four swatches', () => {
    const off = withMapsKey(switched({ dressColours: false }))
    expect(off).toContain('data-part="dress-code"')
    expect(off).not.toContain('class="pe-sw"')
    expect(off).not.toContain('swatch1.webp')
    const asDrawn = withMapsKey(loadSample(SAMPLE))
    expect(asDrawn.match(/assets\/swatch\d\.webp/g)).toHaveLength(4)
    expect(withMapsKey(switched({ dressColours: true }))).toBe(asDrawn)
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

const pageShows = (page: Page) => page.locator('main.page').evaluate((el) => getComputedStyle(el).visibility)

/** Tap the cameo and wait for the opening film to finish (about five seconds, as in the owner's kit). */
async function openInvitation(page: Page) {
  await page.getByRole('button', { name: 'Open the invitation' }).click()
  await page.waitForSelector('#pe-opening.is-gone', { state: 'attached', timeout: 15_000 })
}

describe('Peony in a browser', () => {
  it('hides the page behind the sealed still until the guest taps it, then the names arrive', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    expect(await pageShows(page)).toBe('hidden')
    expect(await page.evaluate(() => document.documentElement.classList.contains('pe-locked'))).toBe(true)
    await openInvitation(page)
    expect(await pageShows(page)).toBe('visible')
    expect(await page.evaluate(() => document.documentElement.classList.contains('pe-locked'))).toBe(false)
    const date = page.locator('.pe-tx .pe-dt')
    await expect.poll(() => date.evaluate((el) => getComputedStyle(el).opacity), { timeout: 8000 }).toBe('1')
    await expect
      .poll(() => page.locator('.pe-ph').evaluate((el) => getComputedStyle(el).opacity), { timeout: 8000 })
      .toBe('1')
    await page.context().close()
  }, 40_000)

  it('plays the film from the kit’s first second when the guest taps', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await page.getByRole('button', { name: 'Open the invitation' }).click()
    const film = page.locator('#pe-opening video')
    await expect
      .poll(() => film.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 8000 })
      .toBeGreaterThan(1)
    expect(await film.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeLessThan(4.52)
    await page.context().close()
  }, 30_000)

  it('keeps the words of the cover inside the card, even with very long names', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({
      viewport: { width: 360, height: 640 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    await page.goto(base.replace(SAMPLE, 'long-names.json'), { waitUntil: 'load' })
    await page.evaluate(() => document.fonts.ready)
    await expect
      .poll(() =>
        page.evaluate(() => {
          const card = document.querySelector('.pe-card')!.getBoundingClientRect()
          const words = document.querySelector('.pe-tx')!.getBoundingClientRect()
          return words.bottom <= card.top + card.height * 0.92 && words.left >= card.left
        }),
      )
      .toBe(true)
    await context.close()
  }, 30_000)

  it('opens the bud on the date when the guest touches the pearl', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    const card = page.locator('[data-pe="datecard"]')
    expect(await card.evaluate((el) => getComputedStyle(el).opacity)).toBe('0')
    const pearl = page.getByRole('button', { name: 'Touch the pearl to open the date' })
    await pearl.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await pearl.click()
    await expect.poll(() => card.evaluate((el) => getComputedStyle(el).opacity), { timeout: 8000 }).toBe('1')
    await expect.poll(() => card.getAttribute('class'), { timeout: 8000 }).toContain('on')
    expect(await pearl.isVisible()).toBe(false)
    await page.context().close()
  }, 40_000)

  it('opens the reply card from the envelope, keeps the keyboard inside, and closes with Escape', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    const card = page.locator('[data-pe="open"]')
    await card.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await expect
      .poll(() => page.locator('[data-pe="env"]').getAttribute('class'), { timeout: 5000 })
      .toContain('on')
    await card.click({ force: true })
    const sheet = page.locator('#pe-sheet')
    await expect.poll(() => sheet.getAttribute('class')).toContain('is-open')
    expect(await sheet.getAttribute('role')).toBe('dialog')
    expect(await card.getAttribute('aria-expanded')).toBe('true')
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('name'))).toBe('name')
    await page.keyboard.type('Asha')
    expect(await sheet.locator('input[name="name"]').inputValue()).toBe('Asha')
    await page.keyboard.press('Escape')
    await expect.poll(() => sheet.getAttribute('class')).not.toContain('is-open')
    expect(await page.evaluate(() => document.activeElement?.getAttribute('data-pe'))).toBe('open')
    await page.context().close()
  }, 40_000)

  it('opens the reply card after the opening when the link ends in #rsvp', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({}, '#rsvp')
    await openInvitation(page)
    await expect.poll(() => page.locator('#pe-sheet').getAttribute('class')).toContain('is-open')
    await page.context().close()
  }, 40_000)

  it('skips the opening with reduced motion and shows everything at once, the date included', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('#pe-opening').isVisible()).toBe(false)
    expect(await pageShows(page)).toBe('visible')
    expect(await page.locator('.pe-tx .pe-k').evaluate((el) => getComputedStyle(el).opacity)).toBe('1')
    const hidden = await page.evaluate(
      () =>
        [...document.querySelectorAll('.pe-rv, .pe-letter, .pe-dc, .pe-ph')].filter(
          (el) => getComputedStyle(el).opacity === '0',
        ).length,
    )
    expect(hidden).toBe(0)
    expect(await page.locator('.pe-pearl').isVisible()).toBe(false)
    expect(await page.locator('.pe-drift img').count()).toBe(0)
    const card = page.locator('[data-pe="open"]')
    await card.scrollIntoViewIfNeeded()
    await card.click()
    await expect.poll(() => page.locator('#pe-sheet').getAttribute('class')).toContain('is-open')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.context().close()
  }, 30_000)

  it('draws the live map in its frame under the plaque, with no sideways scroll at 393 px', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({
      viewport: { width: 393, height: 852 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    const origin = new URL(base).origin
    const html = withMapsKey(switched({ liveMap: true, dressColours: false }), origin)
    await page.route('**/switches', (route) =>
      route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }),
    )
    // The map itself needs Google: the frame is what this checks.
    await page.route('https://www.google.com/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<body style="margin:0;background:#dfe8dc"></body>' }),
    )
    await page.goto(`${origin}/switches`, { waitUntil: 'load' })
    const map = page.locator('.pe-map').first()
    await map.scrollIntoViewIfNeeded()
    expect(await map.isVisible()).toBe(true)
    const box = await map.evaluate((el) => {
      const frame = el.getBoundingClientRect()
      const plaque = el.previousElementSibling!.getBoundingClientRect()
      const inner = el.querySelector('iframe')!.getBoundingClientRect()
      return {
        left: frame.left,
        right: frame.right,
        height: frame.height,
        below: frame.top >= plaque.bottom,
        inner: inner.width > 200 && inner.height > 150,
      }
    })
    expect(box.left).toBeGreaterThanOrEqual(0)
    expect(box.right).toBeLessThanOrEqual(393)
    expect(box.height).toBeGreaterThan(200)
    expect(box.below).toBe(true)
    expect(box.inner).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(393)
    expect(await page.locator('.pe-sw').count()).toBe(0)
    await context.close()
  }, 30_000)

  it('shows the page, the date and the reply form in place without JavaScript', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ javaScriptEnabled: false })
    expect(await page.locator('#pe-opening').isVisible()).toBe(false)
    expect(await pageShows(page)).toBe('visible')
    expect(await page.locator('.pe-dc .pe-n').isVisible()).toBe(true)
    const name = page.locator('#pe-sheet input[name="name"]')
    await name.scrollIntoViewIfNeeded()
    expect(await name.isVisible()).toBe(true)
    expect(await page.locator('[data-pe="open"]').isVisible()).toBe(false)
    await page.context().close()
  }, 30_000)
})
