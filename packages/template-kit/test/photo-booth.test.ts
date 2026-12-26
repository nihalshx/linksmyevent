import { join } from 'node:path'
import type { Server } from 'node:http'
import type { EventContent } from '@linksmyevent/content'
import type { Browser, BrowserContextOptions, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildBundle } from '../src/bundle'
import { launchBrowser } from '../src/check/browser'
import { renderEventPage } from '@linksmyevent/renderer'
import { renderLocal } from '../src/local-render'
import { startPreview } from '../src/preview'
import { loadSample } from '../src/samples'

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'photo-booth')
const SAMPLE = 'wedding-5-functions.json'
// A fixed day, so the countdown always starts from the same number.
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
const booth = (html: string) => html.match(/<div class="pb-booth"[\s\S]*?<main/)?.[0] ?? ''
const collage = (html: string) => html.match(/<header class="pb-collage"[\s\S]*?<\/header>/)?.[0] ?? ''

describe('Photo Booth (markup)', () => {
  const content = loadSample(SAMPLE)
  const html = render(SAMPLE)

  it('opens with the booth: the heart to press, the names, the strip in the slot and Open invitation', () => {
    const opening = booth(html)
    expect(opening).toContain('id="pb-booth" data-part="envelope"')
    // The opening is code, not a film.
    expect(html).not.toContain('<video')
    expect(opening).toContain('src="/_t/photo-booth@1.0.1/assets/plate.webp"')
    expect(opening).toMatch(
      /<button class="pb-heartbtn" type="button" data-pb="heart" aria-label="Press the button to open"><img src="\/_t\/photo-booth@1\.0\.1\/assets\/heart\.webp"[^>]*><span>Press the<br>Button<\/span><\/button>/,
    )
    expect(opening).toContain('aria-label="Press the photo booth button"')
    expect(opening).toContain('<p class="pb-kick" data-part="above-names">We are getting married!</p>')
    expect(opening).toMatch(
      /<p class="pb-names" data-part="names"><span>Priya<\/span><span class="pb-amp">&amp;<\/span><span>Rahul<\/span><\/p>/,
    )
    expect(opening).toMatch(/<button class="pb-open" type="button" data-pb="open">Open invitation<\/button>/)
  })

  it('prints the couple’s first four photos on the strip, in the booth and in the collage, with the date', () => {
    for (const part of [booth(html), collage(html)]) {
      const frames = part.match(/<div class="pb-ph">.*?<\/div>/g) ?? []
      expect(frames).toHaveLength(4)
      content.album.photos.slice(0, 4).forEach((photo, i) => {
        expect(frames[i]).toContain(`<img src="/_m/evt_preview/${photo.id}/400.webp"`)
      })
      expect(part).toContain('<p class="pb-dt">14.02.2027</p>')
    }
    // The kit's sample photos are not part of the design.
    expect(html).not.toMatch(/assets\/photo\d\.webp/)
    // The kit page has no gallery section, and no guest can choose a file.
    expect(html).not.toContain('id="album"')
    expect(html).not.toContain('type="file"')
  })

  it('keeps the strip’s four frames dark when the couple has no photos', () => {
    const bare = render('no-photos.json')
    for (const part of [booth(bare), collage(bare)]) {
      expect(part.match(/<div class="pb-ph"><\/div>/g)).toHaveLength(4)
      expect(part).not.toContain('/_m/')
    }
  })

  it('builds the collage: Save the Date, the heart with the date and the city, the disc with the first initial', () => {
    const art = collage(html)
    for (const name of [
      'plate',
      'calla',
      'mimosa',
      'carnation',
      'scrap1',
      'scrap2',
      'scrap3',
      'heart',
      'disc',
    ])
      expect(art).toContain(`/_t/photo-booth@1.0.1/assets/${name}.webp`)
    expect(art).toContain('<p class="pb-sod">Save the<br>Date</p>')
    expect(art).toMatch(/<span aria-hidden="true">14\.02\.2027<\/span><span>Kochi<\/span><\/p>/)
    expect(art).toContain('<span class="pb-ini" aria-hidden="true">P</span>')
    expect(art).toContain('TAP TO PLAY')
    // The play button waits hidden until the page has the couple's song.
    expect(art).toMatch(
      /<button type="button" data-pb="disc-btn" aria-label="Play our song" hidden><\/button>/,
    )
  })

  it('counts down to the day, then says the couple’s line (or "Formal invitation to follow")', () => {
    expect(html).toMatch(/<div class="pb-cd pb-rv" data-countdown-clock="2027-02-14T05:00:00.000Z">/)
    expect(html).toContain('<b data-unit="days">44</b><small>Days</small>')
    expect(html).toContain('The countdown has begun')
    expect(html.match(/class="pb-formal/g)).toHaveLength(1)
    expect(html).toContain('<p class="pb-formal pb-rv">Two families, one celebration</p>')
    // The countdown off: the line is still drawn, once, after the collage.
    const bare = without(SAMPLE, 'countdown')
    expect(bare).not.toContain('id="countdown"')
    expect(bare.match(/class="pb-formal/g)).toHaveLength(1)
    // No line of their own: the kit's words.
    const plain = renderContent({ ...content, cover: {} })
    expect(plain).toContain('<p class="pb-formal is-kit pb-rv">Formal invitation to follow</p>')
  })

  it('gives every function the kit’s venue block: place, address, day and time, View on map', () => {
    for (const fn of content.functions) expect(html).toContain(`<div class="pb-venue pb-rv" id="${fn.id}">`)
    expect(html.match(/>View on map</g)).toHaveLength(content.functions.length)
    expect(html).toContain('<p class="pb-v-time">Sunday, 14 February 2027 · 10:30 am to 1:00 pm</p>')
    // One function: the kit's own label.
    const one = renderContent({ ...content, functions: content.functions.slice(0, 1) })
    expect(one).toContain('<p class="pb-lab">The celebration</p>')
  })

  it('keeps the reply form the renderer expects, in the kit’s words', () => {
    expect(html).toMatch(/<form[^>]*data-rsvp/)
    for (const fn of content.functions) expect(html).toContain(`name="fn-${fn.id}"`)
    expect(html).toContain('Kindly reply')
    expect(html).toContain('Let us know if you can join us by 31 January 2027')
    expect(html).toContain('aria-label="Open the RSVP card"')
    expect(html).toContain('Joyfully accepts')
    expect(html).toContain('Regretfully declines')
    const guests = html.match(/<select id="pb-guests" name="guestCount">[\s\S]*?<\/select>/)?.[0] ?? ''
    expect(guests.match(/<option>/g)).toHaveLength(content.rsvp.maxGuestsPerReply)
    expect(html).toContain('href="https://linksmyevent.com/privacy"')
    // What the product does not build: no address sheet, no gifts.
    expect(html).not.toContain('Share your address')
  })

  it('leaves out what has nothing to show, and the booth in the editor’s preview', () => {
    const small = render('birthday.json')
    expect(small).not.toContain('id="livestream"')
    expect(small).not.toContain('id="faq"')
    // One name: no "&".
    expect(booth(small)).toMatch(/<p class="pb-names" data-part="names"><span>Aarav<\/span><\/p>/)
    expect(small).toContain('We are celebrating!')
    expect(render('engagement.json')).toContain('We are getting engaged!')
    // Long names step down in size.
    expect(render('long-names.json')).toMatch(/<p class="pb-names is-long/)
    // The closing: the names, Go back (offered by the script), the badge.
    expect(html).toMatch(/<p class="pb-names2 pb-rv"><span>Priya<\/span> &amp; <span>Rahul<\/span><\/p>/)
    expect(html).toMatch(
      /<button class="pb-back pb-rv" type="button" data-pb="back" hidden>Go back<\/button>/,
    )
    expect(html).toContain('Made with Linksmyevent')
  })
})

/** The page as the page server draws it (it has a Maps key), with the couple's "live Google map" switch set. */
function withLiveMap(liveMap: boolean | undefined, change: (c: EventContent) => EventContent = (c) => c) {
  const content = change(loadSample(SAMPLE))
  return renderEventPage({
    bundle: buildBundle(dir),
    content: {
      ...content,
      look: { ...content.look, templateId: 'photo-booth', introAnimation: 'none' },
      settings: { ...content.settings, liveMap },
    },
    runtime: {
      eventId: 'evt_preview',
      pageUrl: 'http://localhost/',
      rsvpUrl: '/_rsvp',
      mapsEmbedKey: 'test-key',
      showBadge: true,
      now: NOW,
      assetBase: '/_t/photo-booth@1.0.1',
      runtimeBase: '/_lme',
      icsBase: '/_ics/evt_preview',
      reportUrl: 'https://linksmyevent.com/report',
      mediaUrl: (ref, w) => `/_m/evt_preview/${ref.id}/${w}.webp`,
    },
  })
}

describe('Photo Booth: the couple’s live Google map switch', () => {
  const content = loadSample(SAMPLE)

  it('lists the switch in its manifest', () => {
    expect(buildBundle(dir).manifest.options).toEqual(['liveMap'])
  })

  it('draws no map, exactly as before, when the switch is off or was never set', () => {
    const off = withLiveMap(false)
    expect(off).not.toContain('<iframe')
    expect(off).not.toContain('pb-live-map"')
    expect(off.match(/>View on map</g)).toHaveLength(content.functions.length)
    // Off and never set give the same page, but for the setting in the page's own data.
    expect(withLiveMap(undefined)).toBe(off)
    // And the venue block is the one the design had before the switch.
    expect(off).toMatch(
      /<p class="pb-v-time">[^<]+<\/p>\n(?: {6}<p class="pb-v-addr pb-v-more">[^<]+<\/p>\n)* {6}<a class="pb-map"/,
    )
  })

  it('draws a live Google map of each venue with a place, once, above View on map, when it is on', () => {
    const html = withLiveMap(true)
    const maps =
      html.match(/<div class="pb-live-map"><iframe [^>]*><\/iframe><\/div>\n\s*<a class="pb-map"/g) ?? []
    // Five functions at five places in the sample.
    expect(maps).toHaveLength(5)
    for (const map of maps) {
      expect(map).toContain('src="https://www.google.com/maps/embed/v1/place?key=test-key&amp;q=')
      expect(map).toContain('loading="lazy"')
      expect(map).toContain('referrerpolicy="no-referrer-when-downgrade"')
    }
    expect(html).toContain('title="Map to Grand Hyatt Kochi Bolgatty"')
    // Directions stay for every function.
    expect(html.match(/>View on map</g)).toHaveLength(content.functions.length)
  })

  it('shows one map for functions that share a venue, and none without a Maps key', () => {
    const shared = withLiveMap(true, (c) => {
      const first = c.functions[0]!
      return {
        ...c,
        functions: c.functions.map((fn) => ({
          ...fn,
          venueName: first.venueName,
          address: first.address,
          mapPlace: undefined,
        })),
      }
    })
    expect(shared.match(/<iframe /g)).toHaveLength(1)
    expect(shared.match(/>View on map</g)).toHaveLength(content.functions.length)
    // The local preview has no key: the page is as drawn.
    const local = renderContent({ ...content, settings: { ...content.settings, liveMap: true } })
    expect(local).not.toContain('<iframe')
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

/** One second of silence, so the song can really play. */
function silence(): Buffer {
  const rate = 8000
  const wav = Buffer.alloc(44 + rate)
  wav.write('RIFF', 0)
  wav.writeUInt32LE(36 + rate, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(rate, 24)
  wav.writeUInt32LE(rate, 28)
  wav.writeUInt16LE(1, 32)
  wav.writeUInt16LE(8, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(rate, 40)
  wav.fill(128, 44)
  return wav
}

async function phone(options: BrowserContextOptions = {}, hash = '', withSong = false): Promise<Page> {
  const context = await browser!.newContext({ viewport: { width: 390, height: 844 }, ...options })
  const page = await context.newPage()
  if (withSong) {
    // The page as the page server sends it when the couple chose a song: its own button and audio.
    await page.route('**/render?*', async (route) => {
      const response = await route.fetch({ maxRetries: 3 })
      const body = (await response.text()).replace(
        '</main>',
        '<button type="button" class="lme-song" data-lme-song aria-pressed="false" hidden><span data-lme-song-label>Play our song</span></button>' +
          '<audio data-lme-song-audio preload="none" loop src="/song.wav"></audio></main>',
      )
      await route.fulfill({ response, body })
    })
    await page.route('**/song.wav', (route) =>
      route.fulfill({ status: 200, contentType: 'audio/wav', body: silence() }),
    )
  }
  await page.goto(base + hash, { waitUntil: 'load' })
  return page
}

const pageShows = (page: Page) => page.locator('main.page').evaluate((el) => getComputedStyle(el).visibility)
const opacityOf = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).opacity)
const locked = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('pb-locked'))
/** Bring a part of the page to the upper half of the screen. */
const bringUp = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 200))
/** How far down its slot the strip has come (0 = still inside). */
const stripOut = (page: Page) =>
  page.locator('.pb-strip').evaluate((el) => {
    const slot = el.parentElement!.getBoundingClientRect()
    return Math.round(el.getBoundingClientRect().bottom - slot.top)
  })

/** Press the heart and wait for the strip to print and "Open invitation" to arrive (about 5.5 s, as in the kit). */
async function press(page: Page) {
  // The heart breathes, so it is never still: press it as a finger would.
  await page.getByRole('button', { name: 'Press the button to open' }).click({ force: true })
  await page.waitForSelector('.pb-open.on', { timeout: 15_000 })
}
/** Then open the invitation and wait for the booth to fade away (1.5 s of petals, then 1.1 s). */
async function openInvitation(page: Page) {
  await press(page)
  await page.getByRole('button', { name: 'Open invitation' }).click({ force: true })
  await page.waitForSelector('#pb-booth.is-gone', { state: 'attached', timeout: 15_000 })
}

describe('Photo Booth in a browser', () => {
  it('hides the page behind the booth; a press steps the plate back, shows the names and prints the strip', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    expect(await pageShows(page)).toBe('hidden')
    expect(await locked(page)).toBe(true)
    expect(await opacityOf(page, '.pb-top')).toBe('0')
    expect(await opacityOf(page, '.pb-open')).toBe('0')
    expect(await stripOut(page)).toBeLessThanOrEqual(0)
    const wide = await page.locator('.pb-pw').evaluate((el) => el.getBoundingClientRect().width)
    await press(page)
    // The plate is smaller and higher, the names are there, the strip hangs out of the slot.
    const stepped = await page.locator('.pb-pw').evaluate((el) => el.getBoundingClientRect())
    expect(stepped.width).toBeLessThan(wide * 0.8)
    expect(Math.round(stepped.top)).toBe(Math.round(844 * 0.18))
    expect(await opacityOf(page, '.pb-top')).toBe('1')
    expect(await opacityOf(page, '.pb-heartbtn')).toBe('0')
    expect(await stripOut(page)).toBeGreaterThan(150)
    // Still the booth: the page waits for "Open invitation".
    expect(await pageShows(page)).toBe('hidden')
    await page.context().close()
  }, 40_000)

  it('opens the invitation under falling petals: the booth goes away and the collage lands', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await press(page)
    await page.getByRole('button', { name: 'Open invitation' }).click({ force: true })
    // Thirteen rose petals drift down over the booth first.
    await expect.poll(() => page.locator('.pb-petals img').count(), { timeout: 3000 }).toBe(13)
    await page.waitForSelector('#pb-booth.is-gone', { state: 'attached', timeout: 15_000 })
    expect(await pageShows(page)).toBe('visible')
    expect(await page.locator('#pb-booth').isVisible()).toBe(false)
    expect(await locked(page)).toBe(false)
    // The ten pieces land one after another (240 ms apart).
    await expect.poll(() => opacityOf(page, '.pb-c-plate'), { timeout: 5000 }).toBe('1')
    await expect.poll(() => opacityOf(page, '.pb-c-disc'), { timeout: 8000 }).toBe('1')
    // The petals are cleared away once they have fallen.
    await expect.poll(() => page.locator('.pb-petals').count(), { timeout: 15_000 }).toBe(0)
    // No song on this page: the disc is only a picture and plays nothing.
    expect(await page.locator('[data-pb="disc-btn"]').isVisible()).toBe(false)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.context().close()
  }, 60_000)

  it('pops the reply card out of the envelope, opens the form from it, and closes it again', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    await bringUp(page, '.pb-env')
    const lift = () =>
      page.locator('.pb-e-card').evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42)
    // In view: the card rises to 13% above its place.
    await expect.poll(lift, { timeout: 6000 }).toBeLessThan(-20)
    const sheet = page.locator('#pb-sheet')
    expect(await sheet.isVisible()).toBe(false)
    await page.getByRole('button', { name: 'Open the RSVP card' }).click({ force: true })
    await expect.poll(() => sheet.isVisible(), { timeout: 5000 }).toBe(true)
    expect(await sheet.getAttribute('role')).toBe('dialog')
    const name = page.locator('#pb-name')
    await name.fill('Meera')
    expect(await name.inputValue()).toBe('Meera')
    await page.getByRole('button', { name: 'Close' }).click()
    expect(await sheet.isVisible()).toBe(false)
    // "RSVP now" opens it too.
    await page.getByRole('button', { name: 'RSVP now' }).click()
    await expect.poll(() => sheet.isVisible(), { timeout: 5000 }).toBe(true)
    await page.keyboard.press('Escape')
    expect(await sheet.isVisible()).toBe(false)
    await page.context().close()
  }, 60_000)

  it('thanks the guest after the reply is saved and leaves a line on the page', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await page.route('**/_rsvp', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '{"message":"Saved."}' }),
    )
    await openInvitation(page)
    await bringUp(page, '.pb-env')
    await page.getByRole('button', { name: 'RSVP now' }).click()
    const sheet = page.locator('#pb-sheet')
    await expect.poll(() => sheet.isVisible(), { timeout: 5000 }).toBe(true)
    await page.fill('#pb-name', 'Meera')
    for (const yes of await page.locator('.pb-choice label:first-child').all()) await yes.click()
    await page.selectOption('#pb-guests', '2')
    await page.getByRole('button', { name: 'Send reply' }).click()
    await expect
      .poll(() => page.locator('.pb-thanks').textContent(), { timeout: 5000 })
      .toBe('Thank you! We can’t wait to celebrate with you.')
    // The sheet closes by itself after 2.4 seconds.
    await expect.poll(() => sheet.isVisible(), { timeout: 6000 }).toBe(false)
    expect(await page.locator('.pb-r-done').textContent()).toBe(
      'Thank you, Meera. We’ll see you there (2 guests).',
    )
    expect(await page.locator('.pb-r-btn').textContent()).toBe('Change reply')
    await page.context().close()
  }, 60_000)

  it('opens the reply form after the opening when the link ends in #rsvp', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({}, '#rsvp')
    await openInvitation(page)
    await expect.poll(() => page.locator('#pb-sheet').isVisible(), { timeout: 5000 }).toBe(true)
    await page.context().close()
  }, 60_000)

  it('plays the couple’s song from the disc, which spins, and hides the page’s own song button', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({}, '', true)
    await openInvitation(page)
    await expect.poll(() => opacityOf(page, '.pb-c-disc'), { timeout: 8000 }).toBe('1')
    expect(await page.locator('.lme-song').isVisible()).toBe(false)
    const playing = () => page.locator('audio').evaluate((a: HTMLAudioElement) => !a.paused)
    await page.getByRole('button', { name: 'Play our song' }).click({ force: true })
    await expect.poll(playing, { timeout: 5000 }).toBe(true)
    await expect.poll(() => page.locator('.pb-c-disc.playing').count(), { timeout: 3000 }).toBe(1)
    const spinning = () =>
      page.locator('.pb-c-disc > img').evaluate((el) =>
        el
          .getAnimations()
          .map((a) => a.playState)
          .join(),
      )
    await expect.poll(() => spinning(), { timeout: 5000 }).toBe('running')
    await page.getByRole('button', { name: 'Pause our song' }).click({ force: true })
    await expect.poll(playing, { timeout: 5000 }).toBe(false)
    // The disc stops on the audio's own "pause" event, which the browser sends a moment after the audio is paused.
    await expect.poll(() => page.locator('.pb-c-disc.playing').count(), { timeout: 5000 }).toBe(0)
    await expect.poll(() => spinning(), { timeout: 5000 }).toBe('paused')
    await page.context().close()
  }, 60_000)

  it('goes back to the booth from the end of the page, ready to be pressed again', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    // As in the kit, Go back waits until the collage has landed.
    await expect.poll(() => opacityOf(page, '.pb-c-disc'), { timeout: 8000 }).toBe('1')
    await page.waitForTimeout(500)
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
    await page.getByRole('button', { name: 'Go back' }).click({ force: true })
    await expect.poll(() => page.locator('#pb-booth').isVisible(), { timeout: 5000 }).toBe(true)
    await expect.poll(() => page.locator('.pb-flash').count(), { timeout: 5000 }).toBe(0)
    expect(await pageShows(page)).toBe('hidden')
    expect(await locked(page)).toBe(true)
    expect(await opacityOf(page, '.pb-top')).toBe('0')
    expect(await opacityOf(page, '.pb-open')).toBe('0')
    expect(await stripOut(page)).toBeLessThanOrEqual(0)
    await expect.poll(() => opacityOf(page, '.pb-heartbtn'), { timeout: 5000 }).toBe('1')
    // And the whole opening plays again.
    await openInvitation(page)
    expect(await pageShows(page)).toBe('visible')
    await page.context().close()
  }, 90_000)

  it('fits the live map in its frame on a 393 px phone, with no sideways scroll', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({
      viewport: { width: 393, height: 852 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    // Google's own map needs a real key; only the frame is under test.
    await page.route('https://www.google.com/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>map</title>' }),
    )
    await page.route('**/render?sample=live-map', (route) =>
      route.fulfill({ contentType: 'text/html', body: withLiveMap(true) }),
    )
    await page.goto(base.replace(/sample=.*/, 'sample=live-map'), { waitUntil: 'load' })
    const frame = page.locator('.pb-live-map').first()
    await frame.scrollIntoViewIfNeeded()
    expect(await frame.isVisible()).toBe(true)
    const box = (await frame.boundingBox())!
    // The column less its sides (8% each), three wide to two high, in the button's thin gold line.
    expect(Math.round(box.width)).toBe(Math.round(393 * 0.84))
    expect(Math.round(box.height)).toBe(Math.round((393 * 0.84 * 2) / 3))
    const inner = (await frame.locator('iframe').boundingBox())!
    expect(Math.round(inner.width)).toBe(Math.round(box.width) - 2)
    expect(await frame.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe('1px')
    // View on map still follows it.
    const button = (await page.locator('.pb-venue .pb-map').first().boundingBox())!
    expect(button.y).toBeGreaterThan(box.y + box.height)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(393)
    await context.close()
  }, 30_000)

  it('skips the opening with reduced motion and keeps nothing hidden', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('#pb-booth').isVisible()).toBe(false)
    expect(await pageShows(page)).toBe('visible')
    expect(await locked(page)).toBe(false)
    expect(await page.locator('.pb-petals').count()).toBe(0)
    const hiding = await page.evaluate(
      () =>
        [...document.querySelectorAll<HTMLElement>('.pb-pc, .pb-rv')].filter(
          (el) => !el.hidden && getComputedStyle(el).opacity === '0',
        ).length,
    )
    expect(hiding).toBe(0)
    // Nothing to go back to.
    expect(await page.getByRole('button', { name: 'Go back' }).count()).toBe(0)
    // The reply form still opens, at once.
    await bringUp(page, '.pb-env')
    await page.getByRole('button', { name: 'RSVP now' }).click()
    await expect.poll(() => page.locator('#pb-sheet').isVisible(), { timeout: 2000 }).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.context().close()
  }, 30_000)

  it('shows the page, the collage and the reply form without JavaScript', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ javaScriptEnabled: false })
    expect(await page.locator('#pb-booth').isVisible()).toBe(false)
    expect(await pageShows(page)).toBe('visible')
    expect(await opacityOf(page, '.pb-c-heart')).toBe('1')
    expect(await opacityOf(page, '.pb-cd-h')).toBe('1')
    const name = page.locator('#pb-sheet input[name="name"]')
    await name.scrollIntoViewIfNeeded()
    expect(await name.isVisible()).toBe(true)
    // What needs a script is not offered.
    expect(await page.getByRole('button', { name: 'RSVP now' }).count()).toBe(0)
    expect(await page.getByRole('button', { name: 'Go back' }).count()).toBe(0)
    await page.context().close()
  }, 30_000)
})
