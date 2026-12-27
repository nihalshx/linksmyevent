import { join } from 'node:path'
import type { Server } from 'node:http'
import type { EventContent } from '@linksmyevent/content'
import { renderEventPage } from '@linksmyevent/renderer'
import type { Browser, BrowserContextOptions, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildBundle } from '../src/bundle'
import { launchBrowser } from '../src/check/browser'
import { renderLocal } from '../src/local-render'
import { startPreview } from '../src/preview'
import { loadSample } from '../src/samples'

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'midnight-lace')
const SAMPLE = 'wedding-5-functions.json'

declare function ownMoves(): Animation[]

describe('Midnight Lace (markup)', () => {
  const content = loadSample(SAMPLE)
  const html = renderLocal(buildBundle(dir), content, { origin: 'http://localhost' })

  it('opens with a coded envelope, the couple’s initials on its wax seal, and one button over it', () => {
    expect(html).toMatch(/<div class="ml-intro" id="ml-intro" data-part="envelope">/)
    expect(html).toMatch(
      /<span class="ml-seal" data-ml="seal" aria-hidden="true"><span>P&amp;R<\/span><\/span>/,
    )
    expect(html).toContain('src="/_t/midnight-lace@1.1.0/assets/flap-r.webp"')
    expect(html).toContain('<p class="ml-l1 ml-bod">You are cordially</p><p class="ml-l2 ml-scr">Invited</p>')
    expect(html).toContain('Tap the seal to open')
    expect(html.match(/aria-label="Open the invitation"/g)).toHaveLength(1)
    // This design has no film.
    expect(html).not.toContain('<video')
  })

  it('writes the couple’s names, photo, day and place on the cover, never the kit’s sample', () => {
    expect(html).toMatch(
      /<h1 class="ml-bod ml-names" data-part="names">Priya<span class="ml-amp">&amp;<\/span>Rahul<\/h1>/,
    )
    expect(html).toMatch(/<img class="ml-ph" src="[^"]*med_sample0001/)
    expect(html).toContain('<span class="ml-m" aria-hidden="true">February</span>')
    expect(html).toContain(
      '<span class="ml-s">Sunday</span><span class="ml-d">14</span><span class="ml-at">At 10:30 AM</span>',
    )
    expect(html).toContain('<span class="ml-y" aria-hidden="true">2027</span>')
    expect(html).toContain('Sree Poornathrayeesa Temple Hall<br>Kochi')
    expect(html).not.toMatch(/Aditi|Rohan|Backwater|Harbour View|photo1\.webp|photo2\.webp/)
  })

  it('lists every function in the timeline with the time on a 24-hour clock', () => {
    expect(html.match(/<li id="fn_[^"]+"><span class="ml-t">/g)).toHaveLength(content.functions.length)
    expect(html).toContain('<span class="ml-t">Fri 12 Feb · 09:00</span><span class="ml-e">Haldi</span>')
    expect(html).toContain('<span class="ml-t">Sat 13 Feb · 19:00</span><span class="ml-e">Sangeet</span>')
    expect(html).toContain('<span class="ml-t">Sun 14 Feb · 10:30</span><span class="ml-e">Wedding</span>')
  })

  it('gives every venue its address and an Open in Maps link, and the dress codes in words', () => {
    const venues = new Set(content.functions.map((fn) => fn.venueName))
    expect(html.match(/Open in Maps/g)).toHaveLength(venues.size)
    expect(html).toContain('Grand Hyatt Kochi Bolgatty<br>Bolgatty Island, Mulavukad, Kochi, Kerala 682504')
    expect(html).toContain('<p class="ml-addr ml-small">Dinner will be served from 8 pm.</p>')
    expect(html).toContain('<p class="ml-addr ml-small">Haldi: Yellow</p>')
  })

  it('draws no countdown, story or gallery, as the kit page has none; one photo closes the page', () => {
    expect(html).not.toMatch(/id="(countdown|story|album)"/)
    expect(html).toMatch(/<div class="ml-pf"><img data-ml="tyimg" src="[^"]*med_sample0003/)
    expect(html).not.toContain('med_sample0004')
    expect(html).toContain('<p class="ml-thx ml-scr" data-ml="thx">Thank You</p>')
    expect(html).toContain('<span aria-hidden="true">14.02.2027</span>')
  })

  it('keeps the reply form the renderer expects, with a reply for each function', () => {
    expect(html).toMatch(/<form[^>]*data-rsvp/)
    for (const fn of content.functions) expect(html).toContain(`name="fn-${fn.id}"`)
    expect(html).toContain('By 31 January 2027')
    expect(html).toContain('href="https://linksmyevent.com/privacy"')
  })

  it('still draws the cover with no photo and no function on the day', () => {
    const bare = renderLocal(buildBundle(dir), loadSample('long-names.json'), { origin: 'http://localhost' })
    expect(bare).toContain('<span class="ml-at"></span>')
    expect(bare).toContain('ml-names is-long is-longer is-longest')
    const plain = renderLocal(buildBundle(dir), loadSample('no-photos.json'), { origin: 'http://localhost' })
    expect(plain).not.toContain('class="ml-ph"')
    expect(plain).not.toContain('class="ml-pf"')
    expect(plain).toContain('assets/lace-frame.webp')
  })
})

/** The page as the page server draws it with a Google Maps key (the local preview has none). */
function renderWithMaps(settings: Partial<EventContent['settings']>, sample = SAMPLE) {
  const content = loadSample(sample)
  const bundle = buildBundle(dir)
  return renderEventPage({
    bundle,
    content: {
      ...content,
      settings: { ...content.settings, ...settings },
      look: { ...content.look, templateId: 'midnight-lace', introAnimation: 'none' },
    },
    runtime: {
      eventId: 'evt_preview',
      pageUrl: 'http://localhost/',
      rsvpUrl: '/_rsvp',
      showBadge: true,
      now: new Date(),
      assetBase: `/_t/midnight-lace@${bundle.manifest.version}`,
      runtimeBase: '/_lme',
      icsBase: '/_ics/evt_preview',
      reportUrl: 'https://linksmyevent.com/report',
      mediaUrl: (ref, w) => `/_m/evt_preview/${ref.id}/${w}.webp`,
      mapsEmbedKey: 'test-key',
    },
  })
}

describe('Midnight Lace (the couple’s switches)', () => {
  it('lists both switches for the account', () => {
    expect(buildBundle(dir).manifest.options).toEqual(['liveMap', 'dressColours'])
  })

  it('draws no map while the live map is off or not chosen, exactly as before', () => {
    const missing = renderWithMaps({})
    expect(missing).not.toContain('<iframe')
    expect(missing).not.toContain('<div class="ml-map"')
    expect(renderWithMaps({ liveMap: false })).toBe(missing)
  })

  it('draws one live map for each venue that has a place when the live map is on, and keeps Open in Maps', () => {
    const on = renderWithMaps({ liveMap: true })
    const maps = on.match(/<div class="ml-map"><iframe [^>]*>/g) ?? []
    // Five functions at five venues, each with an address or a pin.
    expect(maps).toHaveLength(5)
    expect(maps[2]).toContain(
      'src="https://www.google.com/maps/embed/v1/place?key=test-key&amp;q=9.9831%2C76.2672"',
    )
    expect(maps[2]).toContain('title="Map to Grand Hyatt Kochi Bolgatty"')
    expect(maps[2]).toContain('loading="lazy"')
    expect(maps[2]).toContain('referrerpolicy="no-referrer-when-downgrade"')
    expect(on.match(/Open in Maps/g)).toHaveLength(5)
    // Everything else is the page as it is with the switch off.
    expect(on.replace(/\s*<div class="ml-map">.*?<\/div>/g, '')).toBe(renderWithMaps({}))
  })

  it('shows one map for a venue that several functions share', () => {
    const on = renderWithMaps({ liveMap: true }, 'long-names.json')
    expect(on.match(/<div class="ml-map">/g)).toHaveLength(1)
  })

  it('draws the five dress-code dots unless the couple hides them; their words stay', () => {
    const missing = renderWithMaps({})
    expect(missing.match(/<div class="ml-dots"/g)).toHaveLength(1)
    expect(renderWithMaps({ dressColours: true })).toBe(missing)
    const off = renderWithMaps({ dressColours: false })
    expect(off).not.toContain('<div class="ml-dots"')
    expect(off).toContain('<span class="ml-lab ml-caps">Dress code</span>')
    expect(off).toContain('<p class="ml-addr ml-small">Haldi: Yellow</p>')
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

/** Tap the envelope and wait for it to part and fade (about five seconds, as in the owner's kit). */
async function openEnvelope(page: Page) {
  await page.getByRole('button', { name: 'Open the invitation' }).click()
  await page.waitForSelector('#ml-intro.is-gone', { state: 'attached', timeout: 15_000 })
}

describe('Midnight Lace in a browser', () => {
  it('starts at the top again after a reload', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openEnvelope(page)
    await page.evaluate(() => window.scrollTo({ top: 2_000, behavior: 'instant' }))
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(1_000)
    await page.reload({ waitUntil: 'load' })
    await openEnvelope(page)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    await page.context().close()
  }, 60_000)

  it('hides the page behind the sealed envelope until the guest taps it', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    expect(await visibility(page)).toBe('hidden')
    expect(await page.locator('#ml-intro').isVisible()).toBe(true)
    await openEnvelope(page)
    expect(await visibility(page)).toBe('visible')
    expect(await page.locator('#ml-intro').isVisible()).toBe(false)
    expect(await page.locator('#cover .ml-rv').getAttribute('class')).toContain('on')
    await page.context().close()
  }, 30_000)

  it('parts the envelope with the kit’s own timings', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    // Sealed: only the seal breathes (2.4 s, for ever).
    // The badge of a Free page moves too; it is not the kit's (packages/renderer badge.ts).
    await page.evaluate(() => {
      Object.assign(window, {
        ownMoves: () =>
          document.getAnimations().filter((a) => !(a.effect as KeyframeEffect).target?.closest('.lme-badge')),
      })
    })
    const idle = await page.evaluate(() =>
      ownMoves().map((a) => {
        const t = a.effect!.getTiming()
        return [(a.effect as KeyframeEffect).target?.getAttribute('data-ml'), t.duration, t.iterations]
      }),
    )
    expect(idle).toEqual([['seal', 2400, Infinity]])
    await page.getByRole('button', { name: 'Open the invitation' }).click()
    // After the 420 ms press: flap 2.3 s, the rest 2 s after 90 ms, the glint 1.3 s.
    await page.waitForTimeout(700)
    const moving = await page.evaluate(() =>
      Object.fromEntries(
        ownMoves().map((a) => {
          const t = a.effect!.getTiming()
          const el = (a.effect as KeyframeEffect).target
          const prop = Object.keys((a.effect as KeyframeEffect).getKeyframes()[0]!).find(
            (k) => !['offset', 'easing', 'composite', 'computedOffset'].includes(k),
          )
          return [`${el?.getAttribute('data-ml')}:${prop}`, [t.duration, t.delay, t.easing]]
        }),
      ),
    )
    expect(moving['flapg:transform']).toEqual([2300, 0, 'cubic-bezier(0.4, 0, 0.15, 1)'])
    expect(moving['seal:rotate']).toEqual([2300, 0, 'cubic-bezier(0.4, 0, 0.15, 1)'])
    expect(moving['env:transform']).toEqual([2000, 90, 'cubic-bezier(0.45, 0, 0.2, 1)'])
    expect(moving['glint:opacity']).toEqual([1300, 0, 'ease-out'])
    await page.context().close()
  }, 30_000)

  it('opens the reply sheet from “Reply online”, keeps the keyboard inside, and closes with Escape', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openEnvelope(page)
    const open = page.locator('[data-ml="open"]')
    await open.evaluate((el) => scrollTo({ top: el.getBoundingClientRect().top + scrollY - 300 }))
    await open.click()
    const sheet = page.locator('#ml-sheet')
    await expect.poll(() => sheet.getAttribute('class')).toContain('is-open')
    expect(await sheet.getAttribute('role')).toBe('dialog')
    expect(await open.getAttribute('aria-expanded')).toBe('true')
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('name'))).toBe('name')
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Shift+Tab')
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest('#ml-sheet')))).toBe(true)
    await page.keyboard.press('Escape')
    await expect.poll(() => sheet.getAttribute('class')).not.toContain('is-open')
    expect(await page.evaluate(() => document.activeElement?.getAttribute('data-ml'))).toBe('open')
    await page.context().close()
  }, 30_000)

  it('opens the reply sheet after the envelope when the link ends in #rsvp', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({}, '#rsvp')
    await openEnvelope(page)
    await expect.poll(() => page.locator('#ml-sheet').getAttribute('class')).toContain('is-open')
    await page.context().close()
  }, 30_000)

  it('brings each card in as it comes on screen', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openEnvelope(page)
    const timeline = page.locator('[data-ml="timeline"] .ml-rv')
    expect(await timeline.getAttribute('class')).not.toContain('on')
    await timeline.evaluate((el) => scrollTo({ top: el.getBoundingClientRect().top + scrollY }))
    await expect.poll(() => timeline.getAttribute('class')).toContain('on')
    await expect.poll(() => page.locator('[data-ml="tl"]').getAttribute('class')).toContain('on')
    await page.context().close()
  }, 30_000)

  it('skips the opening with reduced motion and shows every line at once', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('#ml-intro').isVisible()).toBe(false)
    expect(await visibility(page)).toBe('visible')
    const hidden = await page.evaluate(
      () =>
        [...document.querySelectorAll('.ml-rv > *, .ml-thx, .ml-border')].filter((el) => {
          const s = getComputedStyle(el)
          return s.opacity === '0' || s.clipPath !== 'none'
        }).length,
    )
    expect(hidden).toBe(0)
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
    const open = page.locator('[data-ml="open"]')
    await open.scrollIntoViewIfNeeded()
    await open.click()
    await expect.poll(() => page.locator('#ml-sheet').getAttribute('class')).toContain('is-open')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.context().close()
  }, 30_000)

  it('keeps the live map inside the Details card on a 393 px phone', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({
      viewport: { width: 393, height: 852 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    // The preview has no Maps key: serve the page as the page server would draw it, and keep Google out of the test.
    await page.route('**/render?**', (route) =>
      route.fulfill({ contentType: 'text/html', body: renderWithMaps({ liveMap: true }) }),
    )
    await context.route(/google\.com/, (route) =>
      route.fulfill({ contentType: 'text/html', body: '<body style="margin:0;background:#ccc">' }),
    )
    await page.goto(base, { waitUntil: 'load' })
    const map = page.locator('.ml-map').first()
    await map.evaluate((el) => scrollTo({ top: el.getBoundingClientRect().top + scrollY - 200 }))
    expect(await map.isVisible()).toBe(true)
    const box = await map.evaluate((el) => {
      const m = el.getBoundingClientRect()
      const f = el.closest('.ml-framed')!.getBoundingClientRect()
      const i = el.querySelector('iframe')!.getBoundingClientRect()
      return {
        left: m.left,
        right: m.right,
        width: m.width,
        height: m.height,
        fl: f.left,
        fr: f.right,
        iw: i.width,
      }
    })
    expect(box.left).toBeGreaterThan(box.fl)
    expect(box.right).toBeLessThan(box.fr)
    expect(box.height).toBeCloseTo((box.width * 3) / 4, 0)
    expect(box.iw).toBeGreaterThan(200)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(393)
    await context.close()
  }, 30_000)

  it('shows the page and the reply form in place without JavaScript', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ javaScriptEnabled: false })
    expect(await page.locator('#ml-intro').isVisible()).toBe(false)
    expect(await visibility(page)).toBe('visible')
    expect(await page.locator('#cover h1').isVisible()).toBe(true)
    const name = page.locator('#ml-sheet input[name="name"]')
    await name.scrollIntoViewIfNeeded()
    expect(await name.isVisible()).toBe(true)
    expect(await page.locator('[data-ml="open"]').isVisible()).toBe(false)
    await page.context().close()
  }, 30_000)
})
