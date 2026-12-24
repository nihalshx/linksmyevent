import { join } from 'node:path'
import type { Server } from 'node:http'
import type { EventContent } from '@linksmyevent/content'
import type { Browser, BrowserContextOptions, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildBundle } from '../src/bundle'
import { launchBrowser } from '../src/check/browser'
import { renderLocal } from '../src/local-render'
import { startPreview } from '../src/preview'
import { loadSample } from '../src/samples'

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'calla')
const SAMPLE = 'wedding-5-functions.json'
const NOW = new Date('2027-01-01T06:00:00Z')
const renderContent = (content: EventContent) =>
  renderLocal(buildBundle(dir), content, { origin: 'http://localhost', now: NOW })
const render = (sample: string) => renderContent(loadSample(sample))
/** The same page with only these sections switched on. */
const only = (sample: string, ...types: string[]) => {
  const content = loadSample(sample)
  return renderContent({
    ...content,
    sections: content.sections.map((s) => ({ ...s, enabled: types.includes(s.type) })),
  })
}

describe('Calla (markup)', () => {
  const content = loadSample(SAMPLE)
  const html = render(SAMPLE)

  it('opens with the owner’s film behind its sealed still, playing only the seconds the kit names', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain('src="/_t/calla@1.0.0/assets/opening.mp4"')
    expect(film).toContain('data-cut="0.64 4"')
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain('<img class="ca-still" src="/_t/calla@1.0.0/assets/opening.webp"')
    expect(html).toContain('Tap the seal to open')
    expect(html).toContain('aria-label="Open the invitation"')
    // The kit puts no initials on this seal.
    expect(html).not.toContain('data-at=')
  })

  it('tells the story in the kit’s four scenes: Save the Date, the names, the date, the monogram', () => {
    expect(html.match(/class="ca-scene /g)).toHaveLength(4)
    const s1 = html.match(/<section class="ca-scene ca-s1"[\s\S]*?<\/section>/)?.[0] ?? ''
    expect(s1).toContain('<p class="ca-sv ca-scr ca-w">Save</p><p class="ca-the ca-w">THE</p>')
    expect(s1).toContain('<p class="ca-sv ca-scr ca-w">Date</p>')
    const s2 = html.match(/<section class="ca-scene ca-s2"[\s\S]*?<\/section>/)?.[0] ?? ''
    expect(s2).toContain('aria-label="Priya and Rahul are getting married"')
    expect(s2).toContain(
      '<h1 class="ca-names" data-part="names"><span class="ca-n ca-scr ca-w">Priya</span><span class="ca-amp ca-scr ca-w">&amp;</span><span class="ca-n ca-scr ca-w">Rahul</span></h1>',
    )
    expect(s2).toContain('<p class="ca-gm ca-w">are getting married</p>')
    // The couple's own photo lies behind their names.
    expect(s2).toMatch(/<div class="ca-bg ca-has"><img src="\/_m\/evt_preview\/med_sample0001\//)
    // Only the couple adds photos: no guest can choose a file.
    expect(html).not.toContain('type="file"')
    expect(html).not.toContain('add your photo')
  })

  it('writes the date as day, month and year on three lines, with the place under it', () => {
    const s3 = html.match(/<section class="ca-scene ca-s3"[\s\S]*?<\/section>/)?.[0] ?? ''
    expect(s3).toContain('aria-label="14 February 2027, Kochi"')
    expect(s3.match(/<p class="ca-d ca-scr ca-w" aria-hidden="true">(\d\d)<\/p>/g)).toEqual([
      '<p class="ca-d ca-scr ca-w" aria-hidden="true">14</p>',
      '<p class="ca-d ca-scr ca-w" aria-hidden="true">02</p>',
      '<p class="ca-d ca-scr ca-w" aria-hidden="true">27</p>',
    ])
    expect(s3).toContain('<p class="ca-pl ca-w">Kochi</p>')
  })

  it('ends on the monogram in its frame, the kit’s line and the envelope that closes over it', () => {
    const s4 = html.match(/<section class="ca-scene ca-s4"[\s\S]*?<\/section>/)?.[0] ?? ''
    expect(s4).toContain('<span aria-hidden="true">P</span><span aria-hidden="true">R</span>')
    expect(s4).toContain('assets/frame.webp')
    expect(s4).toContain('We can’t wait to celebrate with you!')
    expect(s4).toContain('aria-label="Open the envelope again"')
    expect(s4).toContain('Tap the seal to open again')
    // The last scene is the end of the page: only the page's own line follows it.
    expect(html.indexOf('class="ca-scene ca-s4')).toBeGreaterThan(html.indexOf('id="faq"'))
    expect(html).toContain('Made with Linksmyevent')
    expect(html).toContain('Report this page')
  })

  it('draws no countdown and no gallery, which the kit page does not have', () => {
    expect(html).not.toContain('id="countdown"')
    expect(html).not.toContain('id="album"')
    expect(html).not.toContain('data-countdown')
  })

  it('is exactly the kit’s four scenes when the couple shows nothing else', () => {
    const bare = only(SAMPLE, 'cover', 'footer')
    expect(bare.match(/class="ca-scene /g)).toHaveLength(4)
    expect(bare).not.toContain('class="ca-sec')
  })

  it('sets the couple’s other blocks plainly: every function, the real reply form, links and questions', () => {
    for (const fn of content.functions) expect(html).toContain(`<article class="ca-fn" id="${fn.id}">`)
    expect(html.match(/Get directions/g)).toHaveLength(content.functions.length)
    expect(html).toContain('Sunday, 14 February 2027<br>10:30 AM to 1:00 PM')
    expect(html).toMatch(/<form[^>]*data-rsvp/)
    for (const fn of content.functions) expect(html).toContain(`name="fn-${fn.id}"`)
    expect(html).toContain('href="https://linksmyevent.com/privacy"')
    expect(html).toContain('id="livestream"')
    expect(html).toContain('id="links"')
    expect(html).toContain('id="faq"')
    expect(html).toContain('We met at a friend’s sangeet in 2019')
  })

  it('leaves out what has nothing to show and fits other couples', () => {
    const bare = render('no-photos.json')
    expect(bare).toContain(
      '<div class="ca-bg"></div><div class="ca-grain"></div>\n  <div class="ca-tx">\n    <h1',
    )
    const one = render('birthday.json')
    expect(one).not.toContain('class="ca-amp')
    expect(one).not.toContain('id="livestream"')
    const long = render('long-names.json')
    expect(long).toContain('<h1 class="ca-names is-long is-longer is-longest"')
    expect(render('engagement.json')).toContain('are getting engaged')
    expect(render('anniversary.json')).toContain('are celebrating their anniversary')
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
const opacityOf = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).opacity)
const topOf = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => Math.round(el.getBoundingClientRect().top))
const bringUp = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY))

/** Tap the seal and wait for the opening film to finish (about four and a half seconds, as in the owner's kit). */
async function openEnvelope(page: Page) {
  await page.getByRole('button', { name: 'Open the invitation' }).click()
  await page.waitForSelector('#ca-opening.is-gone', { state: 'attached', timeout: 15_000 })
}

describe('Calla in a browser', () => {
  it('hides the page behind the sealed still until the guest taps it, then Save the Date arrives', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    expect(await pageShows(page)).toBe('hidden')
    expect(await page.evaluate(() => document.documentElement.classList.contains('ca-locked'))).toBe(true)
    await openEnvelope(page)
    expect(await pageShows(page)).toBe('visible')
    expect(await page.locator('#ca-opening').isVisible()).toBe(false)
    expect(await page.evaluate(() => document.documentElement.classList.contains('ca-locked'))).toBe(false)
    await expect.poll(() => opacityOf(page, '.ca-s1 .ca-sv'), { timeout: 5000 }).toBe('1')
    await expect.poll(() => opacityOf(page, '.ca-s1 .ca-next'), { timeout: 6000 }).toBe('1')
    // The names wait for their own scene.
    expect(await opacityOf(page, '.ca-s2 .ca-n')).toBe('0')
    await page.context().close()
  }, 30_000)

  it('moves to the names on Next, and writes them on', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openEnvelope(page)
    const next = page.locator('.ca-s1 .ca-next')
    await expect.poll(() => next.evaluate((el) => el.classList.contains('on')), { timeout: 6000 }).toBe(true)
    await next.click()
    await expect.poll(() => topOf(page, '.ca-s2'), { timeout: 5000 }).toBe(0)
    await expect.poll(() => opacityOf(page, '.ca-s2 .ca-gm'), { timeout: 8000 }).toBe('1')
    expect(await opacityOf(page, '.ca-s2 .ca-n')).toBe('1')
    // A tap anywhere on a scene that has played moves on, like a story.
    await expect
      .poll(() => page.locator('.ca-s2 .ca-next').evaluate((el) => el.classList.contains('on')), {
        timeout: 6000,
      })
      .toBe(true)
    await page.locator('.ca-s2').click({ position: { x: 40, y: 700 } })
    await expect.poll(() => topOf(page, '.ca-s3'), { timeout: 5000 }).toBe(0)
    await page.context().close()
  }, 40_000)

  it('types the line under the monogram, closes the envelope over it and opens it again on a tap', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openEnvelope(page)
    const typed = page.locator('[data-ca="typed"]')
    expect(await typed.textContent()).toBe('')
    await bringUp(page, '.ca-s4')
    await expect
      .poll(() => typed.textContent(), { timeout: 12_000 })
      .toBe('We can’t wait to celebrate with you!')
    expect(await opacityOf(page, '.ca-mono')).toBe('1')
    const seal = page.getByRole('button', { name: 'Open the envelope again' })
    await expect.poll(() => seal.isVisible(), { timeout: 8000 }).toBe(true)
    await expect.poll(() => opacityOf(page, '.ca-again'), { timeout: 8000 }).toBe('1')
    await seal.click({ force: true })
    await expect.poll(() => seal.isVisible(), { timeout: 8000 }).toBe(false)
    expect(await page.locator('.ca-env').isVisible()).toBe(false)
    await page.context().close()
  }, 60_000)

  it('keeps the reply form on the page and goes to it when the link ends in #rsvp', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({}, '#rsvp')
    await openEnvelope(page)
    await expect.poll(() => topOf(page, '#rsvp'), { timeout: 5000 }).toBeLessThan(200)
    const name = page.locator('#rsvp input[name="name"]')
    await name.fill('Meera')
    expect(await name.inputValue()).toBe('Meera')
    await page.context().close()
  }, 30_000)

  it('skips the opening with reduced motion and keeps nothing hidden', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('#ca-opening').isVisible()).toBe(false)
    expect(await pageShows(page)).toBe('visible')
    const hiding = await page.evaluate(
      () =>
        [...document.querySelectorAll<HTMLElement>('.ca-w')].filter(
          (el) => getComputedStyle(el).opacity === '0',
        ).length,
    )
    expect(hiding).toBe(0)
    expect(await page.locator('[data-ca="typed"]').textContent()).toBe('We can’t wait to celebrate with you!')
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.context().close()
  }, 30_000)

  it('shows the page and the reply form without JavaScript', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ javaScriptEnabled: false })
    expect(await page.locator('#ca-opening').isVisible()).toBe(false)
    expect(await pageShows(page)).toBe('visible')
    expect(await opacityOf(page, '.ca-s2 .ca-n')).toBe('1')
    expect(await page.locator('.ca-next').first().isVisible()).toBe(false)
    const name = page.locator('#rsvp input[name="name"]')
    await name.scrollIntoViewIfNeeded()
    expect(await name.isVisible()).toBe(true)
    await page.context().close()
  }, 30_000)
})
