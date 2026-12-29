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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'raj-bagh')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/raj-bagh@1.1.0/assets'

/** The page as the page server draws it with a Google Maps key (the local preview has none). */
function withMapsKey(content: EventContent) {
  return renderEventPage({
    bundle: buildBundle(dir),
    content: { ...content, look: { ...content.look, templateId: 'raj-bagh', introAnimation: 'none' } },
    runtime: {
      eventId: 'evt_preview',
      pageUrl: 'http://localhost/',
      rsvpUrl: '/_rsvp',
      showBadge: true,
      now: new Date(),
      assetBase: '/_t/raj-bagh@1.1.0',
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
const halls = (html: string) => [...html.matchAll(/class="rj-hall[^"]*" id="([^"]+)"/g)].map((m) => m[1])
const scenes = (html: string) => [...html.matchAll(/data-rj-scene="([a-z]+)"/g)].map((m) => m[1])

describe('Raj Bagh (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const local = (c: EventContent) => renderLocal(bundle, c, { origin: 'http://localhost' })
  const html = local(content)

  it('opens with the owner’s film behind the palace doors, playing only the seconds the kit names', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain('data-cut="0 5.6"')
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain(`<img class="rj-still" src="${ASSETS}/opening.webp"`)
    expect(html).toContain('<p class="rj-tip">Tap to enter</p>')
    expect(html).toContain('aria-label="Open the invitation"')
  })

  it('puts the kit’s gold emblem on the doors’ seal where the kit places it (this kit has no initials)', () => {
    expect(html).toContain(
      '<span class="rj-mono" data-at=".5 .6 .02" aria-hidden="true"><span class="rj-back"></span><span class="rj-emblem"></span></span>',
    )
  })

  it('welcomes with the hosts, the names around a small “&”, and the day with the city', () => {
    expect(html).toContain('>With the blessings of the Menon and Nair families</p>')
    expect(html).toMatch(
      /<h1 data-part="names"><span class="rj-n rj-w rj-nm">Priya<\/span> <i class="rj-w">&amp;<\/i> <span class="rj-n rj-w rj-nm">Rahul<\/span><\/h1>/,
    )
    expect(html).toContain('>14 February 2027, Kochi</p>')
  })

  it('gives every function its own hall, in the hall that suits its name', () => {
    for (const fn of content.functions) expect(html).toContain(`class="rj-hall" id="${fn.id}"`)
    // Haldi, Mehendi, Sangeet, Wedding, Reception
    expect(scenes(html)).toEqual(['haldi', 'mehendi', 'sangeet', 'pheras', 'lamps'])
    expect(html).toContain('<p class="rj-day rj-w">Friday, 12 February</p>')
    expect(html).toContain('<p class="rj-w">9:00 am to 12:00 pm</p>')
    expect(html).toContain('<p class="rj-w">4:00 pm onwards</p>')
    expect(html).toContain('<b>Dress code</b><br>Yellow</p>')
    expect(html.match(/>Directions<\/a>/g) ?? []).toHaveLength(content.functions.length)
    expect(html.match(/download aria-label="Add to calendar: /g) ?? []).toHaveLength(content.functions.length)
  })

  it('gives any other name the next hall that is free, counted as the kit counts', () => {
    const named = (names: string[]) =>
      local({
        ...content,
        functions: names.map((name, i) => ({ ...content.functions[0]!, id: `fn_test000${i}`, name })),
      })
    // garden and lamps are free first; the Baraat keeps its elephant.
    expect(scenes(named(['Brunch', 'Baraat', 'Farewell']))).toEqual(['garden', 'baraat', 'lamps'])
    expect(named(['Baraat'])).toContain('data-f="0,0,622,720"')
    expect(named(['Baraat'])).toContain('data-f="622,0,658,720"')
    expect(scenes(named(['Ring ceremony', 'Nikah', 'Cocktail night']))).toEqual([
      'garden',
      'pheras',
      'sangeet',
    ])
  })

  it('walks in the couple’s order and leaves out every hall that has nothing to show', () => {
    expect(halls(html)).toEqual([
      'cover',
      'invitation',
      'story',
      ...content.functions.map((fn) => fn.id),
      'reply',
      'photos',
      'know',
      'footer',
    ])
    const bare = local({
      ...content,
      cover: {},
      story: { ...content.story!, text: '' },
      album: { ...content.album, photos: [] },
      livestream: undefined,
      links: [],
      faq: [],
    })
    expect(halls(bare)).toEqual(['cover', ...content.functions.map((fn) => fn.id), 'reply', 'footer'])
  })

  it('keeps Watch live, Good to know and Links in one hall, in the kit’s order', () => {
    expect(html.match(/id="know"/g) ?? []).toHaveLength(1)
    const live = html.indexOf('<section id="livestream">')
    const faq = html.indexOf('<section id="faq">')
    const links = html.indexOf('<section id="links">')
    expect(live).toBeGreaterThan(0)
    expect(faq).toBeGreaterThan(live)
    expect(links).toBeGreaterThan(faq)
    const onlyLinks = local({ ...content, livestream: undefined, faq: [] })
    expect(onlyLinks).toContain('<section id="links">')
    expect(onlyLinks).not.toContain('<section id="faq">')
  })

  it('counts the days in the closing hall, and makes room for the emblem when the countdown is off', () => {
    expect(html).toMatch(/<footer class="rj-hall rj-night rj-end rj-counting"/)
    expect(html).toMatch(/role="timer" data-rj-clock="2027-02-14T05:00:00.000Z"/)
    const off = local(switched(content, { showCountdown: false }))
    expect(off).toMatch(/<footer class="rj-hall rj-night rj-end"/)
    expect(off).not.toContain('data-rj-clock')
    const past = renderLocal(bundle, content, { origin: 'http://localhost', now: new Date('2027-03-01') })
    expect(past).not.toContain('data-rj-clock')
  })

  it('shows the cover photo, the story photo and up to eight photos to swipe', () => {
    expect(bundle.manifest.photoSpots).toMatchObject({ cover: true, story: true, gallery: 8 })
    expect(html.match(/<div class="rj-port rj-w">/g) ?? []).toHaveLength(2)
    expect(html.match(/<figure>/g) ?? []).toHaveLength(content.album.photos.length)
  })

  it('sets every title of the couple’s as the kit does, with nothing added to break it sooner', () => {
    const named = local({ ...content, functions: [{ ...content.functions[0]!, name: 'Ring ceremony' }] })
    expect(named).toContain('<h2 class="rj-n rj-w">Ring ceremony</h2>')
    expect(named).toContain(`<h2 class="rj-n rj-w">${content.story!.heading}</h2>`)
  })

  it('offers the couple the live map switch only (the kit has no dress colour dots)', () => {
    expect(bundle.manifest.options).toEqual(['liveMap'])
  })

  it('live map off or missing: no map, only Directions, as the kit has it', () => {
    expect(withMapsKey(content)).not.toContain('<iframe')
    const off = withMapsKey(switched(content, { liveMap: false }))
    expect(off).not.toContain('<iframe')
    expect(off).toBe(withMapsKey(content))
    // Three full renders: on a busy machine they have needed more than the usual five seconds.
  }, 20_000)

  it('live map on: a Google map under each function, as the kit’s own switch draws it', () => {
    const on = withMapsKey(switched(content, { liveMap: true }))
    const maps = on.match(/<iframe class="rj-map rj-w"[^>]*>/g) ?? []
    expect(maps).toHaveLength(content.functions.length)
    for (const map of maps) {
      expect(map).toContain('src="https://www.google.com/maps/embed/v1/place?key=test-key&amp;q=')
      expect(map).toContain('loading="lazy"')
      expect(map).toMatch(/title="Map: [^"]+"/)
    }
    expect(on.match(/>Directions<\/a>/g) ?? []).toHaveLength(content.functions.length)
  })

  it('keeps the reply form the renderer expects, with a reply for each function and the kit’s words', () => {
    expect(html).toMatch(/<form[^>]*data-rsvp/)
    for (const fn of content.functions) expect(html).toContain(`name="fn-${fn.id}"`)
    expect(html).toContain('>Will you be there?</h2>')
    expect(html).toContain('Please tell us by 31 January.')
    expect(html).toContain('<span>Coming</span>')
    expect(html).toContain('<span>Can’t come</span>')
    expect(html).toContain('How many people, with you')
    expect(html).toContain('href="https://linksmyevent.com/privacy"')
    expect(html).toContain('type="submit">Send reply</button>')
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
const lockedNow = (page: Page) =>
  page.evaluate(() => document.documentElement.classList.contains('rj-locked'))
/** The hall the camera stands in: the diamond that is lit. */
const current = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.rj-dots button')].findIndex(
      (b) => b.getAttribute('aria-current') === 'true',
    ),
  )
/** How far a hall's left edge is from the left edge of the screen. */
const offset = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) => Math.round(el.getBoundingClientRect().left) || 0)

/** Tap the doors and wait for the opening film to finish (a little over five seconds, as in the owner's kit). */
async function openInvitation(page: Page) {
  await page.getByRole('button', { name: 'Open the invitation' }).click()
  await page.waitForSelector('#rj-opening.rj-gone', { state: 'attached', timeout: 20_000 })
}
/** Walk to a hall by its diamond and wait until the camera stands in front of it. */
async function walkTo(page: Page, label: string, selector: string) {
  await page.locator(`.rj-dots button[aria-label="${label}"]`).click()
  await expect.poll(() => offset(page, selector), { timeout: 10_000 }).toBe(0)
}

describe('Raj Bagh in a browser', () => {
  it('hides the page behind the palace doors until the guest taps, then plays the film to its end', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    expect(await visibility(page)).toBe('hidden')
    expect(await lockedNow(page)).toBe(true)
    // Neither a wheel nor a keyboard moves the page behind the doors.
    await page.mouse.move(195, 300)
    await page.mouse.wheel(0, 2000)
    await page.keyboard.press('End')
    // Remember how far the film was when the page behind it was first drawn.
    await page.evaluate(() => {
      const opening = document.getElementById('rj-opening')!
      new MutationObserver((_, watch) => {
        if (!opening.classList.contains('rj-opened')) return
        watch.disconnect()
        opening.dataset.drawnAt = String(opening.querySelector('video')!.currentTime)
      }).observe(opening, { attributeFilter: ['class'] })
    })
    const started = Date.now()
    await openInvitation(page)
    expect(await current(page)).toBe(0)
    // On the tap, never at the hand-over: painting the page then would freeze the film's last picture.
    const drawnAt = Number.parseFloat((await page.locator('#rj-opening').getAttribute('data-drawn-at'))!)
    expect(drawnAt).toBeLessThan(1)
    // The kit plays 0 s to 5.6 s and fades from 0.35 s before the end over 0.9 s.
    expect(Date.now() - started).toBeGreaterThan(4_500)
    expect(await visibility(page)).toBe('visible')
    expect(await lockedNow(page)).toBe(false)
    // The names have arrived over the lake.
    await expect
      .poll(
        () =>
          page
            .locator('#cover .rj-nm')
            .first()
            .evaluate((el) => getComputedStyle(el).opacity),
        {
          timeout: 8_000,
        },
      )
      .toBe('1')
    await page.context().close()
  }, 60_000)

  it('walks by itself after the opening until the guest takes over', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    const auto = page.getByRole('button', { name: 'Play the walk by itself' })
    expect(await auto.getAttribute('aria-pressed')).toBe('true')
    // 1.2 s, then 5.2 s in the first hall, then it walks on.
    await expect.poll(() => current(page), { timeout: 20_000 }).toBeGreaterThan(0)
    await auto.click()
    expect(await auto.getAttribute('aria-pressed')).toBe('false')
    await page.context().close()
  }, 60_000)

  it('stands the halls side by side, and scrolling down moves the camera sideways through them', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    const count = await page.locator('.rj-hall').count()
    expect(await page.locator('.rj-dots button').count()).toBe(count)
    expect(await page.locator('.rj-wall').count()).toBe(count - 1)
    expect(await offset(page, '#cover')).toBe(0)
    // Each hall is one screen and 32% of a wall further on.
    expect(await offset(page, '#invitation')).toBe(Math.round(390 * 1.32))
    await page.evaluate(() => window.scrollTo(0, window.innerHeight))
    await expect.poll(() => offset(page, '#invitation'), { timeout: 5_000 }).toBe(0)
    await expect.poll(() => current(page), { timeout: 5_000 }).toBe(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.context().close()
  }, 40_000)

  it('brings each hall’s words in the first time the walk reaches it', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    const heading = page.locator('#fn_sangeet001 h2')
    expect(await heading.evaluate((el) => getComputedStyle(el).opacity)).toBe('0')
    await walkTo(page, 'Sangeet', '#fn_sangeet001')
    await expect
      .poll(() => heading.evaluate((el) => getComputedStyle(el).opacity), { timeout: 8_000 })
      .toBe('1')
    await page.context().close()
  }, 60_000)

  it('has the reply form in its hall: reading on scrolls the words, and the reply is sent', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    await walkTo(page, 'Reply', '#reply')
    // The form is longer than the hall: the page grows by that much, and the arrow says there is more.
    await expect
      .poll(() => page.locator('#reply .rj-pane').evaluate((el) => el.classList.contains('rj-more')), {
        timeout: 5_000,
      })
      .toBe(true)
    await page.locator('#rj-name').fill('Anu Thomas')
    const coming = page.locator('#reply input[value="coming"]')
    const count = await coming.count()
    expect(count).toBe(5)
    for (let i = 0; i < count; i++) await coming.nth(i).evaluate((el: HTMLInputElement) => el.click())
    expect(await page.locator('#reply input[value="coming"]:checked').count()).toBe(count)
    // A field that takes the keyboard comes into its pane.
    const send = page.getByRole('button', { name: 'Send reply' })
    await send.focus()
    await expect
      .poll(
        () =>
          send.evaluate((el) => {
            const pane = el.closest('.rj-pane')!.getBoundingClientRect()
            const box = el.getBoundingClientRect()
            return box.top >= pane.top && box.bottom <= pane.bottom
          }),
        { timeout: 5_000 },
      )
      .toBe(true)
    await send.click()
    await expect
      .poll(() => page.locator('[data-rsvp-status]').textContent(), { timeout: 10_000 })
      .toContain('Thank you')
    await page.context().close()
  }, 40_000)

  it('goes to the reply hall after the opening when the link ends in #rsvp', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({}, '#rsvp')
    await openInvitation(page)
    await expect.poll(() => offset(page, '#reply'), { timeout: 8_000 }).toBe(0)
    // The walk does not carry a guest away who came to reply.
    expect(
      await page.getByRole('button', { name: 'Play the walk by itself' }).getAttribute('aria-pressed'),
    ).toBe('false')
    await page.context().close()
  }, 60_000)

  it('skips the opening with reduced motion, and nothing waits unseen or moves by itself', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('#rj-opening').isVisible()).toBe(false)
    expect(await visibility(page)).toBe('visible')
    expect(await lockedNow(page)).toBe(false)
    const unseen = await page.evaluate(
      () =>
        [...document.querySelectorAll<HTMLElement>('.rj-w')].filter(
          (el) => getComputedStyle(el).opacity === '0',
        ).length,
    )
    expect(unseen).toBe(0)
    expect(
      await page.getByRole('button', { name: 'Play the walk by itself' }).getAttribute('aria-pressed'),
    ).toBe('false')
    expect(await page.locator('.rj-petal').count()).toBe(0)
    // The dots take their first colour as the page loads; then nothing moves.
    await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.context().close()
  }, 40_000)

  it('hangs its flowers in the closing hall, and keeps the badge and the report link on the screen with Bigger text', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    await walkTo(page, 'Closing', '#footer')
    await expect
      .poll(
        () =>
          page
            .locator('#footer img')
            .evaluateAll((els) => els.filter((el) => !(el as HTMLImageElement).naturalWidth).length),
        { timeout: 10_000 },
      )
      .toBe(0)
    await page.evaluate(() => document.documentElement.setAttribute('data-easy', 'true'))
    const links = page.locator('#footer .rj-made a')
    // The badge has a line of its own, in the middle; the report link stands under it.
    const badge = (await links.first().boundingBox())!
    expect(Math.abs(badge.x + badge.width / 2 - 195)).toBeLessThanOrEqual(2)
    const last = (await links.last().boundingBox())!
    expect(last.x + last.width).toBeLessThanOrEqual(390)
    expect(last.y).toBeGreaterThanOrEqual(badge.y + badge.height)
    await page.context().close()
  }, 40_000)

  it('keeps very long names above the palace on a small phone with Bigger text, and breaks a very long name', async (ctx) => {
    if (!browser) return ctx.skip()
    const long = loadSample('long-names.json')
    const html = renderLocal(
      buildBundle(dir),
      {
        ...long,
        functions: [{ ...long.functions[0]!, name: 'Grihapraveshamuhurthapoojacelebration' }],
      },
      { origin: base },
    )
    const context = await browser.newContext({
      viewport: { width: 360, height: 640 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    await page.route('**/render?**', (route) => route.fulfill({ contentType: 'text/html', body: html }))
    await page.goto(base, { waitUntil: 'load' })
    await page.evaluate(() => document.documentElement.setAttribute('data-easy', 'true'))
    await expect
      .poll(() =>
        page.evaluate(() => {
          const stage = document.querySelector('#cover .rj-stage')!.getBoundingClientRect()
          return (
            (document.querySelector('#cover .rj-names')!.getBoundingClientRect().bottom - stage.top) /
            stage.height
          )
        }),
      )
      .toBeLessThan(0.53)
    const wider = await page
      .locator('.rj-form legend')
      .evaluateAll((els) => els.filter((el) => el.scrollWidth > el.parentElement!.clientWidth).length)
    expect(wider).toBe(0)
    await context.close()
  }, 40_000)

  it('shows a tapped photo whole, on the screen', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    await walkTo(page, 'Photos', '.rj-hall:has(#album)')
    await page.locator('#album img').first().click()
    const photo = page.locator('.lme-viewer figure img')
    const bottom = (await page.locator('.lme-viewer .lme-bar').boundingBox())!.y
    // One upright photo and one wide photo at least.
    for (let i = 0; i < 4; i++) {
      await expect
        .poll(async () => {
          const box = await photo.boundingBox()
          return !!box && box.y >= 0 && box.y + box.height <= bottom
        })
        .toBe(true)
      await page.locator('.lme-viewer button', { hasText: 'Next' }).click()
    }
    await page.context().close()
  }, 40_000)

  it('keeps the photos of the save-the-date page in shape', async (ctx) => {
    if (!browser) return ctx.skip()
    const sample = loadSample(SAMPLE)
    const html = renderLocal(
      buildBundle(dir),
      { ...sample, saveTheDate: { on: true, scratch: false, photoStrip: true, countdown: true } },
      { origin: base },
    )
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await context.newPage()
    await page.route('**/render?**', (route) => route.fulfill({ contentType: 'text/html', body: html }))
    await page.goto(base, { waitUntil: 'load' })
    const box = (await page.locator('.lme-strip-photo').first().boundingBox())!
    expect(box.height).toBeLessThan(box.width)
    await context.close()
  }, 40_000)

  it('live map on: the map sits in its hall’s column and nothing scrolls sideways', async (ctx) => {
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
    await walkTo(page, 'Haldi', '#fn_haldi0001')
    const map = page.locator('#fn_haldi0001 .rj-map')
    const pane = (await page.locator('#fn_haldi0001 .rj-pane').boundingBox())!
    const box = (await map.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(pane.x)
    expect(box.x + box.width).toBeLessThanOrEqual(pane.x + pane.width)
    expect(Math.round(box.height)).toBe(190)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(393)
    await context.close()
  }, 40_000)

  it('shows every hall one under another, and the reply form, without JavaScript', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ javaScriptEnabled: false })
    expect(await page.locator('#rj-opening').isVisible()).toBe(false)
    expect(await visibility(page)).toBe('visible')
    expect(
      await page
        .locator('#cover .rj-nm')
        .first()
        .evaluate((el) => getComputedStyle(el).opacity),
    ).toBe('1')
    const tops = await page
      .locator('.rj-hall')
      .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top + window.scrollY)))
    expect(tops).toEqual([...tops].sort((a, b) => a - b))
    expect(new Set(tops).size).toBe(tops.length)
    // The reply hall is longer here; its garland still hangs from the arch, not over the title.
    const hung = await page
      .locator('#reply .rj-l:has(img[src*="toran"])')
      .first()
      .evaluate((el) => el.getBoundingClientRect().top - el.closest('.rj-hall')!.getBoundingClientRect().top)
    expect(hung).toBeLessThan(844 * 0.05)
    const name = page.locator('#rj-name')
    await name.scrollIntoViewIfNeeded()
    expect(await name.isVisible()).toBe(true)
    await page.context().close()
  }, 40_000)
})
