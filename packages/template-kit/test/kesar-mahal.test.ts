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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'kesar-mahal')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/kesar-mahal@1.1.0/assets'

/** The page as the page server draws it with a Google Maps key (the local preview has none). */
function withMapsKey(content: EventContent) {
  return renderEventPage({
    bundle: buildBundle(dir),
    content: {
      ...content,
      look: { ...content.look, templateId: 'kesar-mahal', introAnimation: 'none' },
    },
    runtime: {
      eventId: 'evt_preview',
      pageUrl: 'http://localhost/',
      rsvpUrl: '/_rsvp',
      showBadge: true,
      now: new Date('2026-12-25T06:00:00Z'),
      assetBase: '/_t/kesar-mahal@1.1.0',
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
/** The same page with its sections in another order. */
const ordered = (content: EventContent, types: string[]): EventContent => ({
  ...content,
  sections: types.map((type) => ({ type, enabled: true })) as EventContent['sections'],
})
const paintings = (html: string) =>
  [...html.matchAll(/data-petals="\d+"><img src="[^"]*\/(\w+)\.webp"/g)].map((m) => m[1])
/** The rooms and what stands on the lines between them, from top to bottom. */
const walk = (html: string) =>
  [
    // The rooms of the page; the thank-you waits in a <template> with lamps of its own.
    ...html
      .replace(/<template id="lme-thanks">[\s\S]*?<\/template>/, '')
      .matchAll(/class="km-room km-(\w+)|assets\/(car-saffron|car-plum|diya)\.webp|class="(km-night)"/g),
  ].map((m) => m[1] ?? m[2] ?? m[3])

describe('Kesar Mahal (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, now?: Date) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...(now ? { now } : {}) })
  const html = draw(content)

  it('opens with the owner’s film behind the terrace, playing only the seconds the kit names', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain('data-cut="0 7.25"')
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(film).toContain('preload="auto"')
    expect(html).toContain(`<img class="km-still" src="${ASSETS}/opening.webp"`)
    expect(html).toContain('<p class="km-tip">Tap to light the lantern</p>')
    expect(html).toContain('aria-label="Open the invitation"')
    expect(html).toContain('data-part="envelope"')
  })

  it('writes the names in the lantern sky: the hosts, “weds” between the names, the date and the city', () => {
    expect(html).toContain(
      '<p class="km-host km-w" data-part="above-names">With the blessings of the Menon and Nair families</p>',
    )
    expect(html).toContain(
      '<span class="km-w km-nm">Priya</span><i class="km-w">weds</i><span class="km-w km-nm">Rahul</span>',
    )
    expect(html).toContain('<p class="km-when km-w" data-part="date">14 February 2027, Kochi</p>')
    // The palace, the courtyard with its fountain, and the two lantern layers.
    for (const part of ['class="km-palace"', 'class="km-court"', 'class="km-water"', 'km-far', 'km-near'])
      expect(html).toContain(part)
    // The kit writes "&" for the other occasions, and one name stands alone.
    expect(draw(loadSample('engagement.json'))).toContain('<i class="km-w">&amp;</i>')
    expect(draw(loadSample('birthday.json'))).toMatch(/<h1[^>]*><span class="km-w km-nm">Aarav<\/span><\/h1>/)
  })

  it('hangs the cover photo in the first window, with the tagline under it', () => {
    const window = html.match(/<section class="km-hello".*?<\/section>/s)?.[0] ?? ''
    expect(window).toContain(`/${content.cover.photo!.id}/`)
    expect(window.match(/class="km-fl km-[ab] km-swing"/g) ?? []).toHaveLength(2)
    expect(window).toContain('<p class="km-tagline km-w">Two families, one celebration</p>')
  })

  it('gives each celebration its painted window and its details', () => {
    expect(html).toContain('<h2 class="km-w">The<br>celebrations</h2>')
    expect([...html.matchAll(/<article class="km-scene" id="([^"]+)"/g)].map((m) => m[1])).toEqual(
      content.functions.map((fn) => fn.id),
    )
    expect(html).toContain('<h3 class="km-w">Haldi</h3>')
    expect(html).toContain('<p class="km-day">Friday, 12 February</p><p>9:00 am to 12:00 pm</p>')
    // No end time: "onwards", as the kit writes it.
    expect(html).toContain('<p>4:00 pm onwards</p>')
    expect(html).toContain('<b>Menon House</b><br>14 Temple Road, Tripunithura, Kochi')
    expect(html).toContain('<p class="km-note">Dinner will be served from 8 pm.</p>')
    expect(html).toContain('<p class="km-dress"><b>Dress code</b> Yellow</p>')
    expect(html.match(/<\/svg>Directions<\/a>/g) ?? []).toHaveLength(content.functions.length)
    expect(html).toContain('href="/_ics/evt_preview/fn_haldi0001.ics" download')
    expect(html.match(/<\/svg>Add to calendar<\/a>/g) ?? []).toHaveLength(content.functions.length)
  })

  it('names the occasion over the celebrations', () => {
    expect(draw(loadSample('engagement.json'))).toContain('<h2 class="km-w">The<br>engagement</h2>')
    expect(draw(loadSample('anniversary.json'))).toContain('<h2 class="km-w">The<br>anniversary</h2>')
  })

  it('picks the painting from the celebration’s name, as the kit’s list does', () => {
    expect(paintings(html)).toEqual(['haldi', 'mehendi', 'sangeet', 'pheras', 'night'])
    // Any other name takes the next one that is free; after that they go round again.
    const other = named(content, ['Pooja', 'Haldi', 'Baraat', 'Ring ceremony', 'Lunch', 'Vidaai', 'After'])
    expect(paintings(draw(other))).toEqual([
      'mehendi',
      'haldi',
      'sangeet',
      'opening',
      'night',
      'mehendi',
      'haldi',
    ])
    const local = named(content, ['വിവാഹം', 'റിസപ്ഷൻ', 'संगीत', 'मेहंदी', 'സഹസ്രദീപം'])
    expect(paintings(draw(local))).toEqual(['pheras', 'night', 'sangeet', 'mehendi', 'haldi'])
    // The kit's petals and lamps: fourteen petals for haldi, four lamps for the sangeet.
    expect(html).toMatch(/data-petals="14"><img src="[^"]*haldi\.webp" style="object-position:50% 60%"/)
    const sangeet = html.match(/data-petals="4">.*?<\/div>/s)?.[0] ?? ''
    expect(sangeet.match(/class="km-gl"/g) ?? []).toHaveLength(4)
  })

  it('in the kit’s order: jade, the saffron car, rose, the plum car, ochre, the lamp, the night', () => {
    const kit = ordered(content, [
      'cover',
      'functions',
      'story',
      'album',
      'rsvp',
      'livestream',
      'links',
      'faq',
      'countdown',
      'footer',
    ])
    expect(walk(draw(kit))).toEqual(['jade', 'car-saffron', 'rose', 'car-plum', 'ochre', 'diya', 'km-night'])
  })

  it('keeps the couple’s own order: a new room for each change of colour, and always the lamp before the night', () => {
    expect(walk(html)).toEqual([
      'jade',
      'car-saffron',
      'rose',
      'car-plum',
      'jade',
      'car-saffron',
      'ochre',
      'diya',
      'rose',
      'car-plum',
      'ochre',
      'diya',
      'km-night',
    ])
    const order = ['id="story"', 'id="functions"', 'id="rsvp"', 'id="album"', 'id="livestream"', 'id="faq"']
    const at = order.map((id) => html.indexOf(id))
    expect(at.every((n) => n > 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    // No room is left open or drawn twice, and none of the marks reaches the guest.
    expect(html).not.toContain('<!--km:')
    expect(html.match(/<div\b/g)).toHaveLength(html.match(/<\/div>/g)!.length)
  })

  it('puts the story photo in the ivory frame, and draws no empty frames without photos', () => {
    expect(html).toContain('<h2 class="km-w">How it started</h2>')
    expect(html.match(/<div class="km-win"><img[^>]*>/)?.[0]).toContain(`/${content.story!.photo!.id}/`)
    const none = draw(loadSample('no-photos.json'))
    expect(none).toContain('id="story"')
    expect(none).toContain('class="km-tagline km-w"')
    expect(none).not.toContain('class="km-win"')
    expect(none).not.toContain('/_m/')
    expect(none).not.toContain('id="album"')
  })

  it('shows the photos to swipe sideways', () => {
    expect(bundle.manifest.photoSpots).toMatchObject({ cover: true, story: true, gallery: 8 })
    expect(html).toContain(
      '<div class="km-album km-w" tabindex="0" role="group" aria-label="Photos of the couple">',
    )
    expect(html.match(/<figure><img/g) ?? []).toHaveLength(content.album.photos.length)
  })

  it('keeps the reply form the renderer expects, in the kit’s words', () => {
    expect(html).toContain('<h2 class="km-w">Will you<br>be there?</h2>')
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
    expect(html).toMatch(/<p class="km-done"[^>]* hidden>/)
  })

  it('counts the days in the closing night, and stops after the day', () => {
    const before = draw(content, new Date('2027-02-01T06:00:00Z'))
    const night = before.slice(before.indexOf('id="km-night"'))
    expect(night).toContain('<h2 class="km-w">Days to go</h2>')
    expect(night).toContain('data-km-clock="2027-02-14T05:00:00.000Z"')
    expect(night).toContain('<b data-k="days">13</b><span>days</span>')
    expect(draw(content, new Date('2027-02-20T06:00:00Z'))).not.toContain('id="countdown"')
  })

  it('closes in the night: the countdown, the wishes, the names, the lit palace, the badge', () => {
    const wished = draw(switched(content, { wishes: true }))
    const night = wished.slice(wished.indexOf('id="km-night"'))
    const at = ['id="countdown"', 'id="lme-wishes"', 'class="km-bye"', 'class="km-lit"', 'class="km-made"']
    const found = at.map((s) => night.indexOf(s))
    expect(found.every((n) => n > 0)).toBe(true)
    expect([...found].sort((a, b) => a - b)).toEqual(found)
    expect(wished.match(/id="lme-wishes"/g)).toHaveLength(1)
    expect(night).toContain('<p class="km-w">Priya <i>&amp;</i> Rahul</p>')
    expect(night).toContain('Made with Linksmyevent')
    expect(night).toContain('Report this page')
  })

  it('draws Watch live in the turning ring, the links and Good to know', () => {
    expect(html).toContain('<h2 class="km-w">Watch live</h2>')
    expect(html).toMatch(/<a class="km-ring[^>]*>.*?<span>Watch the wedding live<\/span><\/a>/s)
    expect(html).toContain('<h2 class="km-w">Links</h2>')
    expect(html).toContain('<h2 class="km-w">Good<br>to know</h2>')
    expect(html).toContain('<details><summary>Is there parking?</summary>')
  })

  it('offers the couple the live map switch only: the kit has no dress colour dots', () => {
    expect(bundle.manifest.options).toEqual(['liveMap'])
  })

  it('live map off or missing: no map, only Directions, as the kit has it', () => {
    expect(withMapsKey(content)).not.toContain('<iframe')
    const off = withMapsKey(switched(content, { liveMap: false }))
    expect(off).not.toContain('<iframe')
    expect(off).toBe(withMapsKey(content))
  })

  it('live map on: a Google map under each celebration, and Directions stays', () => {
    const on = withMapsKey(switched(content, { liveMap: true }))
    const maps = on.match(/<iframe[^>]*>/g) ?? []
    expect(maps).toHaveLength(content.functions.length)
    for (const map of maps) {
      expect(map).toContain('src="https://www.google.com/maps/embed/v1/place?key=test-key&amp;q=')
      expect(map).toContain('loading="lazy"')
      expect(map).toMatch(/title="Map: [^"]+"/)
    }
    expect(on.match(/<\/svg>Directions<\/a>/g) ?? []).toHaveLength(content.functions.length)
  })

  it('ships none of the kit’s sample photos', () => {
    expect(Object.keys(bundle.assets).filter((a) => /photo/.test(a))).toEqual([])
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

async function phone(options: BrowserContextOptions = {}, hash = '', sample = SAMPLE): Promise<Page> {
  const context = await browser!.newContext({ viewport: { width: 390, height: 844 }, ...options })
  const page = await context.newPage()
  await page.goto(base.replace(SAMPLE, sample) + hash, { waitUntil: 'load' })
  return page
}

const visibility = (page: Page) => page.locator('main.page').evaluate((el) => getComputedStyle(el).visibility)
const locked = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('km-locked'))
const opacity = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => Number(getComputedStyle(el).opacity))

/** Tap the terrace and wait for the opening film to finish (about seven seconds, as in the owner's kit). */
async function openInvitation(page: Page) {
  await page.getByRole('button', { name: 'Open the invitation' }).click()
  await page.waitForSelector('#km-opening.is-gone', { state: 'attached', timeout: 30_000 })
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

/** How many of a canvas's sampled points are painted. */
const painted = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) => {
    const cv = el as HTMLCanvasElement
    const { data } = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height)
    let n = 0
    for (let i = 3; i < data.length; i += 4 * 97) if (data[i]! > 20) n++
    return n
  })

describe('Kesar Mahal in a browser', () => {
  it('hides the page behind the terrace until the guest taps it, then plays the film and brings in the names', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    expect(await visibility(page)).toBe('hidden')
    expect(await locked(page)).toBe(true)
    const started = Date.now()
    await openInvitation(page)
    // The kit plays 0 s to 7.25 s (its last 0.35 s under the fade), then fades over 0.9 s.
    expect(Date.now() - started).toBeGreaterThan(6_900)
    expect(await visibility(page)).toBe('visible')
    expect(await locked(page)).toBe(false)
    for (const name of ['.km-names .km-nm:first-child', '.km-names .km-nm:last-child'])
      await expect.poll(() => opacity(page, name), { timeout: 10_000 }).toBe(1)
    // Lanterns hang in the sky, near and far.
    expect(await painted(page, '#km-far')).toBeGreaterThan(20)
    expect(await painted(page, '#km-near')).toBeGreaterThan(20)
    await page.context().close()
  }, 60_000)

  it('climbs down the palace to the fountain, rolls the car up, and lights the last palace', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    const at = (selector: string) =>
      page.locator(selector).evaluate((el) => (el as HTMLElement).style.transform)
    const top = await at('.km-palace')
    // The fountain on the screen: the palace has moved and the water falls.
    await page.evaluate(() => {
      const gate = document.querySelector<HTMLElement>('.km-gate')!
      window.scrollTo(0, (gate.offsetHeight - window.innerHeight) * 0.75)
    })
    await expect.poll(() => at('.km-palace'), { timeout: 5_000 }).not.toBe(top)
    await expect.poll(() => painted(page, '.km-water'), { timeout: 10_000 }).toBeGreaterThan(0)
    // The first car: small while its line is far below, standing at full size once it is up.
    const scale = () =>
      page
        .locator('.km-car')
        .first()
        .evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a)
    await scrollTo(page, '.km-seam', -700)
    await expect.poll(scale, { timeout: 5_000 }).toBeLessThan(0.95)
    await scrollTo(page, '.km-seam', -200)
    await expect.poll(scale, { timeout: 5_000 }).toBeGreaterThan(0.99)
    // The end: the light has spread over the whole palace.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await expect
      .poll(
        () =>
          page
            .locator('.km-lit .km-on')
            .evaluate((el) => parseFloat((el as HTMLElement).style.getPropertyValue('--r'))),
        { timeout: 10_000 },
      )
      .toBeGreaterThan(120)
    await page.context().close()
  }, 60_000)

  it('brings words in as the guest reaches them', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    const words = '.km-know .km-faq'
    expect(await opacity(page, words)).toBe(0)
    await scrollTo(page, words, -200)
    await expect.poll(() => opacity(page, words), { timeout: 10_000 }).toBe(1)
    await page.context().close()
  }, 60_000)

  it('counts down every second, without leading zeros, as the kit does', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    const sec = page.locator('.km-count b[data-k="sec"]')
    if ((await sec.count()) === 0) return ctx.skip()
    const before = await sec.textContent()
    await expect.poll(() => sec.textContent(), { timeout: 5_000 }).not.toBe(before)
    expect(await page.locator('.km-count b[data-k="hours"]').textContent()).toMatch(/^(0|[1-9]\d?)$/)
    await page.context().close()
  }, 40_000)

  it('has the reply form in the page; once sent, “Thank you” takes its place', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    await scrollTo(page, '#rsvp')
    await page.locator('#km-name').fill('Anu Thomas')
    const coming = page.locator('.km-pick input[value="coming"]')
    const count = await coming.count()
    for (let i = 0; i < count; i++) await coming.nth(i).check()
    await page.getByRole('button', { name: 'One more' }).click()
    expect(await page.locator('input[name="guestCount"]').inputValue()).toBe('2')
    await page.getByRole('button', { name: 'Send reply' }).click()
    await page.waitForSelector('.km-done:not([hidden])', { timeout: 10_000 })
    expect(await page.locator('.km-done').textContent()).toBe('Thank you, Anu Thomas.')
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    await page.context().close()
  }, 40_000)

  it('starts at the top again after a reload, so the film always ends on the lantern sky', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    await scrollTo(page, '#rsvp')
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(1_000)
    await page.reload({ waitUntil: 'load' })
    expect(await locked(page)).toBe(true)
    await openInvitation(page)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    await page.context().close()
  }, 60_000)

  it('breaks a word that is wider than the page instead of running off it', async (ctx) => {
    if (!browser) return ctx.skip()
    const sample = loadSample(SAMPLE)
    const long = 'Sreepadmanabhaswamikshetramkalyanamandapam'
    const html = withMapsKey({
      ...sample,
      functions: [{ ...sample.functions[0]!, name: long, venueName: long }, ...sample.functions.slice(1)],
      links: [{ ...sample.links[0]!, label: long.slice(0, 40) }],
    })
    const context = await browser.newContext({
      viewport: { width: 360, height: 740 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    await page.route('**/render?**', (route) => route.fulfill({ contentType: 'text/html', body: html }))
    await page.goto(base, { waitUntil: 'load' })
    // The guest's "Bigger text" is the widest the letters get.
    await page.evaluate(() => document.documentElement.setAttribute('data-easy', 'true'))
    const past = () =>
      page.evaluate(
        (word) => {
          const main = document.querySelector('main.page')!
          const texts = document.createTreeWalker(main, NodeFilter.SHOW_TEXT)
          const out: string[] = []
          while (texts.nextNode()) {
            const node = texts.currentNode
            if (!node.textContent!.includes(word)) continue
            const range = document.createRange()
            range.selectNodeContents(node)
            for (const r of range.getClientRects())
              if (r.left < 0 || r.right > window.innerWidth) out.push(node.parentElement!.tagName)
          }
          return out
        },
        long.slice(0, 40),
      )
    await expect.poll(past, { timeout: 8_000 }).toEqual([])
    await context.close()
  }, 40_000)

  it('keeps the kit’s space over the names when there is no countdown and no wishes, and under the note', async (ctx) => {
    if (!browser) return ctx.skip()
    const html = withMapsKey(switched(loadSample(SAMPLE), { showCountdown: false, wishes: false }))
    const context = await browser.newContext({
      viewport: { width: 400, height: 860 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    await page.route('**/render?**', (route) => route.fulfill({ contentType: 'text/html', body: html }))
    await page.goto(base, { waitUntil: 'load' })
    const css = (selector: string, name: string) =>
      page
        .locator(selector)
        .first()
        .evaluate((el, n) => getComputedStyle(el).getPropertyValue(n), name)
    // 9cqw of a 400 px column.
    expect(await css('.km-bye', 'margin-top')).toBe('36px')
    expect(await css('.km-form textarea', 'display')).toBe('inline-block')
    expect(await css('.km-w', 'will-change')).toBe('transform, opacity')
    await context.close()
  }, 40_000)

  it('fades straight to the page when the film cannot play', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await context.newPage()
    await page.route('**/opening.mp4', (route) => route.abort())
    await page.goto(base, { waitUntil: 'load' })
    expect(await visibility(page)).toBe('hidden')
    await page.getByRole('button', { name: 'Open the invitation' }).click()
    await page.waitForSelector('#km-opening.is-gone', { state: 'attached', timeout: 15_000 })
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

  it('skips the opening with reduced motion: nothing moves, nothing waits unseen, and the last palace is lit', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('#km-opening').isVisible()).toBe(false)
    expect(await visibility(page)).toBe('visible')
    expect(
      await page.evaluate(
        () =>
          [...document.querySelectorAll('.km-w')].filter((el) => getComputedStyle(el).opacity === '0').length,
      ),
    ).toBe(0)
    expect(await page.locator('.km-pt').count()).toBe(0)
    expect(
      await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length),
    ).toBe(0)
    // The lanterns hang still in the sky.
    await expect.poll(() => painted(page, '#km-far'), { timeout: 5_000 }).toBeGreaterThan(20)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await expect
      .poll(
        () =>
          page.locator('.km-lit .km-on').evaluate((el) => (el as HTMLElement).style.getPropertyValue('--r')),
        { timeout: 5_000 },
      )
      .toBe('125%')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.context().close()
  }, 40_000)

  it('shrinks very long names until the sky above the palace holds them', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' }, '', 'long-names.json')
    const fits = () =>
      page.evaluate(() => {
        const box = document.querySelector<HTMLElement>('.km-names')!
        const stage = document.querySelector<HTMLElement>('.km-stage')!
        const names = [...document.querySelectorAll<HTMLElement>('.km-names .km-nm')]
        return (
          box.offsetTop + box.offsetHeight <= stage.clientHeight * 0.67 + 1 &&
          names.every((n) => n.scrollWidth <= n.clientWidth + 1)
        )
      })
    await expect.poll(fits, { timeout: 8_000 }).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.context().close()
  }, 40_000)

  it('live map on: the map’s frame is on screen in the column and nothing scrolls sideways', async (ctx) => {
    if (!browser) return ctx.skip()
    const html = withMapsKey(switched(loadSample(SAMPLE), { liveMap: true }))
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
    await scrollTo(page, '.km-scene iframe')
    const box = (await page.locator('.km-scene iframe').first().boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(393)
    expect(Math.round(box.height)).toBe(230)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(393)
    await context.close()
  }, 40_000)

  it('ends with the palace and keeps “Report this page” clear of the “Bigger text” button', async (ctx) => {
    if (!browser) return ctx.skip()
    const html = withMapsKey(switched(loadSample(SAMPLE), { easyMode: true }))
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    await page.route('**/render?**', (route) => route.fulfill({ contentType: 'text/html', body: html }))
    await page.goto(base, { waitUntil: 'load' })
    await page.locator('.lme-easy').click()
    const gap = () =>
      page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight)
        const box = (s: string) => document.querySelector(s)!.getBoundingClientRect()
        return {
          clear: box('.lme-easy').top - box('.km-made p').bottom,
          strip: document.documentElement.scrollHeight - window.scrollY - box('main.page').bottom,
        }
      })
    await expect.poll(async () => (await gap()).clear, { timeout: 5_000 }).toBeGreaterThanOrEqual(0)
    expect(Math.abs((await gap()).strip)).toBeLessThanOrEqual(1)
    // The kit's own bigger letters, not a zoomed page.
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('20px')
    await context.close()
  }, 40_000)

  it('shows the names, the palace and the reply form without JavaScript, with no heading cut off', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ javaScriptEnabled: false })
    expect(await page.locator('#km-opening').isVisible()).toBe(false)
    expect(await visibility(page)).toBe('visible')
    expect(await page.locator('.km-names .km-nm').first().isVisible()).toBe(true)
    expect(await page.locator('.km-palace').isVisible()).toBe(true)
    expect(await page.locator('.km-days h2').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(
      true,
    )
    const name = page.locator('#km-name')
    await name.scrollIntoViewIfNeeded()
    expect(await name.isVisible()).toBe(true)
    await page.context().close()
  }, 40_000)
})
