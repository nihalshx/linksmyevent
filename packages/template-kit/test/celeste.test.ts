import { join } from 'node:path'
import type { Server } from 'node:http'
import type { Browser, BrowserContextOptions, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildBundle } from '../src/bundle'
import { launchBrowser } from '../src/check/browser'
import { renderLocal } from '../src/local-render'
import { startPreview } from '../src/preview'
import { loadSample } from '../src/samples'

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'celeste')
const SAMPLE = 'wedding-5-functions.json'

describe('Céleste: Add to calendar (markup)', () => {
  it('offers Google, Apple and Outlook for the date and every function', () => {
    const content = loadSample(SAMPLE)
    const html = renderLocal(buildBundle(dir), content, { origin: 'http://localhost' })
    const lists = html.match(/<details class="cal"[\s\S]*?<\/details>/g) ?? []
    const fns = content.functions
    expect(lists).toHaveLength(1 + fns.length)
    lists.forEach((list, i) => {
      const fn = i === 0 ? fns[0]! : fns[i - 1]!
      const links = [...list.matchAll(/<a\b[^>]*\shref="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map((m) => ({
        href: m[1]!.replace(/&amp;/g, '&'),
        name: m[2]!.trim(),
      }))
      expect(links.map((l) => l.name)).toEqual(['Google Calendar', 'Apple Calendar', 'Outlook'])
      expect(links[0]!.href.startsWith('https://calendar.google.com/calendar/render?')).toBe(true)
      expect(links[1]!.href).toBe(`/_ics/evt_preview/${fn.id}.ics`)
      expect(links[2]!.href).toBe(`/_ics/evt_preview/${fn.id}.ics`)
    })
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

/** A guest's phone on the sample page, past the envelope (finished at once) when it shows. */
async function guest(options: BrowserContextOptions = {}, hash = ''): Promise<Page> {
  const context = await browser!.newContext({ viewport: { width: 390, height: 844 }, ...options })
  const page = await context.newPage()
  await page.goto(base + hash, { waitUntil: 'load' })
  await openEnvelope(page)
  return page
}

async function openEnvelope(page: Page) {
  const seal = page.getByRole('button', { name: 'Open the invitation' })
  if (!(await seal.isVisible())) return
  await seal.click()
  await page.evaluate(() =>
    document.getAnimations().forEach((a) => a.effect?.getTiming().iterations !== Infinity && a.finish()),
  )
  await page.waitForSelector('#cel-intro.is-gone', { state: 'attached', timeout: 10_000 })
}

describe('Céleste in a browser', () => {
  it('plays the film of the opening, then writes the names inside its oval', async (ctx) => {
    if (!browser) return ctx.skip()
    for (const [sample, width, height] of [
      [SAMPLE, 390, 844],
      ['long-names.json', 360, 780],
      ['malayalam.json', 375, 667],
    ] as const) {
      const context = await browser.newContext({ viewport: { width, height } })
      const page = await context.newPage()
      await page.goto(base.replace(SAMPLE, sample), { waitUntil: 'load' })
      expect(await page.locator('#cel-intro video').getAttribute('src')).toMatch(/opening\.mp4/)
      await openEnvelope(page)
      const out = await page.evaluate(() => {
        // Places before any movement: the words are still rising into the oval.
        const oval = document.querySelector<HTMLElement>('.cover-in')!
        const outside = [...oval.querySelectorAll<HTMLElement>(':scope > *')].filter(
          (el) =>
            el.offsetTop < -6 ||
            el.offsetTop + el.offsetHeight > oval.clientHeight + 6 ||
            el.scrollWidth > oval.clientWidth + 2,
        )
        return { outside: outside.map((el) => el.className), wide: document.documentElement.scrollWidth }
      })
      expect(out, `${sample} at ${width}px`).toEqual({ outside: [], wide: width })
      await context.close()
    }
  }, 60_000)

  it('starts at the top again after a reload', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await guest()
    await page.evaluate(() => window.scrollTo({ top: 2_000, behavior: 'instant' }))
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(1_000)
    await page.reload({ waitUntil: 'load' })
    await openEnvelope(page)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    await page.context().close()
  }, 60_000)

  it('opens one calendar list at a time', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await guest({ viewport: { width: 360, height: 780 } })
    const open = () => page.locator('details.cal[open]').count()
    await page.locator('#countdown summary', { hasText: 'Add to calendar' }).click()
    expect(await page.locator('#countdown details.cal').getAttribute('open')).not.toBeNull()
    await page.locator('#functions summary', { hasText: 'Calendar' }).first().click()
    expect(await page.locator('#countdown details.cal').getAttribute('open')).toBeNull()
    expect(await open()).toBe(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
    await page.keyboard.press('Escape')
    expect(await open()).toBe(0)
    await page.context().close()
  }, 60_000)

  const card = (page: Page) => page.locator('#rsvp-card')
  const tapHint = (page: Page) => page.getByText('Tap to open', { exact: true })
  const replyNow = (page: Page) => page.getByRole('button', { name: 'Reply now' })
  const mailbox = (page: Page) => page.locator('.mailbox-hit')

  it('keeps the card in the mailbox until the guest taps it', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await guest()
    expect(await card(page).isVisible()).toBe(false)
    expect(await tapHint(page).isVisible()).toBe(true)
    expect(await replyNow(page).isVisible()).toBe(true)
    expect(await mailbox(page).getAttribute('aria-expanded')).toBe('false')
    expect(await page.getByRole('button', { name: 'Open the reply card' }).isVisible()).toBe(true)
    await page.context().close()
  }, 60_000)

  it('opens the card from the mailbox, and the reply still sends', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await guest()
    await page.getByRole('button', { name: 'Open the reply card' }).click()
    await expect.poll(() => card(page).isVisible()).toBe(true)
    expect(await mailbox(page).getAttribute('aria-expanded')).toBe('true')
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest('#rsvp-card')))).toBe(true)
    expect(await tapHint(page).isVisible()).toBe(false)
    expect(await replyNow(page).isVisible()).toBe(false)
    await card(page).getByLabel('Your name').fill('Test guest')
    for (const pill of await card(page).locator('label.pill', { hasText: 'Joyfully coming' }).all())
      await pill.click()
    await card(page).getByRole('button', { name: 'Send my reply' }).click()
    await expect.poll(() => card(page).locator('[data-rsvp-status]').textContent()).not.toBe('')
    await page.context().close()
  }, 60_000)

  it('opens the card with Reply now', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await guest()
    await replyNow(page).click()
    await expect.poll(() => card(page).isVisible()).toBe(true)
    await page.context().close()
  }, 60_000)

  it('opens the card when the link ends in #rsvp', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await guest({}, '#rsvp')
    await expect.poll(() => card(page).isVisible()).toBe(true)
    expect(await mailbox(page).getAttribute('aria-expanded')).toBe('true')
    await page.context().close()
  }, 60_000)

  it('shows the card open in the couple’s preview in the app', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    // The app's preview is the same page rendered with <html data-preview="true">.
    await context.route('**/render?*', async (route) => {
      const response = await route.fetch({ maxRetries: 3 })
      const body = (await response.text()).replace('<html ', '<html data-preview="true" ')
      await route.fulfill({ response, body })
    })
    const page = await context.newPage()
    await page.goto(base, { waitUntil: 'load' })
    const seal = page.getByRole('button', { name: 'Open the invitation' })
    if (await seal.isVisible()) await seal.click()
    await expect.poll(() => card(page).isVisible()).toBe(true)
    expect(await replyNow(page).isVisible()).toBe(false)
    await context.close()
  }, 60_000)

  for (const [name, options] of [
    ['with reduced motion', { reducedMotion: 'reduce' }],
    ['without JavaScript', { javaScriptEnabled: false }],
  ] as const) {
    it(`shows the card open ${name}`, async (ctx) => {
      if (!browser) return ctx.skip()
      const page = await guest(options)
      expect(await card(page).isVisible()).toBe(true)
      expect(await tapHint(page).isVisible()).toBe(false)
      expect(await replyNow(page).isVisible()).toBe(false)
      await page.context().close()
    }, 60_000)
  }
})
