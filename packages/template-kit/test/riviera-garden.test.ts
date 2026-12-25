import { join } from 'node:path'
import type { Server } from 'node:http'
import type { Browser, BrowserContextOptions, Page } from 'playwright-core'
import type { EventContent } from '@linksmyevent/content'
import { renderEventPage } from '@linksmyevent/renderer'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildBundle } from '../src/bundle'
import { launchBrowser } from '../src/check/browser'
import { renderLocal } from '../src/local-render'
import { startPreview } from '../src/preview'
import { loadSample } from '../src/samples'

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'riviera-garden')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/riviera-garden@1.0.0/assets'

describe('Riviera Garden (markup)', () => {
  const content = loadSample(SAMPLE)
  const html = renderLocal(buildBundle(dir), content, { origin: 'http://localhost' })

  it('opens with the owner’s film behind the sealed envelope, playing only the seconds the kit names', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain('data-cut="0 5.8"')
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain(`<img class="rg-still" src="${ASSETS}/opening.webp"`)
    expect(html).toContain('<p class="rg-tip">Tap to open</p>')
    expect(html.match(/aria-label="Open the invitation"/g)).toHaveLength(1)
  })

  it('puts the couple’s own initials on the wax, where the kit puts them', () => {
    expect(html).toContain('<span class="rg-mono" data-at=".5 .519 .036" aria-hidden="true">P&amp;R</span>')
    const solo = structuredClone(content)
    delete solo.people.secondary
    const page = renderLocal(buildBundle(dir), solo, { origin: 'http://localhost' })
    expect(page).toContain('aria-hidden="true">P</span>')
    expect(page).not.toContain('class="rg-amp')
  })

  it('writes the names and the date into the oval, never the kit’s sample', () => {
    expect(html).toContain('<span class="rg-n rg-t">Priya</span>')
    expect(html).toContain('<span class="rg-n rg-t">Rahul</span>')
    expect(html).toContain('startOffset="50%">WE’RE GETTING MARRIED</textPath>')
    expect(html).toContain('<span aria-hidden="true">14<br>February<br>2027</span>')
    expect(html).not.toMatch(/Amélie|Luca|Baia Serena|Limonaia|photo-beach|photo-garden/)
  })

  it('counts down to the day and spells the day out in the welcome', () => {
    expect(html).toContain('Until 14 February 2027')
    expect(html).toMatch(/data-countdown-clock="2027-02-14T05:00:00.000Z"/)
    expect(html).toContain('With the blessings of the Menon and Nair families')
    expect(html).toContain('On Sunday')
    expect(html).toContain('the fourteenth of February<br>two thousand and twenty-seven')
  })

  it('draws the main function in the arch, every function in the programme, and the others on cards', () => {
    expect(html).toMatch(/data-rg-frame="arch" id="fn_wedding001"/)
    expect(html).toContain('<p class="rg-place rg-r">Sree Poornathrayeesa Temple Hall</p>')
    expect(html).toContain('<span>Sunday<br>14 February 2027</span><i></i><b>10:30 am</b>')
    expect(html.match(/<li class="rg-r"/g)).toHaveLength(content.functions.length)
    expect(html).toContain('<b>12 Feb · 9:00 am</b><span class="rg-caps">Haldi</span>')
    expect(html.match(/<div class="rg-card rg-art\d"/g)).toHaveLength(content.functions.length - 1)
    for (const fn of content.functions) {
      expect(html).toContain(`id="${fn.id}"`)
      expect(html).toContain(`/${fn.id}.ics" download`)
    }
    expect(html.match(/Open in Maps/g)).toHaveLength(content.functions.length)
  })

  it('keeps the kit’s own headings when there is one wedding function', () => {
    const one = structuredClone(content)
    one.functions = one.functions.filter((fn) => fn.id === 'fn_wedding001')
    const page = renderLocal(buildBundle(dir), one, { origin: 'http://localhost' })
    expect(page).toContain('Ceremony<br>&amp; Reception')
    expect(page).toContain('Wedding Day Programme')
    expect(page).toContain('<b>10:30 am</b><span class="rg-caps">Wedding</span>')
    expect(page).not.toContain('data-part="weekend"')
    expect(page).not.toContain('medallion-')
  })

  it('leans the programme into the open part of the wreath only for dated or many lines', () => {
    expect(html).toContain('class="rg-prog is-lean is-five"')
    const lefts = [...html.matchAll(/<li class="rg-r" style="left:(-?[\d.]+)%">/g)].map((m) => Number(m[1]))
    expect(lefts).toEqual([-7.2, -3.6, 0, 3.6, 7.2])
    // Up to four functions on one day: exactly the kit's lines.
    const day = structuredClone(content)
    day.functions = day.functions.slice(0, 4).map((fn, i) => ({
      ...fn,
      startsAt: `2027-02-14T1${i}:00:00+05:30`,
      endsAt: undefined,
    }))
    const page = renderLocal(buildBundle(dir), day, { origin: 'http://localhost' })
    expect(page).toContain('<div class="rg-prog">')
    expect(page.match(/<li class="rg-r">/g)).toHaveLength(4)
  })

  it('gives a long question the room its paintings leave', () => {
    const asked = structuredClone(content)
    asked.faq = [
      { q: 'Parking?', a: 'Yes.' },
      { q: 'Where should we stay with small children?', a: 'Near the hall.' },
    ]
    const page = renderLocal(buildBundle(dir), asked, { origin: 'http://localhost' })
    expect(page).toContain('<h3 class="rg-r">Parking?</h3>')
    expect(page).toContain('<h3 class="rg-r is-long">Where should we stay')
  })

  it('shows the story under its button, with the couple’s photographs drifting below, as in the kit', () => {
    const story = html.slice(
      html.indexOf('id="story"'),
      html.indexOf('</section>', html.indexOf('id="story"')),
    )
    expect(story).toContain('How it started')
    expect(story).toMatch(/<button class="rg-btn rg-r"[^>]*aria-expanded="false"[^>]*>Our Story<\/button>/)
    expect(story).toContain('We met at a friend’s sangeet')
    expect(story.match(/med_sample000[3-6]/g)?.length).toBeGreaterThanOrEqual(4)
    expect(html.match(/id="album"/g)).toHaveLength(1)
    // The cover photo is the portrait in the oval, before the reply form.
    expect(html).toMatch(/<img class="rg-ph" src="[^"]*med_sample0001/)
  })

  it('draws the photographs by themselves when the page has no story', () => {
    const plain = structuredClone(content)
    plain.sections = plain.sections.map((s) => (s.type === 'story' ? { ...s, enabled: false } : s))
    const page = renderLocal(buildBundle(dir), plain, { origin: 'http://localhost' })
    expect(page).not.toContain('id="story"')
    expect(page.match(/id="album"/g)).toHaveLength(1)
  })

  it('keeps the reply form the renderer expects, with a reply for each function', () => {
    expect(html).toMatch(/<form[^>]*data-rsvp/)
    for (const fn of content.functions) expect(html).toContain(`name="fn-${fn.id}"`)
    expect(html).toContain('href="https://linksmyevent.com/privacy"')
    expect(html).toContain('Kindly reply by 31 January 2027')
    expect(html).toContain('Send RSVP')
  })

  it('hides what the couple has not filled in, and never draws hotels, transport choices or uploads', () => {
    const plain = structuredClone(content)
    for (const fn of plain.functions) delete fn.dressCode
    const page = renderLocal(buildBundle(dir), plain, { origin: 'http://localhost' })
    expect(page).not.toContain('data-part="dress-code"')
    const bare = renderLocal(buildBundle(dir), loadSample('no-photos.json'), { origin: 'http://localhost' })
    expect(bare).not.toContain('class="rg-portrait"')
    expect(bare).not.toContain('id="album"')
    expect(html).not.toMatch(/type="file"|name="transport"|href="tel:/)
    expect(html).not.toMatch(/Shuttle Service|Valet Parking|room block/i)
  })
})

// ---- the couple's switch ----

/** The page as the page server renders it with a Maps key (the local preview has none). */
function withMapsKey(content: EventContent, origin = 'http://localhost', songUrl?: string) {
  return renderEventPage({
    bundle: buildBundle(dir),
    content: { ...content, look: { ...content.look, templateId: 'riviera-garden', introAnimation: 'none' } },
    runtime: {
      eventId: 'evt_preview',
      pageUrl: `${origin}/`,
      rsvpUrl: '/_rsvp',
      showBadge: true,
      now: new Date('2026-12-25T10:00:00Z'),
      assetBase: '/_t/riviera-garden@1.0.0',
      runtimeBase: '/_lme',
      icsBase: '/_ics/evt_preview',
      reportUrl: 'https://linksmyevent.com/report',
      mapsEmbedKey: 'TESTKEY',
      ...(songUrl ? { songUrl } : {}),
      mediaUrl: (ref, w) => `/_m/evt_preview/${ref.id}/${w}.webp`,
    },
  })
}
const switched = (settings: Partial<EventContent['settings']>) => {
  const content = structuredClone(loadSample(SAMPLE))
  content.settings = { ...content.settings, ...settings }
  return content
}

describe('Riviera Garden (the couple’s switch)', () => {
  it('lists the live map only: the kit has no dress-colour dots', () => {
    expect(buildBundle(dir).manifest.options).toEqual(['liveMap'])
  })

  it('live map on: a Google map for each venue, once for each venue, and the links stay', () => {
    const content = switched({ liveMap: true })
    const page = withMapsKey(content)
    const maps = page.match(/<div class="rg-map rg-r"><iframe[^>]*>/g) ?? []
    expect(maps).toHaveLength(content.functions.length)
    for (const map of maps) {
      expect(map).toContain('src="https://www.google.com/maps/embed/v1/place?key=TESTKEY&amp;q=')
      expect(map).toContain('loading="lazy"')
      expect(map).toMatch(/title="Map to [^"]+"/)
    }
    expect(page.match(/Open in Maps/g)).toHaveLength(content.functions.length)
    // A function at the main venue shares the map in the arch.
    content.functions[4]!.venueName = content.functions[3]!.venueName
    expect(withMapsKey(content).match(/<div class="rg-map/g)).toHaveLength(content.functions.length - 1)
  })

  it('live map off or never set: no map, the page as drawn', () => {
    const asDrawn = withMapsKey(loadSample(SAMPLE))
    expect(asDrawn).not.toContain('class="rg-map')
    expect(asDrawn).not.toContain('<iframe')
    expect(withMapsKey(switched({ liveMap: false }))).toBe(asDrawn)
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
}, 120_000)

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
const locked = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('rg-locked'))
const opacity = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).opacity)

/** Tap the envelope and wait for the opening film to finish (about six seconds, as in the owner's kit). */
async function openInvitation(page: Page) {
  await page.getByRole('button', { name: 'Open the invitation' }).click()
  await page.waitForSelector('#rg-opening.is-gone', { state: 'attached', timeout: 45_000 })
}

describe('Riviera Garden in a browser', () => {
  it('hides the page behind the sealed envelope until the guest taps, then writes the names in', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    expect(await pageShows(page)).toBe('hidden')
    expect(await locked(page)).toBe(true)
    // The initials sit on the wax: in the middle, a little under half way down.
    const mono = await page.locator('.rg-mono').evaluate((el) => {
      const r = el.getBoundingClientRect()
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    })
    expect(Math.abs(mono.x - 195)).toBeLessThan(3)
    expect(Math.abs(mono.y - 844 * 0.519)).toBeLessThan(4)
    await openInvitation(page)
    expect(await pageShows(page)).toBe('visible')
    expect(await locked(page)).toBe(false)
    await expect.poll(() => opacity(page, '.rg-oval .rg-d'), { timeout: 10_000 }).toBe('1')
    await expect.poll(() => opacity(page, '.rg-discover'), { timeout: 10_000 }).toBe('1')
    await page.context().close()
  }, 120_000)

  it('plays the film from the kit’s first second when the guest taps', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await page.getByRole('button', { name: 'Open the invitation' }).click()
    const film = page.locator('#rg-opening video')
    await expect
      .poll(() => film.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 10_000 })
      .toBeGreaterThan(1)
    expect(await film.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeLessThan(5.8)
    await expect.poll(() => opacity(page, '.rg-still'), { timeout: 5000 }).toBe('0')
    await page.context().close()
  }, 120_000)

  it('draws the painted frames to fit their words and brings each block in when it is scrolled to', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    expect(await page.locator('[data-rg-frame] > svg.rg-fr path').count()).toBeGreaterThanOrEqual(9)
    const heading = page.locator('.rg-venue h2')
    expect(await heading.evaluate((el) => getComputedStyle(el).opacity)).toBe('0')
    await heading.evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 300))
    await expect
      .poll(() => heading.evaluate((el) => getComputedStyle(el).opacity), { timeout: 10_000 })
      .toBe('1')
    await expect.poll(() => opacity(page, '.rg-villa'), { timeout: 10_000 }).toBe('1')
    await page.context().close()
  }, 120_000)

  it('opens the story under its button and lets the guest reply in the form', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    const button = page.getByRole('button', { name: 'Our Story' })
    const words = page.locator('#rg-more > div')
    expect(await words.evaluate((el) => getComputedStyle(el).visibility)).toBe('hidden')
    await button.click()
    await expect.poll(() => button.getAttribute('aria-expanded'), { timeout: 8000 }).toBe('true')
    await expect
      .poll(() => words.evaluate((el) => getComputedStyle(el).visibility), { timeout: 8000 })
      .toBe('visible')
    const name = page.locator('#rg-name')
    await name.fill('Asha')
    expect(await name.inputValue()).toBe('Asha')
    const count = page.locator('input[name="guestCount"]')
    const less = page.getByRole('button', { name: 'One guest fewer' })
    expect(await less.isDisabled()).toBe(true)
    await page.getByRole('button', { name: 'One guest more' }).click()
    await expect.poll(() => count.inputValue(), { timeout: 8000 }).toBe('2')
    await expect.poll(() => less.isDisabled(), { timeout: 8000 }).toBe(false)
    await page.context().close()
  }, 120_000)

  it('puts the kit’s thank-you in the form’s place once the reply is saved', async (ctx) => {
    if (!browser) return ctx.skip()
    for (const [answer, words] of [
      ['coming', 'Thank you. We can’t wait to celebrate with you.'],
      ['no', 'Thank you for telling us. You will be missed.'],
    ] as const) {
      const page = await phone({ reducedMotion: 'reduce' })
      const thanks = page.locator('[data-rg="done"]')
      expect(await thanks.isVisible()).toBe(false)
      await page.locator('#rg-name').fill('Asha')
      for (const choice of await page
        .locator(`form[data-rsvp] label:has(input[type="radio"][value="${answer}"])`)
        .all())
        await choice.click()
      await page.getByRole('button', { name: 'Send RSVP' }).click()
      await expect.poll(() => thanks.isVisible(), { timeout: 15_000 }).toBe(true)
      expect((await thanks.innerText()).trim()).toBe(words)
      expect(await page.locator('.rg-fields').isVisible()).toBe(false)
      expect(await thanks.evaluate((el) => document.activeElement === el)).toBe(true)
      await page.context().close()
    }
  }, 120_000)

  it('starts the couple’s song on the tap that opens the envelope, and paints the page before the film ends', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({ viewport: { width: 393, height: 852 } })
    const page = await context.newPage()
    const origin = new URL(base).origin
    const content = switched({})
    content.music = { on: true, song: { kind: 'library', id: 'med_song00001', title: 'Our song' } }
    const html = withMapsKey(content, origin, '/_song.mp3')
    await page.route('**/with-song', (route) =>
      route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }),
    )
    await page.route('**/_song.mp3', (route) => route.fulfill({ contentType: 'audio/mpeg', body: '' }))
    await page.addInitScript(() => {
      const play = HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play = function () {
        if (this instanceof HTMLVideoElement) return play.call(this)
        document.documentElement.dataset.song = 'asked'
        return Promise.resolve()
      }
    })
    await page.goto(`${origin}/with-song`, { waitUntil: 'load' })
    const asked = () => page.evaluate(() => document.documentElement.dataset.song ?? '')
    expect(await asked()).toBe('')
    await page.getByRole('button', { name: 'Open the invitation' }).click()
    await expect.poll(asked, { timeout: 10_000 }).toBe('asked')
    // The hand-over starts on time only when the page is already painted behind the film.
    const film = await page.waitForFunction(
      () => {
        const main = document.querySelector('main.page')!
        const video = document.querySelector<HTMLVideoElement>('#rg-opening video')!
        return getComputedStyle(main).visibility === 'visible' ? String(video.currentTime) : false
      },
      undefined,
      { polling: 'raf', timeout: 30_000 },
    )
    expect(Number(await film.jsonValue())).toBeLessThan(5)
    await context.close()
  }, 120_000)

  it('keeps the kit’s colour on Discover, and its paintings off the dates of a short card', async (ctx) => {
    if (!browser) return ctx.skip()
    const origin = new URL(base).origin
    const content = switched({})
    for (const fn of content.functions) {
      delete fn.address
      delete fn.notes
      fn.endsAt = fn.startsAt
      fn.name = 'Haldi and Mangala Snanam'
    }
    const html = withMapsKey(content, origin)
    for (const width of [360, 393, 460]) {
      const context = await browser.newContext({ viewport: { width, height: 852 }, reducedMotion: 'reduce' })
      const page = await context.newPage()
      await page.route('**/short', (route) =>
        route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }),
      )
      await page.goto(`${origin}/short`, { waitUntil: 'load' })
      expect(await page.locator('.rg-discover').evaluate((el) => getComputedStyle(el).color)).toBe(
        'rgb(75, 102, 64)',
      )
      const over = await page.evaluate(() =>
        [...document.querySelectorAll('.rg-weekend .rg-card')].filter((card) => {
          const dates = card.querySelector('.rg-two')!.getBoundingClientRect().bottom
          return card.querySelector('.rg-beside img')!.getBoundingClientRect().top < dates
        }),
      )
      expect(over).toHaveLength(0)
      await context.close()
    }
  }, 120_000)

  it('writes a very long name smaller in the closing, never broken inside a word', async (ctx) => {
    if (!browser) return ctx.skip()
    const origin = new URL(base).origin
    const content = switched({})
    content.people.primary = 'Thiruvananthapuram'
    const html = withMapsKey(content, origin)
    const context = await browser.newContext({
      viewport: { width: 360, height: 852 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    await page.route('**/long', (route) =>
      route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }),
    )
    await page.goto(`${origin}/long`, { waitUntil: 'load' })
    await page.evaluate(() => document.fonts.ready)
    const lines = await page.locator('.rg-foot .rg-n').evaluate((el) => {
      const range = document.createRange()
      range.setStart(el.firstChild!, 0)
      range.setEnd(el.firstChild!, 'Thiruvananthapuram'.length)
      return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size
    })
    expect(lines).toBe(1)
    await context.close()
  }, 120_000)

  it('skips the opening with reduced motion and shows everything at once', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('#rg-opening').isVisible()).toBe(false)
    expect(await pageShows(page)).toBe('visible')
    expect(await locked(page)).toBe(false)
    const hidden = await page.evaluate(
      () =>
        [...document.querySelectorAll('.rg-r, .rg-paint, .rg-t')].filter(
          (el) => getComputedStyle(el).opacity === '0',
        ).length,
    )
    expect(hidden).toBe(0)
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.context().close()
  }, 120_000)

  it('keeps long names inside the oval on a small phone', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({
      viewport: { width: 360, height: 640 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    await page.goto(base.replace(SAMPLE, 'long-names.json'), { waitUntil: 'load' })
    await page.evaluate(() => document.fonts.ready)
    await expect
      .poll(() =>
        page.evaluate(() => {
          const oval = document.querySelector('.rg-oval')!.getBoundingClientRect()
          return [...document.querySelectorAll('.rg-oval .rg-n, .rg-oval .rg-d')].every((el) => {
            const r = el.getBoundingClientRect()
            return (
              r.left >= oval.left && r.right <= oval.right && r.top >= oval.top && r.bottom <= oval.bottom
            )
          })
        }),
      )
      .toBe(true)
    await context.close()
  }, 120_000)

  it('draws the live map in its frame inside the arch, with no sideways scroll at 393 px', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({
      viewport: { width: 393, height: 852 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    const origin = new URL(base).origin
    const html = withMapsKey(switched({ liveMap: true }), origin)
    await page.route('**/switches', (route) =>
      route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }),
    )
    // The map itself needs Google: the frame is what this checks.
    await page.route('https://www.google.com/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<body style="margin:0;background:#dfe8dc"></body>' }),
    )
    await page.goto(`${origin}/switches`, { waitUntil: 'load' })
    const map = page.locator('.rg-venue .rg-map')
    await map.scrollIntoViewIfNeeded()
    expect(await map.isVisible()).toBe(true)
    const box = await map.evaluate((el) => {
      const frame = el.getBoundingClientRect()
      const arch = el.closest('.rg-frame')!.getBoundingClientRect()
      const inner = el.querySelector('iframe')!.getBoundingClientRect()
      const villa = document.querySelector('.rg-villa')!.getBoundingClientRect()
      return {
        inside: frame.left >= arch.left && frame.right <= arch.right,
        aboveVilla: frame.bottom <= villa.top + 1,
        inner: inner.width > 200 && inner.height > 150,
      }
    })
    expect(box).toEqual({ inside: true, aboveVilla: true, inner: true })
    expect(await page.locator('.rg-map').count()).toBe(5)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(393)
    await context.close()
  }, 120_000)

  it('shows the page, the story and the reply form in place without JavaScript', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ javaScriptEnabled: false })
    expect(await page.locator('#rg-opening').isVisible()).toBe(false)
    expect(await pageShows(page)).toBe('visible')
    expect(await page.locator('.rg-oval .rg-n').first().isVisible()).toBe(true)
    expect(await page.locator('.rg-btn').isVisible()).toBe(false)
    expect(await page.locator('#rg-more > div').evaluate((el) => getComputedStyle(el).visibility)).toBe(
      'visible',
    )
    const name = page.locator('#rg-name')
    await name.scrollIntoViewIfNeeded()
    expect(await name.isVisible()).toBe(true)
    await page.context().close()
  }, 120_000)
})
