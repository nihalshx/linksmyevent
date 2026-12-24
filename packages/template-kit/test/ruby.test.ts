import { join } from 'node:path'
import type { Server } from 'node:http'
import type { Browser, BrowserContextOptions, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildBundle } from '../src/bundle'
import { launchBrowser } from '../src/check/browser'
import { renderLocal } from '../src/local-render'
import { startPreview } from '../src/preview'
import { loadSample } from '../src/samples'

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'ruby')
const SAMPLE = 'wedding-5-functions.json'

describe('Ruby (markup)', () => {
  const content = loadSample(SAMPLE)
  const html = renderLocal(buildBundle(dir), content, { origin: 'http://localhost' })

  it('writes the couple’s initials on the glitter, under one button that opens the invitation', () => {
    expect(html).toMatch(/<span class="rb-mono">P &amp; R<\/span>/)
    expect(html).toContain('Blow on the glitter')
    expect(html).toContain('or simply tap')
    expect(html.match(/aria-label="Open the invitation"/g)).toHaveLength(1)
  })

  it('opens with the owner’s film over the glitter, playing only the seconds the kit names', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain('src="/_t/ruby@1.0.0/assets/opening.mp4"')
    expect(film).toContain('data-cut="0.44 5.52"')
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain('<img class="rb-still" src="/_t/ruby@1.0.0/assets/glitter.webp"')
  })

  it('never asks for the microphone (event pages do not allow it)', () => {
    expect(buildBundle(dir).files['script.js']).not.toMatch(/getUserMedia|mediaDevices/)
    expect(html).not.toContain('Use my breath')
  })

  it('writes the date on the cover as day month year, with the place of the main day', () => {
    expect(html).toMatch(/<span aria-hidden="true">14 02 2027<\/span>/)
    expect(html).toContain('<p class="rb-pl" data-w>Sree Poornathrayeesa Temple Hall, Kochi</p>')
  })

  it('gives the flip calendar the day, and offers the main function for the guest’s calendar', () => {
    expect(html).toContain('data-rb="cal" data-date="2027-02-14"')
    expect(html).toContain('<p class="rb-d">Sunday, 14 February 2027</p>')
    expect(html).toContain('<p class="rb-w">Wedding at 10:30 am</p>')
    expect(html).toMatch(/fn_wedding001\.ics/)
  })

  it('lists every function on the gold line and gives each its own place', () => {
    const rows = html.match(/<span class="rb-t">/g) ?? []
    expect(rows).toHaveLength(content.functions.length)
    for (const fn of content.functions) expect(html).toContain(`id="${fn.id}"`)
    expect(html).toContain('The celebrations')
  })

  it('keeps the reply form the renderer expects, with a reply for each function', () => {
    expect(html).toMatch(/<form[^>]*data-rsvp/)
    for (const fn of content.functions) expect(html).toContain(`name="fn-${fn.id}"`)
    expect(html).toContain('href="https://linksmyevent.com/privacy"')
    expect(html).toContain('Reply to the invitation')
  })

  it('hides the dress code when no function has one, and the reply button when replies are off', () => {
    const plain = structuredClone(content)
    for (const fn of plain.functions) delete fn.dressCode
    plain.sections = plain.sections.map((s) => (s.type === 'rsvp' ? { ...s, enabled: false } : s))
    const page = renderLocal(buildBundle(dir), plain, { origin: 'http://localhost' })
    expect(page).not.toContain('data-part="dress-code"')
    expect(page).not.toContain('data-rb="dock"')
  })

  it('shows one place once when every function is at the same venue, as the kit does', () => {
    const one = structuredClone(content)
    for (const fn of one.functions) fn.venueName = 'The Hartwell Ballroom'
    const page = renderLocal(buildBundle(dir), one, { origin: 'http://localhost' })
    expect(page.match(/<article class="rb-place/g)).toHaveLength(1)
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

/** Tap the glitter and wait for the opening film to finish (about six seconds, as in the owner's kit). */
async function openInvitation(page: Page) {
  await page.getByRole('button', { name: 'Open the invitation' }).click()
  await page.waitForSelector('#rb-opening.is-gone', { state: 'attached', timeout: 15_000 })
}

describe('Ruby in a browser', () => {
  it('hides the page behind the glitter until the guest taps it, then the names write on', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    expect(await pageShows(page)).toBe('hidden')
    expect(await page.evaluate(() => document.documentElement.classList.contains('rb-locked'))).toBe(true)
    await openInvitation(page)
    expect(await pageShows(page)).toBe('visible')
    expect(await page.evaluate(() => document.documentElement.classList.contains('rb-locked'))).toBe(false)
    const lastLine = page.locator('.rb-names [data-w]').last()
    await expect
      .poll(() => lastLine.evaluate((el) => getComputedStyle(el).opacity), { timeout: 8000 })
      .toBe('1')
    await page.context().close()
  }, 40_000)

  it('plays the film from the kit’s first second when the guest taps', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await page.getByRole('button', { name: 'Open the invitation' }).click()
    const film = page.locator('#rb-opening video')
    await expect
      .poll(() => film.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 8000 })
      .toBeGreaterThan(1)
    expect(await film.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeLessThan(5.52)
    await page.context().close()
  }, 30_000)

  it('turns the calendar to the month of the day, with the day circled', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    const cal = page.locator('[data-rb="cal"]')
    expect(await cal.locator('.rb-pg').count()).toBe(5)
    expect(await cal.locator('.rb-pg:not([hidden]) .rb-mo').first().textContent()).toBe('October')
    for (let i = 0; i < 4; i++) await cal.click()
    expect(await cal.locator('.rb-pg:not([hidden]) .rb-mo').textContent()).toBe('February')
    expect(await cal.locator('.rb-pg:not([hidden]) .rb-day').textContent()).toBe('14')
    expect(await page.locator('[data-rb="hint"]').textContent()).toBe('Sunday the 14th: our day')
    await page.context().close()
  }, 30_000)

  it('keeps a reply button at the bottom that brings the guest to the reply form', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    const dock = page.locator('[data-rb="dock"]')
    expect(await dock.getAttribute('class')).not.toContain('show')
    await page.evaluate(() => scrollTo(0, innerHeight * 1.5))
    await expect.poll(() => dock.getAttribute('class')).toContain('show')
    await dock.locator('a').click()
    const name = page.locator('#rsvp input[name="name"]')
    // The page glides there (smooth scrolling), which takes a moment on a long page.
    await expect
      .poll(() => name.evaluate((el) => el.getBoundingClientRect().top < innerHeight), { timeout: 10_000 })
      .toBe(true)
    await expect.poll(() => dock.getAttribute('class'), { timeout: 5000 }).not.toContain('show')
    await name.fill('Asha')
    expect(await name.inputValue()).toBe('Asha')
    await page.context().close()
  }, 40_000)

  it('goes to the reply form after the opening when the link ends in #rsvp', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({}, '#rsvp')
    await openInvitation(page)
    await expect
      .poll(() => page.locator('#rsvp').evaluate((el) => Math.abs(el.getBoundingClientRect().top) < 4))
      .toBe(true)
    await page.context().close()
  }, 40_000)

  it('skips the opening with reduced motion and shows everything at once', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('#rb-opening').isVisible()).toBe(false)
    expect(await pageShows(page)).toBe('visible')
    expect(
      await page
        .locator('.rb-names [data-w]')
        .first()
        .evaluate((el) => getComputedStyle(el).opacity),
    ).toBe('1')
    const hidden = await page.evaluate(
      () =>
        [...document.querySelectorAll('.rb-rv')].filter((el) => getComputedStyle(el).opacity === '0').length,
    )
    expect(hidden).toBe(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.context().close()
  }, 30_000)

  it('shows the page and the reply form without JavaScript', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ javaScriptEnabled: false })
    expect(await page.locator('#rb-opening').isVisible()).toBe(false)
    expect(await pageShows(page)).toBe('visible')
    const name = page.locator('#rsvp input[name="name"]')
    await name.scrollIntoViewIfNeeded()
    expect(await name.isVisible()).toBe(true)
    expect(await page.locator('.rb-pg .rb-day').textContent()).toBe('14')
    await page.context().close()
  }, 30_000)
})
