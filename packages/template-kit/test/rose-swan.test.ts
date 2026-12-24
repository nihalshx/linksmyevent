import { join } from 'node:path'
import type { Server } from 'node:http'
import type { Browser, BrowserContextOptions, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildBundle } from '../src/bundle'
import { launchBrowser } from '../src/check/browser'
import { renderLocal } from '../src/local-render'
import { startPreview } from '../src/preview'
import { loadSample } from '../src/samples'

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'rose-swan')
const SAMPLE = 'wedding-5-functions.json'

describe('Rosé Swan (markup)', () => {
  const content = loadSample(SAMPLE)
  const html = renderLocal(buildBundle(dir), content, { origin: 'http://localhost' })

  it('puts the couple’s initials on the wax seal of the opening', () => {
    expect(html).toMatch(
      /<span class="rs-mono" data-at="\.5 \.4797 \.041" aria-hidden="true">P&amp;R<\/span>/,
    )
    expect(html).toContain('aria-label="Open the invitation"')
  })

  it('opens with the owner’s film behind its sealed still, playing only the seconds the kit names', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain('src="/_t/rose-swan@1.1.0/assets/opening.mp4"')
    expect(film).toContain('data-cut="0 5.64"')
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain('<img class="rs-still" src="/_t/rose-swan@1.1.0/assets/opening.webp"')
  })

  it('writes the date on the cover as day · month · year', () => {
    expect(html).toMatch(/14\s*·\s*02\s*·\s*27/)
  })

  it('lists every function in the schedule and gives each its own place card', () => {
    const rows = html.match(/<li class="rs-ev[ "]/g) ?? []
    expect(rows).toHaveLength(content.functions.length)
    for (const fn of content.functions) expect(html).toContain(`id="${fn.id}"`)
  })

  it('keeps the reply form the renderer expects, with a reply for each function', () => {
    expect(html).toMatch(/<form[^>]*data-rsvp/)
    for (const fn of content.functions) expect(html).toContain(`name="fn-${fn.id}"`)
    expect(html).toContain('href="https://linksmyevent.com/privacy"')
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

/** Tap the seal and wait for the opening film to finish (about six seconds, as in the owner's kit). */
async function openEnvelope(page: Page) {
  await page.getByRole('button', { name: 'Open the invitation' }).click()
  await page.waitForSelector('#rs-opening.is-gone', { state: 'attached', timeout: 15_000 })
}

describe('Rosé Swan in a browser', () => {
  it('hides the page behind the sealed still until the guest taps it', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    expect(await page.locator('main.page').evaluate((el) => getComputedStyle(el).visibility)).toBe('hidden')
    await openEnvelope(page)
    expect(await page.locator('main.page').evaluate((el) => getComputedStyle(el).visibility)).toBe('visible')
    await page.context().close()
  }, 30_000)

  it('opens the reply card from the seal, keeps the keyboard inside, and closes with Escape', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openEnvelope(page)
    const seal = page.locator('[data-rs="rseal"]')
    // The seal breathes for ever, so it is never "still": scroll to it and click it without waiting.
    await seal.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await seal.click({ force: true })
    const sheet = page.locator('#rs-sheet')
    await expect.poll(() => sheet.getAttribute('class')).toContain('is-open')
    expect(await sheet.getAttribute('role')).toBe('dialog')
    expect(await seal.getAttribute('aria-expanded')).toBe('true')
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('name'))).toBe('name')
    await page.keyboard.press('Escape')
    await expect.poll(() => sheet.getAttribute('class')).not.toContain('is-open')
    expect(await page.evaluate(() => document.activeElement?.getAttribute('data-rs'))).toBe('rseal')
    await page.context().close()
  }, 30_000)

  it('opens the reply card after the opening when the link ends in #rsvp', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({}, '#rsvp')
    await openEnvelope(page)
    await expect.poll(() => page.locator('#rs-sheet').getAttribute('class')).toContain('is-open')
    await page.context().close()
  }, 30_000)

  it('skips the opening with reduced motion; the seal still opens the reply card', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('#rs-opening').isVisible()).toBe(false)
    expect(await page.locator('main.page').evaluate((el) => getComputedStyle(el).visibility)).toBe('visible')
    const seal = page.locator('[data-rs="rseal"]')
    await seal.scrollIntoViewIfNeeded()
    await seal.click()
    await expect.poll(() => page.locator('#rs-sheet').getAttribute('class')).toContain('is-open')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.context().close()
  }, 30_000)

  it('shows the page and the reply form in place without JavaScript', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ javaScriptEnabled: false })
    expect(await page.locator('#rs-opening').isVisible()).toBe(false)
    expect(await page.locator('main.page').evaluate((el) => getComputedStyle(el).visibility)).toBe('visible')
    const name = page.locator('#rs-sheet input[name="name"]')
    await name.scrollIntoViewIfNeeded()
    expect(await name.isVisible()).toBe(true)
    expect(await page.locator('[data-rs="rseal"]').isVisible()).toBe(false)
    await page.context().close()
  }, 30_000)
})
