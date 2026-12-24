import { join } from 'node:path'
import type { Server } from 'node:http'
import type { Browser, BrowserContextOptions, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildBundle } from '../src/bundle'
import { launchBrowser } from '../src/check/browser'
import { renderLocal } from '../src/local-render'
import { startPreview } from '../src/preview'
import { loadSample } from '../src/samples'

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'nacre')
const SAMPLE = 'wedding-5-functions.json'

describe('Nacre (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const html = renderLocal(bundle, content, { origin: 'http://localhost' })

  it('puts the couple’s initials on the wax seal of the opening', () => {
    expect(html).toMatch(
      /<span class="nc-mono" data-at="\.505 \.4965 \.05" aria-hidden="true">P&amp;R<\/span>/,
    )
    expect(html).toContain('aria-label="Open the invitation"')
    expect(html).toContain('<p class="nc-tip">Tap the seal to open</p>')
  })

  it('opens with the owner’s film behind its sealed still, playing only the seconds the kit names', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain('src="/_t/nacre@1.0.1/assets/opening.mp4"')
    expect(film).toContain('data-cut="0.08 8.6"')
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain('<img class="nc-still" src="/_t/nacre@1.0.1/assets/opening.webp"')
  })

  it('writes the cover as the kit does: the hosts line, the names, the date as day.month.year, the main day’s venue', () => {
    expect(html).toContain('With the blessings of the Menon and Nair families')
    expect(html).toMatch(
      /<span class="w">Priya<\/span><span class="nc-amp">&amp;<\/span><span class="w">Rahul<\/span>/,
    )
    expect(html).toContain('<span aria-hidden="true">14.02.2027</span>')
    expect(html).toMatch(/<p class="nc-ven" data-in>Sree Poornathrayeesa Temple Hall<\/p>/)
  })

  it('says “Together with their families” when the couple gave no hosts line', () => {
    const plain = renderLocal(
      bundle,
      { ...content, people: { primary: 'Meera', secondary: 'Arjun' } },
      { origin: 'http://localhost' },
    )
    expect(plain).toContain('Together with their families')
  })

  it('lists every function in The Day, each venue once in Location, and each dress code', () => {
    const rows = html.match(/<li id="fn_/g) ?? []
    expect(rows).toHaveLength(content.functions.length)
    for (const fn of content.functions) expect(html).toContain(`id="${fn.id}"`)
    const venues = new Set(content.functions.map((fn) => fn.venueName))
    expect(html.match(/<div class="nc-place">/g) ?? []).toHaveLength(venues.size)
    expect(html.match(/class="nc-caps nc-dress-fn"/g) ?? []).toHaveLength(
      content.functions.filter((fn) => fn.dressCode).length,
    )
  })

  it('shows the couple’s cover photo under the scratch oval, and never a kit sample photo', () => {
    expect(html).toMatch(/<img class="nc-photo" src="\/_m\/evt_preview\/med_sample0001\/800\.webp"/)
    expect(html).toContain('data-nc="scratch"')
    expect(Object.keys(bundle.assets)).not.toContain('assets/photo.webp')
  })

  it('hides what there is nothing to show: the scratch oval without a photo, the dress code without one', () => {
    const bare = renderLocal(
      bundle,
      {
        ...content,
        cover: {},
        functions: content.functions.map(({ dressCode: _dressCode, ...fn }) => fn),
      },
      { origin: 'http://localhost' },
    )
    expect(bare).not.toContain('data-nc="scratch"')
    expect(bare).not.toContain('data-part="dress-code"')
    expect(bare).toContain('data-countdown-clock')
  })

  it('keeps the reply form the renderer expects, with a reply for each function', () => {
    expect(html).toMatch(/<form[^>]*data-rsvp/)
    for (const fn of content.functions) expect(html).toContain(`name="fn-${fn.id}"`)
    expect(html).toContain('href="https://linksmyevent.com/privacy"')
    expect(html).toContain('by 31 January 2027.')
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

/** Tap the seal and wait for the opening film to finish (about nine seconds, as in the owner's kit). */
async function openInvitation(page: Page) {
  await page.getByRole('button', { name: 'Open the invitation' }).click()
  await page.waitForSelector('#nc-opening.is-gone', { state: 'attached', timeout: 20_000 })
}

/** Bring the reply page to the top of the screen, the way a guest scrolls to it. */
async function toReply(page: Page) {
  await page.evaluate(() => {
    const el = document.querySelector('#rsvp')!
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY })
  })
}

describe('Nacre in a browser', () => {
  it('hides the page behind the sealed still until the guest taps it, then plays the film to its end', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    expect(await visibility(page)).toBe('hidden')
    // The initials sit on the wax: near the middle of the screen.
    const mono = await page.locator('.nc-mono').boundingBox()
    expect(mono!.x + mono!.width / 2).toBeGreaterThan(170)
    expect(mono!.x + mono!.width / 2).toBeLessThan(220)
    const started = Date.now()
    await openInvitation(page)
    // The kit plays 0.08 s to 8.6 s and fades from 0.35 s before the end over 0.9 s: about nine seconds.
    expect(Date.now() - started).toBeGreaterThan(7_000)
    expect(await visibility(page)).toBe('visible')
    expect(await page.evaluate(() => document.documentElement.classList.contains('nc-locked'))).toBe(false)
    await page.context().close()
  }, 40_000)

  it('opens the reply form from the envelope and puts the guest in the name box', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    await toReply(page)
    const env = page.locator('[data-nc="env"]')
    const form = page.locator('#nc-form')
    expect(await page.locator('#nc-form input[name="name"]').isVisible()).toBe(false)
    await env.click()
    await expect.poll(() => form.getAttribute('class'), { timeout: 5_000 }).toContain('open')
    expect(await env.getAttribute('aria-expanded')).toBe('true')
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.getAttribute('name')), { timeout: 5_000 })
      .toBe('name')
    await page.context().close()
  }, 40_000)

  it('opens the reply form after the opening when the link ends in #rsvp', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({}, '#rsvp')
    await openInvitation(page)
    await expect.poll(() => page.locator('#nc-form').getAttribute('class')).toContain('open')
    await page.context().close()
  }, 40_000)

  it('wipes the pearl coating off the photo when the guest rubs the oval', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    const coat = page.locator('[data-nc="scratch"]')
    await page.evaluate(() => {
      const el = document.querySelector('#countdown')!
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY })
    })
    expect(await coat.isVisible()).toBe(true)
    const box = (await coat.boundingBox())!
    // The oval is round: start in its middle, then rub from side to side all the way down.
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    for (let y = 10; y < box.height; y += 12) {
      await page.mouse.move(box.x + box.width - 10, box.y + y, { steps: 4 })
      await page.mouse.move(box.x + 10, box.y + y + 6, { steps: 4 })
    }
    await page.mouse.up()
    await expect.poll(() => coat.getAttribute('class')).toContain('done')
    await page.context().close()
  }, 40_000)

  it('skips the opening with reduced motion; the envelope still opens the reply form', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('#nc-opening').isVisible()).toBe(false)
    expect(await visibility(page)).toBe('visible')
    await toReply(page)
    await page.locator('[data-nc="env"]').click()
    await expect.poll(() => page.locator('#nc-form').getAttribute('class')).toContain('open')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.context().close()
  }, 40_000)

  it('shows the page and the reply form in place without JavaScript', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ javaScriptEnabled: false })
    expect(await page.locator('#nc-opening').isVisible()).toBe(false)
    expect(await visibility(page)).toBe('visible')
    const name = page.locator('#nc-form input[name="name"]')
    await name.scrollIntoViewIfNeeded()
    expect(await name.isVisible()).toBe(true)
    expect(await page.locator('[data-nc="scratch"]').isVisible()).toBe(false)
    await page.context().close()
  }, 40_000)
})
