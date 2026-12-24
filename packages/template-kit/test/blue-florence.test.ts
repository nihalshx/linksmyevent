import { join } from 'node:path'
import type { Server } from 'node:http'
import type { Browser, BrowserContextOptions, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildBundle } from '../src/bundle'
import { launchBrowser } from '../src/check/browser'
import { renderLocal } from '../src/local-render'
import { startPreview } from '../src/preview'
import { loadSample } from '../src/samples'

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'blue-florence')
const SAMPLE = 'wedding-5-functions.json'
const render = (sample: string) =>
  renderLocal(buildBundle(dir), loadSample(sample), { origin: 'http://localhost' })

describe('Blue Florence (markup)', () => {
  const content = loadSample(SAMPLE)
  const html = render(SAMPLE)

  it('puts the couple’s initials on the wax seal of the opening', () => {
    expect(html).toMatch(
      /<span class="bf-mono" data-at="\.5 \.4102 \.036" aria-hidden="true">P&amp;R<\/span>/,
    )
    expect(html).toContain('aria-label="Open the invitation"')
    expect(html).toContain('Tap the seal to open')
  })

  it('opens with the owner’s film behind its sealed still, playing only the seconds the kit names', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain('src="/_t/blue-florence@1.0.0/assets/opening.mp4"')
    expect(film).toContain('data-cut="0 4.44"')
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain('<img class="bf-still" src="/_t/blue-florence@1.0.0/assets/opening.webp"')
  })

  it('writes the date as day · month · year: two figures on the hero, four in the marquee and footer', () => {
    expect(html).toMatch(/<span aria-hidden="true">14 · 02 · 27<\/span>/)
    expect(html).toContain('14 · 02 · 2027')
    expect(html).toMatch(/<span aria-hidden="true">14 02 27<\/span>/)
  })

  it('shows the couple’s own photo on the hero and two of their photos in Our Moments', () => {
    expect(html).toMatch(/<div class="bf-ph"><img src="\/_m\/evt_preview\/med_sample0001\//)
    const moments = html.match(/<div class="bf-col2[^"]*"[\s\S]*?<\/div>/)?.[0] ?? ''
    expect(moments.match(/<img /g)).toHaveLength(2)
    // Only the couple adds photos: no guest can choose a file.
    expect(html).not.toContain('type="file"')
  })

  it('writes the couple’s own words into the classic invitation, once', () => {
    expect(html.match(/id="story"/g)).toHaveLength(1)
    expect(html).toContain('We met at a friend’s sangeet in 2019')
    expect(html).not.toContain('With love and gratitude, we invite you')
    // The day's own function gives the time and the place.
    expect(html).toMatch(/<span>At 10:30 am<\/span>/)
    expect(html).toContain('<p class="bf-venue1">Sree Poornathrayeesa Temple Hall</p>')
  })

  it('keeps the classic invitation, with the design’s own lines, when the couple wrote no words', () => {
    const plain = render('engagement.json')
    expect(plain.match(/id="story"/g)).toHaveLength(1)
    expect(plain).toContain('we invite you to share in the joy of our engagement celebration')
    expect(plain).toMatch(/<span class="bf-o bf-scr" aria-hidden="true">D<\/span>/)
  })

  it('gives every function its own date, time, place and directions, and draws the map once', () => {
    for (const fn of content.functions) expect(html).toContain(`<article class="bf-fn" id="${fn.id}">`)
    expect(html.match(/class="bf-go"/g)?.length).toBeGreaterThanOrEqual(content.functions.length)
    expect(html.match(/data-bf="map"/g)).toHaveLength(1)
  })

  it('keeps the reply form the renderer expects, with a reply for each function', () => {
    expect(html).toMatch(/<form[^>]*data-rsvp/)
    for (const fn of content.functions) expect(html).toContain(`name="fn-${fn.id}"`)
    expect(html).toContain('Joyfully accepts')
    expect(html).toContain('Regretfully declines')
    expect(html).toContain('href="https://linksmyevent.com/privacy"')
  })

  it('leaves out what has nothing to show', () => {
    const bare = render('no-photos.json')
    expect(bare).not.toContain('id="album"')
    expect(bare).toContain('<div class="bf-ph"></div>')
    const small = render('birthday.json')
    expect(small).not.toContain('id="livestream"')
    expect(small).not.toContain('id="faq"')
    // One name: one letter on the seal and in the wreath.
    expect(small).toMatch(/<span class="bf-mono"[^>]*>A<\/span>/)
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
/** How far the top of the reply form is from the top of the screen. */
const replyTop = (page: Page) =>
  page.locator('#rsvp').evaluate((el) => Math.round(el.getBoundingClientRect().top))

/** Tap the seal and wait for the opening film to finish (about four and a half seconds, as in the owner's kit). */
async function openEnvelope(page: Page) {
  await page.getByRole('button', { name: 'Open the invitation' }).click()
  await page.waitForSelector('#bf-opening.is-gone', { state: 'attached', timeout: 15_000 })
}

describe('Blue Florence in a browser', () => {
  it('hides the page behind the sealed still until the guest taps it, then the opening goes away', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    expect(await pageShows(page)).toBe('hidden')
    expect(await page.locator('#bf-opening .bf-mono').evaluate((el) => el.style.fontSize)).not.toBe('')
    await openEnvelope(page)
    expect(await pageShows(page)).toBe('visible')
    expect(await page.locator('#bf-opening').isVisible()).toBe(false)
    // The hero's words have arrived.
    await expect
      .poll(() => page.locator('.bf-nm').evaluate((el) => getComputedStyle(el).opacity), { timeout: 5000 })
      .toBe('1')
    expect(await page.evaluate(() => document.documentElement.classList.contains('bf-locked'))).toBe(false)
    await page.context().close()
  }, 30_000)

  it('takes the guest from Reply in the invitation to the reply form', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openEnvelope(page)
    const reply = page.locator('.bf-inv a[href="#rsvp"]')
    await reply.evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 300))
    await reply.click()
    await expect.poll(() => replyTop(page), { timeout: 8000 }).toBeLessThan(5)
    expect(await replyTop(page)).toBeGreaterThan(-5)
    // The form has faded up and can be filled in.
    const name = page.locator('#rsvp input[name="name"]')
    await expect
      .poll(() => page.locator('#rsvp form').evaluate((el) => getComputedStyle(el).opacity), {
        timeout: 5000,
      })
      .toBe('1')
    await name.fill('Meera')
    expect(await name.inputValue()).toBe('Meera')
    await page.context().close()
  }, 30_000)

  it('goes to the reply form after the opening when the link ends in #rsvp', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({}, '#rsvp')
    await openEnvelope(page)
    await expect.poll(() => replyTop(page), { timeout: 5000 }).toBeLessThan(5)
    await page.context().close()
  }, 30_000)

  it('skips the opening with reduced motion and shows everything at once', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('#bf-opening').isVisible()).toBe(false)
    expect(await pageShows(page)).toBe('visible')
    const hiding = await page.evaluate(
      () =>
        [...document.querySelectorAll<HTMLElement>('main.page *')].filter(
          // The round "accepts / declines" radios sit unseen under their pills by design.
          (el) => !el.closest('.lme-song, [hidden], .bf-ch') && getComputedStyle(el).opacity === '0',
        ).length,
    )
    expect(hiding).toBe(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.context().close()
  }, 30_000)

  it('shows the page and the reply form without JavaScript', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ javaScriptEnabled: false })
    expect(await page.locator('#bf-opening').isVisible()).toBe(false)
    expect(await pageShows(page)).toBe('visible')
    const name = page.locator('#rsvp input[name="name"]')
    await name.scrollIntoViewIfNeeded()
    expect(await name.isVisible()).toBe(true)
    expect(await page.locator('.bf-nm').evaluate((el) => getComputedStyle(el).opacity)).toBe('1')
    await page.context().close()
  }, 30_000)
})
