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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'pearl')
const SAMPLE = 'wedding-5-functions.json'
// A fixed day, so "days to go" is always the same number.
const NOW = new Date('2027-01-01T06:00:00Z')
const renderContent = (content: EventContent) =>
  renderLocal(buildBundle(dir), content, { origin: 'http://localhost', now: NOW })
const render = (sample: string) => renderContent(loadSample(sample))
/** The same page with some sections switched off. */
const without = (sample: string, ...types: string[]) => {
  const content = loadSample(sample)
  return renderContent({
    ...content,
    sections: content.sections.map((s) => (types.includes(s.type) ? { ...s, enabled: false } : s)),
  })
}

describe('Pearl (markup)', () => {
  const content = loadSample(SAMPLE)
  const html = render(SAMPLE)

  it('opens with the owner’s film behind its sealed still, playing only the seconds the kit names', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain('src="/_t/pearl@1.0.1/assets/opening.mp4"')
    expect(film).toContain('data-cut="0.48 4.88"')
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain('<img class="pl-still" src="/_t/pearl@1.0.1/assets/opening.webp"')
    expect(html).toContain('Tap the pearl to open')
    expect(html).toContain('aria-label="Open the invitation"')
    // The pearl carries no initials in the kit.
    expect(html).not.toContain('data-at=')
  })

  it('shows the couple’s photo in a ring of 40 pearls, their names and the date as day · month · year', () => {
    expect(html).toMatch(
      /<div class="pl-photo has" data-pl="photo"><img src="\/_m\/evt_preview\/med_sample0001\//,
    )
    const beads = html.match(/<div class="pl-beads"[\s\S]*?<\/div>/)?.[0] ?? ''
    expect(beads.match(/<img /g)).toHaveLength(40)
    expect(html).toMatch(
      /<h1 class="pl-nm pl-crv" data-part="names"><span>Priya<\/span><i>&amp;<\/i><span>Rahul<\/span><\/h1>/,
    )
    expect(html).toContain('invite you to celebrate<br>their wedding day')
    expect(html).toMatch(/<span aria-hidden="true">14 · 02 · 2027<\/span>/)
    // The kit page has no gallery: the cover photo is the only one.
    expect(html).not.toContain('id="album"')
    // Only the couple adds photos: no guest can choose a file.
    expect(html).not.toContain('type="file"')
  })

  it('carries the Bismillah on every page, in Arabic, above the blessing line', () => {
    for (const page of [html, render('engagement.json'), render('no-photos.json')])
      expect(page).toContain('<p class="pl-bism pl-rv" lang="ar" dir="rtl">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</p>')
    expect(html).toContain('family=Amiri')
  })

  it('puts the day, its time and a calendar link in the shell, and counts the days', () => {
    const shell = html.match(/<button class="pl-shell[\s\S]*?<\/button>/)?.[0] ?? ''
    expect(shell).toContain('<span class="pl-wd">Sunday</span>')
    expect(shell).toContain('<span class="pl-day">14</span>')
    expect(shell).toContain('<span class="pl-my">February 2027</span>')
    // The time is the wedding's, the function on the main day.
    expect(shell).toContain('<span class="pl-tm pl-cap">10:30 AM</span>')
    expect(html).toMatch(
      /<a class="pl-pill pl-rv" href="https:\/\/calendar\.google\.com\/[^"]+"[^>]*>Add to calendar<\/a>/,
    )
    expect(html).toMatch(/<span data-countdown-days="2027-02-14">44<\/span> days to go/)
  })

  it('draws Save the Date and A love worth keeping once each, whatever the couple switched on', () => {
    expect(html.match(/id="countdown"/g)).toHaveLength(1)
    expect(html.match(/id="story"/g)).toHaveLength(1)
    // The couple's own story follows the pearl string.
    expect(html).toContain('Found by chance.<br>Kept for always.')
    expect(html).toContain('We met at a friend’s sangeet in 2019')

    const bare = without(SAMPLE, 'countdown', 'story')
    expect(bare.match(/id="countdown"/g)).toHaveLength(1)
    expect(bare.match(/id="story"/g)).toHaveLength(1)
    expect(bare).toContain('<span class="pl-day">14</span>')
    expect(bare).toContain('Found by chance.<br>Kept for always.')
    // The countdown is off: no "days to go", and none of the couple's story.
    expect(bare).not.toContain('days to go')
    expect(bare).not.toContain('We met at a friend’s sangeet in 2019')
  })

  it('gives every function its own date, time, place, directions and calendar link', () => {
    for (const fn of content.functions) expect(html).toContain(`<article class="pl-fn" id="${fn.id}">`)
    expect(html.match(/Get directions/g)).toHaveLength(content.functions.length)
    expect(html).toContain('Sunday, 14 February 2027<br>10:30 AM to 1:00 PM')
  })

  it('keeps the reply form the renderer expects, in the kit’s words, with the reply-by day on the card', () => {
    expect(html).toMatch(/<form[^>]*data-rsvp/)
    expect(html).toMatch(/<span class="pl-by">31 · 01 · 2027<\/span>/)
    for (const fn of content.functions) expect(html).toContain(`name="fn-${fn.id}"`)
    expect(html).toContain('Kindly reply')
    expect(html).toContain('Joyfully accepts')
    expect(html).toContain('Regretfully declines')
    const guests = html.match(/<select id="pl-guests" name="guestCount">[\s\S]*?<\/select>/)?.[0] ?? ''
    expect(guests.match(/<option>/g)).toHaveLength(content.rsvp.maxGuestsPerReply)
    expect(html).toContain('href="https://linksmyevent.com/privacy"')
  })

  it('leaves out what has nothing to show', () => {
    const bare = render('no-photos.json')
    expect(bare).not.toContain('id="album"')
    expect(bare).toContain('<div class="pl-photo" data-pl="photo"><span class="pl-arch"></span></div>')
    const small = render('birthday.json')
    expect(small).not.toContain('id="livestream"')
    expect(small).not.toContain('id="faq"')
    // One name: no "&" on the cover.
    expect(small).toMatch(/<h1 class="pl-nm[^"]*" data-part="names"><span>[^<]+<\/span><\/h1>/)
    expect(small).toContain('this birthday')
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
/** Bring a part of the page to the upper half of the screen. */
const bringUp = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 200))

/** Tap the pearl and wait for the opening film to finish (about four and a half seconds, as in the owner's kit). */
async function openPearl(page: Page) {
  await page.getByRole('button', { name: 'Open the invitation' }).click()
  await page.waitForSelector('#pl-opening.is-gone', { state: 'attached', timeout: 15_000 })
}

describe('Pearl in a browser', () => {
  it('hides the page behind the sealed still until the guest taps it, then the opening goes away', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    expect(await pageShows(page)).toBe('hidden')
    expect(await page.evaluate(() => document.documentElement.classList.contains('pl-locked'))).toBe(true)
    await openPearl(page)
    expect(await pageShows(page)).toBe('visible')
    expect(await page.locator('#pl-opening').isVisible()).toBe(false)
    // The names have arrived over the film's last picture, and petals drift down.
    await expect.poll(() => opacityOf(page, '.pl-nm'), { timeout: 5000 }).toBe('1')
    expect(await page.evaluate(() => document.documentElement.classList.contains('pl-locked'))).toBe(false)
    expect(await page.locator('.pl-drift img').count()).toBeGreaterThan(0)
    await page.context().close()
  }, 30_000)

  it('opens the shell on a tap to show the day', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openPearl(page)
    const shell = page.getByRole('button', { name: 'Open the shell to see the date' })
    await bringUp(page, '.pl-shell')
    expect(await opacityOf(page, '.pl-inside')).toBe('0')
    await shell.click()
    expect(await shell.getAttribute('aria-expanded')).toBe('true')
    await expect.poll(() => opacityOf(page, '.pl-inside'), { timeout: 5000 }).toBe('1')
    // The lid has lifted off the bowl.
    const lifted = await page
      .locator('.pl-lid')
      .evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42)
    expect(lifted).toBeLessThan(-50)
    await page.context().close()
  }, 30_000)

  it('opens the reply card from the pocket, and closes it again', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openPearl(page)
    await bringUp(page, '.pl-envl')
    const sheet = page.locator('#pl-sheet')
    expect(await sheet.isVisible()).toBe(false)
    await page.getByRole('button', { name: 'Open the reply card' }).click()
    await expect.poll(() => sheet.isVisible(), { timeout: 5000 }).toBe(true)
    expect(await sheet.getAttribute('role')).toBe('dialog')
    const name = page.locator('#rsvp ~ #pl-sheet input[name="name"]')
    await name.fill('Meera')
    expect(await name.inputValue()).toBe('Meera')
    await page.getByRole('button', { name: 'Close' }).click()
    expect(await sheet.isVisible()).toBe(false)
    // "Reply now" opens it too.
    await page.getByRole('button', { name: 'Reply now' }).click()
    await expect.poll(() => sheet.isVisible(), { timeout: 5000 }).toBe(true)
    await page.keyboard.press('Escape')
    expect(await sheet.isVisible()).toBe(false)
    await page.context().close()
  }, 30_000)

  it('thanks the guest after the reply is saved and leaves a line on the page', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await page.route('**/_rsvp', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '{"message":"Saved."}' }),
    )
    await openPearl(page)
    await bringUp(page, '.pl-envl')
    await page.getByRole('button', { name: 'Reply now' }).click()
    const sheet = page.locator('#pl-sheet')
    await expect.poll(() => sheet.isVisible(), { timeout: 5000 }).toBe(true)
    await page.fill('#pl-name', 'Meera')
    for (const yes of await page.locator('.pl-choice label:first-child').all()) await yes.click()
    await page.selectOption('#pl-guests', '2')
    await page.getByRole('button', { name: 'Send reply' }).click()
    await expect
      .poll(() => page.locator('.pl-thanks').textContent(), { timeout: 5000 })
      .toBe('Thank you! We can’t wait to celebrate with you.')
    // The form closes by itself after 2.4 seconds.
    await expect.poll(() => sheet.isVisible(), { timeout: 6000 }).toBe(false)
    expect(await page.locator('.pl-r-done').textContent()).toBe(
      'Thank you, Meera. We can’t wait to see you (2 guests).',
    )
    expect(await page.locator('.pl-reply').textContent()).toBe('Change reply')
    await page.context().close()
  }, 40_000)

  it('opens the reply card after the opening when the link ends in #rsvp', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({}, '#rsvp')
    await openPearl(page)
    await expect.poll(() => page.locator('#pl-sheet').isVisible(), { timeout: 5000 }).toBe(true)
    await page.context().close()
  }, 30_000)

  it('skips the opening with reduced motion and keeps nothing hidden', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('#pl-opening').isVisible()).toBe(false)
    expect(await pageShows(page)).toBe('visible')
    expect(await page.locator('.pl-drift, .pl-shower').count()).toBe(0)
    const hiding = await page.evaluate(
      () =>
        [...document.querySelectorAll<HTMLElement>('.pl-rv, .pl-crv, .pl-string img')].filter(
          (el) => getComputedStyle(el).opacity === '0',
        ).length,
    )
    // Only the pearl string waits (it shows at once when it comes on screen).
    expect(hiding).toBeLessThanOrEqual(13)
    expect(await opacityOf(page, '.pl-nm')).toBe('1')
    // The shell still opens on a tap, at once.
    await bringUp(page, '.pl-shell')
    await page.getByRole('button', { name: 'Open the shell to see the date' }).click()
    expect(await opacityOf(page, '.pl-inside')).toBe('1')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.context().close()
  }, 30_000)

  it('shows the page, the day in the shell and the reply form without JavaScript', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ javaScriptEnabled: false })
    expect(await page.locator('#pl-opening').isVisible()).toBe(false)
    expect(await pageShows(page)).toBe('visible')
    expect(await opacityOf(page, '.pl-nm')).toBe('1')
    expect(await opacityOf(page, '.pl-inside')).toBe('1')
    const name = page.locator('#pl-sheet input[name="name"]')
    await name.scrollIntoViewIfNeeded()
    expect(await name.isVisible()).toBe(true)
    // What needs a script is not offered.
    expect(await page.getByRole('button', { name: 'Reply now' }).count()).toBe(0)
    await page.context().close()
  }, 30_000)
})
