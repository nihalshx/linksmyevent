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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'candlelit-garden')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/candlelit-garden@1.0.3/assets'

/** The page as the page server draws it with a Google Maps key (the local preview has none). */
function withMapsKey(content: EventContent) {
  return renderEventPage({
    bundle: buildBundle(dir),
    content: {
      ...content,
      look: { ...content.look, templateId: 'candlelit-garden', introAnimation: 'none' },
    },
    runtime: {
      eventId: 'evt_preview',
      pageUrl: 'http://localhost/',
      rsvpUrl: '/_rsvp',
      showBadge: true,
      now: new Date('2026-12-25T06:00:00Z'),
      assetBase: '/_t/candlelit-garden@1.0.3',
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
/** The same page with other names for the functions. */
const named = (content: EventContent, names: string[]): EventContent => ({
  ...content,
  functions: names.map((name, i) => ({ ...content.functions[0]!, id: `fn_test${i}`, name })),
})
const emblems = (html: string) => [...html.matchAll(/class="cg-em cg-(\w+)"/g)].map((m) => m[1])

describe('Candlelit Garden (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const html = renderLocal(bundle, content, { origin: 'http://localhost' })

  it('opens with the owner’s film behind the silk, playing only the seconds the kit names', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain('data-cut="0 2.55"')
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(film).toContain('preload="auto"')
    expect(html).toContain(`<img class="cg-cloth" src="${ASSETS}/opening.webp"`)
    expect(html).toContain('<p class="cg-tip">Tap to open</p>')
    expect(html).toContain('aria-label="Open the invitation"')
    expect(html).toContain('data-part="envelope"')
  })

  it('stitches the couple’s own initials on the silk where the kit puts them', () => {
    expect(html).toContain('<span class="cg-mono" data-at=".5 .3 .085" aria-hidden="true">P&amp;R</span>')
    const one = renderLocal(bundle, loadSample('birthday.json'), { origin: 'http://localhost' })
    expect(one).toMatch(/<span class="cg-mono"[^>]*>A<\/span>/)
  })

  it('writes the cover inside the painted garden: hosts, names around “&”, the date and the city, the tagline', () => {
    expect(html).toContain(
      '<p class="cg-hosts cg-w" data-part="above-names">With the blessings of the Menon and Nair families</p>',
    )
    expect(html).toContain(
      '<span class="cg-n cg-w">Priya</span><span class="cg-amp cg-w">&amp;</span><span class="cg-n cg-w">Rahul</span>',
    )
    expect(html).toContain('<p class="cg-when cg-w" data-part="date">14 February 2027<br>Kochi</p>')
    expect(html).toContain('<p class="cg-tagline cg-w">Two families, one celebration</p>')
    // The first painting, whole, with its two candles and the moth.
    expect(html).toMatch(
      /<div class="cg-art" data-p="1" data-crop="0 0 1 1" data-src="[^"]*garden-1\.webp"[^>]*>(<button class="cg-flame"[^>]*><\/button>){2}<\/div>/,
    )
    expect(html).toContain('<span class="cg-moth"')
  })

  it('puts the story under the first garland, with the story photo in the flowered oval', () => {
    expect(html).toContain('<h2 class="cg-ink">How it started</h2>')
    expect(html).toMatch(/<div class="cg-garland"><div class="cg-art" data-p="3" data-crop="0 0 1 0.33"/)
    const oval = html.match(/<div class="cg-pic"><img[^>]*>/)?.[0] ?? ''
    expect(oval).toContain(`/${content.story!.photo!.id}/`)
    expect(html.match(/class="cg-fl cg-sway"/g) ?? []).toHaveLength(7)
  })

  it('uses the cover photo in the oval when the story has none, and draws no oval without photos', () => {
    const { photo: _photo, ...story } = content.story!
    const cover = renderLocal(bundle, { ...content, story }, { origin: 'http://localhost' })
    expect(cover.match(/<div class="cg-pic"><img[^>]*>/)?.[0]).toContain(`/${content.cover.photo!.id}/`)
    const none = renderLocal(bundle, loadSample('no-photos.json'), { origin: 'http://localhost' })
    expect(none).toContain('id="story"')
    expect(none).not.toContain('class="cg-oval')
    expect(none).not.toContain('/_m/')
    expect(none).not.toContain('id="album"')
  })

  it('still shows the cover photo in the oval when the couple wrote no story, or switched it off', () => {
    const { story: _story, ...untold } = content
    const bare = renderLocal(bundle, untold, { origin: 'http://localhost' })
    const off = renderLocal(
      bundle,
      {
        ...content,
        sections: content.sections.map((s) => (s.type === 'story' ? { ...s, enabled: false } : s)),
      },
      { origin: 'http://localhost' },
    )
    for (const page of [bare, off]) {
      expect(page).not.toContain('id="story"')
      expect(page.match(/<div class="cg-pic"><img[^>]*>/g) ?? []).toHaveLength(1)
      expect(page.match(/<div class="cg-pic"><img[^>]*>/)?.[0]).toContain(`/${content.cover.photo!.id}/`)
      // Under the first garland, right after the cover, as the kit draws it.
      expect(page).toMatch(
        /<\/header>\s*<section class="cg-sec cg-story" data-part="story">\s*<div class="cg-garland"><div class="cg-art" data-p="3"/,
      )
    }
    // With a story there is one oval only, and with neither there is no empty garland.
    expect(html.match(/class="cg-oval/g) ?? []).toHaveLength(1)
    const { photo: _photo, ...cover } = content.cover
    const none = renderLocal(bundle, { ...untold, cover }, { origin: 'http://localhost' })
    expect(none).not.toContain('class="cg-sec cg-story"')
  })

  it('gives each celebration its own pair of candles, the four pairs in turn, with its details', () => {
    expect(html).toContain('<h2 class="cg-ink">The celebrations</h2>')
    const pairs = [...html.matchAll(/<article class="cg-fn" id="([^"]+)"><div class="cg-art" data-p="(\d)"/g)]
    expect(pairs.map((m) => m[1])).toEqual(content.functions.map((fn) => fn.id))
    expect(pairs.map((m) => m[2])).toEqual(['3', '4', '2', '1', '3'])
    expect(html).toContain('<h3>Haldi</h3>')
    expect(html).toContain('<p class="cg-day">Friday, 12 February</p>')
    expect(html).toContain('<p>9:00 am to 12:00 pm</p>')
    // No end time: "onwards", as the kit writes it.
    expect(html).toContain('<p>4:00 pm onwards</p>')
    expect(html).toContain('<address><b>Menon House</b><br>14 Temple Road, Tripunithura, Kochi</address>')
    expect(html).toContain('<p class="cg-note">Dinner will be served from 8 pm.</p>')
    expect(html).toContain('<p class="cg-dress"><b>Dress code</b>Yellow</p>')
    expect(html.match(/>Directions<\/a>/g) ?? []).toHaveLength(content.functions.length)
    expect(html).toContain('href="/_ics/evt_preview/fn_haldi0001.ics" download')
    expect(html.match(/>Add to calendar<\/a>/g) ?? []).toHaveLength(content.functions.length)
  })

  it('names the occasion over the celebrations', () => {
    const engagement = renderLocal(bundle, loadSample('engagement.json'), { origin: 'http://localhost' })
    expect(engagement).toContain('<h2 class="cg-ink">The engagement</h2>')
    const anniversary = renderLocal(bundle, loadSample('anniversary.json'), { origin: 'http://localhost' })
    expect(anniversary).toContain('<h2 class="cg-ink">The anniversary</h2>')
  })

  it('picks the small painting from the celebration’s name, as the kit’s list does', () => {
    expect(emblems(html)).toEqual(['lemons', 'lantern', 'coupes', 'lemons', 'lantern'])
    const kit = named(content, ['Welcome supper', 'The ceremony', 'Dinner by candlelight', 'Slow breakfast'])
    expect(emblems(renderLocal(bundle, kit, { origin: 'http://localhost' }))).toEqual([
      'coupes',
      'lemons',
      'lantern',
      'coffee',
    ])
    // Any other name takes the next one that is free; after that the kit's own spare order.
    const other = named(content, ['Pooja', 'Baraat', 'Wedding', 'Pheras', 'Vidaai', 'After'])
    expect(emblems(renderLocal(bundle, other, { origin: 'http://localhost' }))).toEqual([
      'coupes',
      'lantern',
      'lemons',
      'coffee',
      'lemons',
      'coupes',
    ])
    const local = named(content, ['വിവാഹം', 'റിസപ്ഷൻ', 'संगीत', 'High tea'])
    expect(emblems(renderLocal(bundle, local, { origin: 'http://localhost' }))).toEqual([
      'lemons',
      'lantern',
      'coupes',
      'coffee',
    ])
    // The lantern carries a flame; the coffee pot its steam.
    expect(html).toMatch(/cg-lantern"[^>]*><img[^>]*><span class="cg-flame" style="left:39.2%;top:61.2%">/)
    expect(renderLocal(bundle, local, { origin: 'http://localhost' })).toContain('<svg class="cg-steam"')
  })

  it('shows the photos to swipe sideways, six at most', () => {
    expect(bundle.manifest.photoSpots).toMatchObject({ cover: true, story: true, gallery: 6 })
    expect(html).toContain(
      '<div class="cg-album cg-w" tabindex="0" role="group" aria-label="Photos of the couple">',
    )
    expect(html.match(/<figure><img/g) ?? []).toHaveLength(content.album.photos.length)
    const photo = content.album.photos[0]!
    const many = renderLocal(
      bundle,
      {
        ...content,
        album: {
          ...content.album,
          photos: Array.from({ length: 9 }, (_, i) => ({ ...photo, id: `med_many${i}` })),
        },
      },
      { origin: 'http://localhost' },
    )
    expect(many.match(/<figure><img/g) ?? []).toHaveLength(6)
  })

  it('keeps the reply form the renderer expects, in the kit’s words, under the second garland', () => {
    expect(html).toMatch(
      /<div class="cg-garland cg-flip"><div class="cg-art" data-p="4" data-crop="0 0 1 0.34"/,
    )
    expect(html).toContain('<h2 class="cg-ink">Will you come?</h2>')
    expect(html).toContain('Please tell us by 31 January.')
    expect(html).toMatch(/<form[^>]*data-rsvp/)
    for (const fn of content.functions) expect(html).toContain(`name="fn-${fn.id}"`)
    expect(html.match(/<span>Coming<\/span>/g) ?? []).toHaveLength(content.functions.length)
    expect(html.match(/<span>Can’t come<\/span>/g) ?? []).toHaveLength(content.functions.length)
    expect(html).toContain('How many people, with you')
    expect(html).toContain('<input type="radio" name="food" value="Jain"><span>Jain</span>')
    expect(html).toContain('A note for us')
    expect(html).toContain('href="https://linksmyevent.com/privacy"')
    expect(html).toContain('type="submit">Send reply</button>')
    // The sealed letter waits, unseen, for the reply to be saved.
    expect(html).toMatch(/<div class="cg-sealed" hidden><img src="[^"]*letter\.webp"/)
  })

  it('counts the days under the five-candle candelabra, and stops after the day', () => {
    const before = renderLocal(bundle, content, {
      origin: 'http://localhost',
      now: new Date('2027-02-01T06:00:00Z'),
    })
    expect(before).toContain('<h2 class="cg-ink">Days to go</h2>')
    expect(before).toContain('data-cg-clock="2027-02-14T05:00:00.000Z"')
    expect(before).toContain('<b data-k="days">13</b><span>days</span>')
    const candelabra = before.match(/<div class="cg-candelabra">.*?<\/div>/s)?.[0] ?? ''
    expect(candelabra.match(/<button class="cg-flame"/g) ?? []).toHaveLength(5)
    const after = renderLocal(bundle, content, {
      origin: 'http://localhost',
      now: new Date('2027-02-20T06:00:00Z'),
    })
    expect(after).not.toContain('id="countdown"')
    expect(after).not.toContain('class="cg-candelabra"')
  })

  it('draws Watch live under the flower boat, the links, Good to know under its still life, and the closing', () => {
    expect(html).toMatch(/id="livestream">\s*<div class="cg-boat"/)
    expect(html).toContain('<h2 class="cg-ink">Watch live</h2>')
    expect(html).toContain('>Watch the wedding live</a>')
    expect(html).toContain('<h2 class="cg-ink">Links</h2>')
    expect(html).toMatch(/<div class="cg-still"><div class="cg-art" data-p="3" data-crop="0 0.62 0.66 0.985"/)
    expect(html).toContain('<details><summary>Is there parking?</summary>')
    expect(html).toMatch(
      /<footer class="cg-closing" id="footer" data-part="closing"><div class="cg-art" data-p="2" data-crop="0 0 1 1"/,
    )
    expect(html).toContain('<span>Priya</span> <i>&amp;</i> <span>Rahul</span>')
    expect(html).toContain('Made with Linksmyevent')
    expect(html).toContain('Report this page')
  })

  it('uses the kit’s own letters for the two font choices, with Malayalam and Hindi letters behind them', () => {
    const [easy, modern] = bundle.manifest.fontChoices!
    expect(easy!.query).toContain('family=Mukta')
    expect(modern!.query).toMatch(/family=Jost.*family=Mukta/)
    for (const name of ['--font-display', '--font-body'] as const) {
      expect(easy!.vars[name]).toBe("'Mukta', 'Noto Serif Malayalam', sans-serif")
      expect(modern!.vars[name]).toBe("'Jost', 'Mukta', 'Noto Serif Malayalam', sans-serif")
    }
  })

  it('offers the couple the live map switch only: the kit has no dress colour dots', () => {
    expect(bundle.manifest.options).toEqual(['liveMap'])
  })

  it('live map off or missing: no map, only Directions, as the kit has it', () => {
    expect(withMapsKey(content)).not.toContain('<iframe')
    const off = withMapsKey(switched(content, { liveMap: false }))
    expect(off).not.toContain('<iframe')
    expect(off).not.toContain('class="cg-map"')
    expect(off).toBe(withMapsKey(content))
  })

  it('live map on: a Google map under each celebration, and Directions stays', () => {
    const on = withMapsKey(switched(content, { liveMap: true }))
    const maps = on.match(/<div class="cg-map"><iframe[^>]*>/g) ?? []
    expect(maps).toHaveLength(content.functions.length)
    for (const map of maps) {
      expect(map).toContain('src="https://www.google.com/maps/embed/v1/place?key=test-key&amp;q=')
      expect(map).toContain('loading="lazy"')
      expect(map).toMatch(/title="Map: [^"]+"/)
    }
    expect(on).toMatch(/<\/article>\s*<div class="cg-map">/)
    expect(on.match(/>Directions<\/a>/g) ?? []).toHaveLength(content.functions.length)
  })

  it('ships none of the kit’s sample photos, and the paintings wait for the script (or for no script)', () => {
    expect(Object.keys(bundle.assets).filter((a) => /photo/.test(a))).toEqual([])
    expect(Object.keys(bundle.assets).filter((a) => /garden-\d\.webp$/.test(a))).toHaveLength(4)
    const noscript = html.match(/<noscript>.*?<\/noscript>/s)?.[0] ?? ''
    expect(noscript).toContain('.cg-opening{display:none!important}')
    expect(noscript).toContain(`.cg-art[data-p="1"]{background-image:url(${ASSETS}/garden-1.webp)}`)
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

/** The page with other words in it, served in place of the preview's own; it stands still unless told otherwise. */
async function other(
  content: EventContent,
  reducedMotion: BrowserContextOptions['reducedMotion'] = 'reduce',
): Promise<Page> {
  const html = renderLocal(buildBundle(dir), content, { origin: 'http://localhost' })
  const context = await browser!.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion,
  })
  const page = await context.newPage()
  await page.route('**/render?**', (route) => route.fulfill({ contentType: 'text/html', body: html }))
  await page.goto(base, { waitUntil: 'load' })
  return page
}

const visibility = (page: Page) => page.locator('main.page').evaluate((el) => getComputedStyle(el).visibility)

/** Tap the silk and wait for the opening film to finish (about two and a half seconds, as in the owner's kit). */
async function openInvitation(page: Page) {
  await page.getByRole('button', { name: 'Open the invitation' }).click()
  await page.waitForSelector('#cg-opening.is-gone', { state: 'attached', timeout: 20_000 })
}

/** Bring a part of the page onto the screen, the way a guest scrolls to it. */
async function scrollTo(page: Page, selector: string, offset = 0) {
  await page.evaluate(
    ([s, o]) => {
      const el = document.querySelector(s as string)!
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + (o as number) })
    },
    [selector, offset] as const,
  )
}

const lit = (page: Page, selector: string) => page.locator(`${selector} .cg-flame.is-lit`).count()

describe('Candlelit Garden in a browser', () => {
  it('starts at the top again after a reload', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    await page.evaluate(() => window.scrollTo({ top: 2_000, behavior: 'instant' }))
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(1_000)
    await page.reload({ waitUntil: 'load' })
    await openInvitation(page)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    await page.context().close()
  }, 60_000)

  it('hides the page behind the silk until the guest taps it, then plays the film and paints the garden', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    expect(await visibility(page)).toBe('hidden')
    expect(await page.evaluate(() => document.documentElement.classList.contains('cg-locked'))).toBe(true)
    // The initials sit on the silk, in the stitched script.
    const mono = page.locator('.cg-mono')
    expect(await mono.textContent()).toBe('P&R')
    expect(await mono.evaluate((el) => parseFloat(el.style.fontSize))).toBeGreaterThan(40)
    const started = Date.now()
    await openInvitation(page)
    // The kit plays 0 s to 2.55 s, then fades over 0.8 s.
    expect(Date.now() - started).toBeGreaterThan(2_500)
    expect(await visibility(page)).toBe('visible')
    expect(await page.evaluate(() => document.documentElement.classList.contains('cg-locked'))).toBe(false)
    // The garden is there: painted by the breeze, or standing still where there is no WebGL.
    await expect
      .poll(
        () =>
          page
            .locator('.cg-cover .cg-art')
            .evaluate((el) => !!el.querySelector(':scope > canvas') || el.style.backgroundImage !== ''),
        { timeout: 10_000 },
      )
      .toBe(true)
    // The names are written in, and the cover's two candles light.
    await expect
      .poll(
        () =>
          page
            .locator('.cg-cover .cg-n')
            .first()
            .evaluate((el) => getComputedStyle(el).opacity),
        { timeout: 10_000 },
      )
      .toBe('1')
    await expect.poll(() => lit(page, '.cg-cover'), { timeout: 12_000 }).toBe(2)
    await page.context().close()
  }, 60_000)

  it('lights each celebration’s candles as the guest reaches it; a tap puts one out and lights it again', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    const first = '.cg-fn:first-of-type'
    expect(await lit(page, first)).toBe(0)
    const words = page.locator(`${first} .cg-txt`)
    expect(await words.evaluate((el) => getComputedStyle(el).opacity)).toBe('0')
    await scrollTo(page, first, -120)
    await expect.poll(() => lit(page, `${first} .cg-art`), { timeout: 10_000 }).toBe(2)
    await expect
      .poll(() => words.evaluate((el) => getComputedStyle(el).opacity), { timeout: 10_000 })
      .toBe('1')
    const candle = page.locator(`${first} .cg-art .cg-flame`).first()
    expect(await candle.getAttribute('aria-pressed')).toBe('true')
    await candle.click()
    await expect.poll(() => candle.getAttribute('aria-pressed'), { timeout: 5_000 }).toBe('false')
    await candle.click()
    await expect.poll(() => candle.getAttribute('aria-pressed'), { timeout: 5_000 }).toBe('true')
    // Every candle carries its filmed flame.
    expect(await candle.locator('canvas').count()).toBe(1)
    await page.context().close()
  }, 60_000)

  it('counts down every second, without leading zeros, as the kit does', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    const sec = page.locator('.cg-count b[data-k="sec"]')
    if ((await sec.count()) === 0) return ctx.skip()
    const before = await sec.textContent()
    await expect.poll(() => sec.textContent(), { timeout: 5_000 }).not.toBe(before)
    expect(await page.locator('.cg-count b[data-k="hours"]').textContent()).toMatch(/^\d{1,2}$/)
    await page.context().close()
  }, 40_000)

  it('has the reply form in the page; once sent, the sealed letter takes its place', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    await scrollTo(page, '#rsvp')
    await page.locator('#cg-name').fill('Anu Thomas')
    const coming = page.locator('.cg-pick input[value="coming"]')
    const count = await coming.count()
    for (let i = 0; i < count; i++) await coming.nth(i).check()
    // A chosen answer fills with wine.
    const filled = await page
      .locator('.cg-pick input[value="coming"] + span')
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor)
    expect(filled).toBe('rgb(122, 27, 46)')
    await page.getByRole('button', { name: 'One more' }).click()
    expect(await page.locator('input[name="guestCount"]').inputValue()).toBe('2')
    await page.getByRole('button', { name: 'Send reply' }).click()
    await page.waitForSelector('.cg-sealed:not([hidden])', { timeout: 10_000 })
    expect(await page.locator('.cg-done').textContent()).toBe('Thank you, Anu Thomas.')
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    expect(await page.locator('.cg-sealed img').isVisible()).toBe(true)
    await page.context().close()
  }, 40_000)

  it('fades straight to the page when the film cannot play', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await context.newPage()
    await page.route('**/opening.mp4', (route) => route.abort())
    await page.goto(base, { waitUntil: 'load' })
    expect(await visibility(page)).toBe('hidden')
    await page.getByRole('button', { name: 'Open the invitation' }).click()
    await page.waitForSelector('#cg-opening.is-gone', { state: 'attached', timeout: 15_000 })
    expect(await visibility(page)).toBe('visible')
    await context.close()
  }, 40_000)

  it('goes to the reply after the opening when the link ends in #rsvp', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({}, '#rsvp')
    await openInvitation(page)
    await expect
      .poll(() => page.locator('#rsvp').evaluate((el) => Math.abs(el.getBoundingClientRect().top)), {
        timeout: 5_000,
      })
      .toBeLessThan(4)
    await page.context().close()
  }, 60_000)

  it('skips the opening with reduced motion: every candle is lit, and nothing waits unseen', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('#cg-opening').isVisible()).toBe(false)
    expect(await visibility(page)).toBe('visible')
    const flames = await page.locator('.cg-flame').count()
    expect(flames).toBeGreaterThan(10)
    await expect.poll(() => page.locator('.cg-flame.is-lit').count(), { timeout: 5_000 }).toBe(flames)
    const unseen = await page.evaluate(
      () =>
        [...document.querySelectorAll<HTMLElement>('.cg-w, .cg-ink')].filter(
          (el) => getComputedStyle(el).opacity === '0',
        ).length,
    )
    expect(unseen).toBe(0)
    // The garden stands still: a plain picture, no breeze.
    expect(await page.locator('.cg-cover .cg-art').evaluate((el) => el.style.backgroundImage)).toContain(
      'garden-1.webp',
    )
    expect(await page.locator('.cg-art > canvas').count()).toBe(0)
    expect(await page.locator('.cg-petal').count()).toBe(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.context().close()
  }, 40_000)

  it('shrinks very long names until the cover holds them', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    await page.goto(base.replace(SAMPLE, 'long-names.json'), { waitUntil: 'load' })
    const fits = () =>
      page.evaluate(() => {
        const box = document.querySelector<HTMLElement>('.cg-words')!
        const stage = document.querySelector<HTMLElement>('.cg-stage')!
        const names = [...document.querySelectorAll<HTMLElement>('.cg-cover .cg-n')]
        return (
          box.offsetTop + box.offsetHeight <= stage.clientHeight * 0.69 + 1 &&
          names.every((n) => n.scrollWidth <= n.clientWidth + 1)
        )
      })
    await expect.poll(fits, { timeout: 8_000 }).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await context.close()
  }, 40_000)

  it('keeps a word that is too long for its column on the page', async (ctx) => {
    if (!browser) return ctx.skip()
    const sample = loadSample(SAMPLE)
    const long = 'Sreepadmanabhaswamytemplemandapamauditorium'
    const content = {
      ...sample,
      functions: [{ ...sample.functions[0]!, venueName: long, address: long }],
    }
    const page = await other(content)
    // Measured by its letters: the column hides what runs over, so the page's own width would not show it.
    const over = await page.locator('.cg-fn address').evaluate((el) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      return range.getBoundingClientRect().right - el.closest('.cg-txt')!.getBoundingClientRect().right
    })
    expect(over).toBeLessThanOrEqual(1)
    await page.context().close()
  }, 40_000)

  it('gives Hindi and Malayalam names the kit’s room above and below, so they come out the kit’s size', async (ctx) => {
    if (!browser) return ctx.skip()
    const sample = loadSample(SAMPLE)
    const page = await other({
      ...sample,
      people: { ...sample.people, primary: 'ലക്ഷ്മി', secondary: 'പ്രിയ' },
    })
    const name = page.locator('.cg-cover .cg-n .cg-indic').first()
    // The kit: every span in the names, the Indic letters' own too, has padding .06em 0 .1em.
    const [size, top, bottom] = await name.evaluate((el) => {
      const cs = getComputedStyle(el)
      return [cs.fontSize, cs.paddingTop, cs.paddingBottom].map(parseFloat)
    })
    expect(top! / size!).toBeCloseTo(0.06, 2)
    expect(bottom! / size!).toBeCloseTo(0.1, 2)
    await page.context().close()
  }, 40_000)

  it('“easy for elders” is larger with smaller headings, as in the kit, and the reply row keeps its height', async (ctx) => {
    if (!browser) return ctx.skip()
    const sample = loadSample(SAMPLE)
    const look = (page: Page) =>
      page.evaluate(() => ({
        classes: [...document.documentElement.classList].filter((c) => /^cg-(plain|easy)$/.test(c)).sort(),
        text: parseFloat(getComputedStyle(document.querySelector('.cg-storytext')!).fontSize),
        heading: parseFloat(getComputedStyle(document.querySelector('.cg-story h2')!).fontSize),
        count: document.querySelector<HTMLElement>('.cg-step input')!.offsetHeight,
      }))
    const plain = await other(sample)
    const drawn = await look(plain)
    await plain.context().close()
    const easyPage = await other({ ...sample, look: { ...sample.look, fonts: 'easy' } })
    const easy = await look(easyPage)
    await easyPage.context().close()
    const modernPage = await other({ ...sample, look: { ...sample.look, fonts: 'modern' } })
    const modern = await look(modernPage)
    await modernPage.context().close()
    expect(drawn.classes).toEqual([])
    expect(easy.classes).toEqual(['cg-easy', 'cg-plain'])
    expect(modern.classes).toEqual(['cg-plain'])
    expect(easy.text / drawn.text).toBeCloseTo(1.125, 2)
    expect(easy.heading / drawn.heading).toBeCloseTo(0.66, 2)
    expect(modern.heading / drawn.heading).toBeCloseTo(0.66, 2)
    for (const page of [drawn, easy, modern]) expect(page.count).toBeLessThanOrEqual(52)
  }, 60_000)

  it('leaves only the silk to tap or tab to until it is opened, and the page cannot scroll behind it', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await other(switched(loadSample(SAMPLE), { easyMode: true }), 'no-preference')
    const easy = page.locator('.lme-easy')
    expect(await easy.count()).toBe(1)
    expect(await easy.isVisible()).toBe(false)
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe(
      'Open the invitation',
    )
    await page.mouse.move(195, 400)
    await page.mouse.wheel(0, 900)
    await page.keyboard.press('End')
    // Two frames, so a scroll that was let through would have happened.
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    await openInvitation(page)
    expect(await easy.isVisible()).toBe(true)
    await page.context().close()
  }, 60_000)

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
    const map = page.locator('.cg-map').first()
    await scrollTo(page, '.cg-map')
    expect(await map.isVisible()).toBe(true)
    const box = (await map.locator('iframe').boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(393)
    // 84 of the column's hundredths wide and 230 px tall, as the kit draws it.
    expect(Math.round(box.width)).toBe(Math.round(393 * 0.84))
    expect(Math.round(box.height)).toBe(230)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(393)
    await context.close()
  }, 40_000)

  it('shows the page, the paintings and the reply form without JavaScript', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ javaScriptEnabled: false })
    expect(await page.locator('#cg-opening').isVisible()).toBe(false)
    expect(await visibility(page)).toBe('visible')
    expect(await page.locator('.cg-cover .cg-n').first().isVisible()).toBe(true)
    expect(
      await page.locator('.cg-cover .cg-art').evaluate((el) => getComputedStyle(el).backgroundImage),
    ).toContain('garden-1.webp')
    const name = page.locator('#cg-name')
    await name.scrollIntoViewIfNeeded()
    expect(await name.isVisible()).toBe(true)
    await page.context().close()
  }, 40_000)
})
