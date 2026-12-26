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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'shikara-lake')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/shikara-lake@1.0.1/assets'
const SONG = '/_s/sng_testsong1'

/** The page as the page server draws it, with a Google Maps key and a song (the local preview has neither). */
function served(content: EventContent) {
  return renderEventPage({
    bundle: buildBundle(dir),
    content: {
      ...content,
      look: { ...content.look, templateId: 'shikara-lake', introAnimation: 'none' },
    },
    runtime: {
      eventId: 'evt_preview',
      pageUrl: 'http://localhost/',
      rsvpUrl: '/_rsvp',
      showBadge: true,
      now: new Date('2026-12-25T06:00:00Z'),
      assetBase: '/_t/shikara-lake@1.0.1',
      runtimeBase: '/_lme',
      icsBase: '/_ics/evt_preview',
      reportUrl: 'https://linksmyevent.com/report',
      mediaUrl: (ref, w) => `/_m/evt_preview/${ref.id}/${w}.webp`,
      mapsEmbedKey: 'test-key',
      songUrl: SONG,
    },
  })
}
const switched = (content: EventContent, settings: Partial<EventContent['settings']>): EventContent => ({
  ...content,
  settings: { ...content.settings, ...settings },
})
const named = (content: EventContent, names: string[]): EventContent => ({
  ...content,
  functions: names.map((name, i) => ({ ...content.functions[0]!, id: `fn_test${i}`, name })),
})
/** The same page with only these sections, in this order. */
const ordered = (content: EventContent, types: string[]): EventContent => ({
  ...content,
  sections: types.map((type) => ({ type, enabled: true })) as EventContent['sections'],
})
const withFonts = (content: EventContent, fonts: string): EventContent => ({
  ...content,
  look: { ...content.look, fonts },
})
const landings = (html: string) =>
  [...html.matchAll(/class="sl-stop"[^>]*><img src="[^"]*\/(\w+)\.webp"/g)].map((m) => m[1])
const listed = (html: string) =>
  [...html.matchAll(/class="sl-land" src="[^"]*\/(\w+)\.webp"/g)].map((m) => m[1])
/** The big pieces of the page, from top to bottom (leaves over a sheet of paper in brackets). */
const pieces = (html: string) =>
  [
    ...html.matchAll(/class="sl-(cover|days|cloth|closing|made)"|class="sl-paper"(?: data-leaves="(\d)")?/g),
  ].map((m) => m[1] ?? `paper${m[2] ? `(${m[2]})` : ''}`)

describe('Shikara Lake (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, now?: Date) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...(now ? { now } : {}) })
  const html = draw(content)

  it('opens with the owner’s film behind the curtains, playing only the seconds the kit names', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain('data-cut="0.6 8.2"')
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(film).toContain('preload="auto"')
    expect(html).toContain(`<img class="sl-still" src="${ASSETS}/opening.webp"`)
    expect(html).toContain('<p class="sl-tip">Tap to open the curtains</p>')
    expect(html).toContain('aria-label="Open the invitation"')
    expect(html).toContain('data-part="envelope"')
  })

  it('writes the hosts, the names, the date and the city over the lake', () => {
    expect(html).toContain(
      '<p class="sl-hosts sl-w0" data-part="above-names">With the blessings of the Menon and Nair families</p>',
    )
    expect(html).toContain(
      '<span class="sl-n sl-w0 sl-big">Priya</span><span class="sl-amp sl-w0">&amp;</span><span class="sl-n sl-w0 sl-big">Rahul</span></h1>',
    )
    expect(html).toContain('<p class="sl-when sl-w0" data-part="date">14 February 2027<br>Kochi</p>')
    // One name stands alone.
    const one = draw({ ...content, people: { primary: 'Zooni' } })
    expect(one).toMatch(/<h1[^>]*><span class="sl-n sl-w0 sl-big">Zooni<\/span><\/h1>/)
    expect(one).not.toContain('class="sl-amp')
    expect(one).not.toContain('class="sl-hosts')
  })

  it('hangs the cover photo in the carved window under the tagline, whatever happens to the story', () => {
    const photo = `/${content.cover.photo!.id}/`
    const hello = (h: string) => h.match(/<section class="sl-hello".*?<\/section>/s)?.[0] ?? ''
    expect(hello(html)).toContain(photo)
    expect(hello(html)).toContain('<p class="sl-tagline sl-write">Two families, one celebration</p>')
    const { story: _story, ...rest } = content
    expect(hello(draw(rest as EventContent))).toContain(photo)
    expect(hello(draw(ordered(content, ['cover', 'functions', 'footer'])))).toContain(photo)
  })

  it('gives each celebration its landing and its details', () => {
    expect(html).toContain('<h2 class="sl-write">The celebrations</h2>')
    expect([...html.matchAll(/<article class="sl-fn[^"]*" id="([^"]+)"/g)].map((m) => m[1])).toEqual(
      content.functions.map((fn) => fn.id),
    )
    expect(html.match(/class="sl-fn sl-last"/g)).toHaveLength(1)
    expect(html).toContain('<h3 class="sl-write">Haldi</h3>')
    expect(html).toContain('<p class="sl-day">Friday, 12 February</p><p>9:00 am to 12:00 pm</p>')
    expect(html).toContain('<p>4:00 pm onwards</p>')
    expect(html).toContain('<b>Menon House</b><br>14 Temple Road, Tripunithura, Kochi')
    expect(html).toContain('<p class="sl-note">Dinner will be served from 8 pm.</p>')
    expect(html).toContain('<p class="sl-note"><b>Dress code</b><br>Yellow</p>')
    expect(html.match(/>Directions<\/a>/g) ?? []).toHaveLength(content.functions.length)
    expect(html).toContain('href="/_ics/evt_preview/fn_haldi0001.ics" download')
    expect(html.match(/>Add to calendar<\/a>/g) ?? []).toHaveLength(content.functions.length)
  })

  it('names the occasion over the journey', () => {
    expect(draw(loadSample('engagement.json'))).toContain('<h2 class="sl-write">The engagement</h2>')
    expect(draw(loadSample('anniversary.json'))).toContain('<h2 class="sl-write">The anniversary</h2>')
  })

  it('picks the landing from the celebration’s name, as the kit’s list does', () => {
    expect(landings(html)).toEqual(['pav', 'tent', 'tent', 'isle', 'hboat'])
    // The plain list shows the same landing under the same celebration.
    expect(listed(html)).toEqual(landings(html))
    const art = (names: string[]) => landings(draw(named(content, names)))
    // The kit's own four.
    expect(art(['Mehndi', 'The nikah', 'Reception', 'Farewell breakfast'])).toEqual([
      'tent',
      'isle',
      'hboat',
      'pav',
    ])
    expect(art(['വിവാഹം', 'റിസപ്ഷൻ', 'संगीत', 'हल्दी', 'வரவேற்பு', 'திருமணம்'])).toEqual([
      'isle',
      'hboat',
      'tent',
      'pav',
      'hboat',
      'isle',
    ])
    // Two more spellings of mehndi than the kit's list knows (approved 25 Dec 2026).
    expect(art(['Haldi', 'Mehandi night', 'Mehandhi', 'MEHANDI'])).toEqual(['pav', 'tent', 'tent', 'tent'])
    // Any other name takes the next free landing; once all are taken they go round two steps at a time.
    expect(art(['Baraat', 'Vidaai', 'Games', 'Roka'])).toEqual(['pav', 'tent', 'isle', 'hboat'])
    expect(art(['Baraat', 'Haldi', 'Vidaai', 'Games', 'Roka', 'After', 'Visit'])).toEqual([
      'tent',
      'pav',
      'isle',
      'hboat',
      'pav',
      'isle',
      'pav',
    ])
  })

  it('in the kit’s order: the kit’s sheets of paper, journey, cloth and dusk, with its leaves', () => {
    const kit = ['cover', 'countdown', 'functions', 'story', 'album', 'rsvp', 'livestream', 'links', 'faq']
    const page = draw(ordered(switched(content, { wishes: true }), [...kit, 'footer']))
    expect(pieces(page)).toEqual([
      'cover',
      'paper(5)',
      'days',
      'paper(4)',
      'cloth',
      'paper(3)',
      'closing',
      'made',
    ])
    // "Leave a wish" is last on the last sheet, before the dusk.
    const at = ['id="faq"', 'id="lme-wishes"', 'class="sl-closing"'].map((s) => page.indexOf(s))
    expect(at.every((n) => n > 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    expect(page.match(/id="lme-wishes"/g)).toHaveLength(1)
  })

  it('leaves no empty sheet and no hole, whichever parts are off', () => {
    const optional = ['countdown', 'story', 'album', 'livestream', 'links', 'faq', 'functions', 'rsvp']
    const order = [
      'cover',
      'countdown',
      'functions',
      'story',
      'album',
      'rsvp',
      'livestream',
      'links',
      'faq',
      'footer',
    ]
    for (let mask = 0; mask < 1 << optional.length; mask += 3) {
      const off = new Set(optional.filter((_, i) => mask & (1 << i)))
      for (const wishes of [true, false]) {
        const page = draw(
          ordered(
            switched(content, { wishes }),
            order.filter((s) => !off.has(s)),
          ),
        )
        // Every sheet holds a section, and two sheets never touch.
        expect(page).not.toMatch(/<div class="sl-paper"[^>]*>\s*<\/div>/)
        const list = pieces(page)
        for (let i = 1; i < list.length; i++)
          expect(list[i]!.startsWith('paper') && list[i - 1]!.startsWith('paper')).toBe(false)
        expect(page).not.toContain('<!--sl:')
        expect(page.match(/<div\b/g)).toHaveLength(page.match(/<\/div>/g)!.length)
      }
    }
  })

  it('keeps the couple’s own order', () => {
    const order = ['id="story"', 'id="functions"', 'id="rsvp"', 'id="album"', 'id="livestream"', 'id="faq"']
    const at = order.map((id) => html.indexOf(id))
    expect(at.every((n) => n > 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
  })

  it('draws no empty windows without photos', () => {
    const none = draw(loadSample('no-photos.json'))
    expect(none).toContain('id="story"')
    expect(none).not.toContain('class="sl-shot')
    expect(none).not.toContain('/_m/')
    expect(none).not.toContain('id="album"')
  })

  it('shows the photos to swipe sideways, and ships none of the kit’s sample photos', () => {
    expect(bundle.manifest.photoSpots).toMatchObject({ cover: true, story: true, gallery: 8 })
    expect(html).toContain(
      '<div class="sl-album sl-w" tabindex="0" role="group" aria-label="Photos of the couple">',
    )
    expect(html.match(/<figure><img/g) ?? []).toHaveLength(content.album.photos.length)
    expect(Object.keys(bundle.assets).filter((a) => /photo/.test(a))).toEqual([])
  })

  it('keeps the reply form the renderer expects, in the kit’s words', () => {
    expect(html).toContain('<h2 class="sl-write">Will you come?</h2>')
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
    expect(html).toMatch(/<p class="sl-done"[^>]* hidden><b>Thank you<\/b>/)
  })

  it('counts the days on four lotus leaves, and stops after the day', () => {
    const before = draw(content, new Date('2027-02-01T06:00:00Z'))
    expect(before).toContain('<h2 class="sl-write">Days to go</h2>')
    expect(before).toContain('data-sl-clock="2027-02-14T05:00:00.000Z"')
    expect(before).toContain('<b data-k="days">13</b><span>days</span>')
    expect(draw(content, new Date('2027-02-20T06:00:00Z'))).not.toContain('id="countdown"')
    expect(draw(switched(content, { showCountdown: false }))).not.toContain('id="countdown"')
  })

  it('draws Watch live, the links, Good to know, and the dusk with five lamps', () => {
    expect(html).toContain('<h2 class="sl-write">Watch live</h2><p class="sl-w">Watch the wedding live</p>')
    expect(html).toContain('>Open the stream</a>')
    expect(html).toContain('<h2 class="sl-write">Links</h2>')
    expect(html).toContain('<h2 class="sl-write">Good to know</h2>')
    expect(html).toContain('<details><summary>Is there parking?</summary>')
    expect(html.match(/class="sl-lampf"/g)).toHaveLength(5)
    expect(html).toContain('<span>Priya</span> <i>&amp;</i> <span>Rahul</span>')
    expect(html).toContain('Made with Linksmyevent')
    expect(html).toContain('Report this page')
  })

  it('uses the kit’s letters for the couple’s two font choices', () => {
    const chosen = (h: string) => h.match(/<html[^>]*data-sl-fonts="(\w+)"/)?.[1]
    expect(chosen(html)).toBeUndefined()
    expect(chosen(draw(withFonts(content, 'easy')))).toBe('elders')
    expect(chosen(draw(withFonts(content, 'modern')))).toBe('modern')
    const vars = Object.fromEntries(bundle.manifest.fontChoices!.map((f) => [f.id, f.vars['--font-body']]))
    expect(vars.easy).toMatch(/^'Mukta', 'Noto Serif Malayalam'/)
    expect(vars.modern).toMatch(/^'Jost', 'Mukta', 'Noto Serif Malayalam'/)
  })

  it('live map: the couple’s switch puts one under each celebration, and Directions stays', () => {
    expect(bundle.manifest.options).toEqual(['liveMap'])
    expect(served(content)).not.toContain('<iframe')
    const on = served(switched(content, { liveMap: true }))
    const maps = on.match(/<iframe[^>]*>/g) ?? []
    expect(maps).toHaveLength(content.functions.length)
    for (const map of maps) {
      expect(map).toContain('src="https://www.google.com/maps/embed/v1/place?key=test-key&amp;q=')
      expect(map).toContain('loading="lazy"')
      expect(map).toMatch(/title="Map: [^"]+"/)
    }
    expect(on.match(/>Directions<\/a>/g) ?? []).toHaveLength(content.functions.length)
  })

  it('escapes the couple’s words everywhere, marks included', () => {
    const evil = '<!--sl:bye--><img src=x onerror=alert(1)>'
    const page = draw({
      ...content,
      people: { primary: evil, secondary: evil },
      cover: { ...content.cover, tagline: evil },
      functions: [{ ...content.functions[0]!, name: evil, venueName: evil }],
    })
    expect(page).not.toContain('<img src=x')
    expect(pieces(page).filter((p) => p === 'closing')).toHaveLength(1)
    // And the script never writes words as HTML.
    expect(bundle.files['script.js']).not.toMatch(/innerHTML|insertAdjacentHTML|outerHTML/)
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

async function phone(options: BrowserContextOptions = {}, hash = '', html?: string): Promise<Page> {
  const context = await browser!.newContext({ viewport: { width: 390, height: 844 }, ...options })
  const page = await context.newPage()
  // A page made here is served in place of the preview's own; its files still come from the preview.
  if (html)
    await page.route('**/render?**', (route) => route.fulfill({ contentType: 'text/html', body: html }))
  await page.route('https://www.google.com/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '' }),
  )
  await page.goto(base + hash, { waitUntil: 'load' })
  return page
}

const visibility = (page: Page) => page.locator('main.page').evaluate((el) => getComputedStyle(el).visibility)
const locked = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('sl-locked'))
const opacity = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => Number(getComputedStyle(el).opacity))
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

/** Tap the curtains and wait for the film to finish (about eight and a half seconds, as in the owner's kit). */
async function openInvitation(page: Page) {
  await page.getByRole('button', { name: 'Open the invitation' }).click()
  await page.waitForSelector('#sl-opening.is-gone', { state: 'attached', timeout: 40_000 })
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

/** Fill in the reply and send it. */
async function reply(page: Page) {
  await page.locator('#sl-name').fill('Asha')
  const coming = page.locator('.sl-pick input[value="coming"]')
  const count = await coming.count()
  for (let i = 0; i < count; i++) await coming.nth(i).check()
  await page.getByRole('button', { name: 'Send reply' }).click()
}

/** Half a second of silence. */
function silence() {
  const bytes = 4_000
  const wav = Buffer.alloc(44 + bytes, 128)
  wav.write('RIFF', 0)
  wav.writeUInt32LE(36 + bytes, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(8_000, 24)
  wav.writeUInt32LE(8_000, 28)
  wav.writeUInt16LE(1, 32)
  wav.writeUInt16LE(8, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(bytes, 40)
  return wav
}

describe('Shikara Lake in a browser', () => {
  it('hides the page behind the curtains until the tap, paints it behind the film, then writes the names', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    expect(await visibility(page)).toBe('hidden')
    expect(await locked(page)).toBe(true)
    const started = Date.now()
    await page.getByRole('button', { name: 'Open the invitation' }).click()
    // The page is already painted while the film still runs and nothing has started to fade.
    await page.waitForSelector('#sl-opening.is-opening', { state: 'attached', timeout: 30_000 })
    expect(await visibility(page)).toBe('visible')
    expect(await locked(page)).toBe(true)
    expect(await opacity(page, '#sl-opening')).toBe(1)
    await page.waitForSelector('#sl-opening.is-gone', { state: 'attached', timeout: 30_000 })
    // The kit plays 0.6 s to 8.2 s, then fades over 0.9 s.
    expect(Date.now() - started).toBeGreaterThan(8_000)
    expect(await locked(page)).toBe(false)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    for (const name of ['h1 .sl-n:first-child', 'h1 .sl-n:last-child', '.sl-when'])
      await expect.poll(() => opacity(page, name), { timeout: 10_000 }).toBe(1)
    await page.context().close()
  }, 60_000)

  it('rows from landing to landing: the lake pans, each landing glides in and stands still beside its words', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    const x = (selector: string, i = 0) =>
      page
        .locator(selector)
        .nth(i)
        .evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).e)
    await scrollTo(page, '#functions')
    // At the start of the row the lake is panned all the way to one side; at the end to the other.
    await expect.poll(() => x('.sl-pan'), { timeout: 5_000 }).toBeLessThan(-500)
    const count = await page.locator('.sl-stop').count()
    expect(count).toBe(5)
    for (let i = 0; i < count; i++) {
      // The boat has arrived when the words stand 12% down the screen.
      await scrollTo(page, `.sl-fn:nth-of-type(${i + 1})`, -0.12 * 844)
      await expect.poll(async () => Math.abs(await x('.sl-stop', i)), { timeout: 5_000 }).toBeLessThan(3)
      const here = await page.locator('.sl-stop').evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect()
          return getComputedStyle(el).visibility !== 'hidden' && r.right > 4 && r.left < innerWidth - 4
        }),
      )
      expect(here.filter(Boolean)).toHaveLength(1)
      await expect.poll(() => opacity(page, `.sl-fn:nth-of-type(${i + 1}) h3`), { timeout: 5_000 }).toBe(1)
    }
    await scrollTo(page, '#functions', 100_000)
    await page.evaluate(() => {
      const s = document.querySelector('#functions')!.getBoundingClientRect()
      window.scrollTo(0, s.bottom + window.scrollY - window.innerHeight)
    })
    await expect.poll(async () => Math.abs(await x('.sl-pan')), { timeout: 5_000 }).toBeLessThan(3)
    // The boat itself keeps its place in the middle.
    const boat = (await page.locator('.sl-boat').boundingBox())!
    expect(Math.abs(boat.x + boat.width / 2 - 195)).toBeLessThan(12)
    await page.context().close()
  }, 60_000)

  it('long words in the last celebration rise clear of the lake too', async (ctx) => {
    if (!browser) return ctx.skip()
    const sample = loadSample(SAMPLE)
    const notes = 'Please be seated ten minutes before the ceremony. '.repeat(8).trim()
    const page = await phone(
      { viewport: { width: 360, height: 640 } },
      '',
      served({ ...sample, functions: [sample.functions[0]!, { ...sample.functions[1]!, notes }] }),
    )
    await openInvitation(page)
    // The lowest the page goes while the lake still fills the screen.
    const low = () =>
      page.evaluate(() => {
        const s = document.querySelector('#functions')!.getBoundingClientRect()
        window.scrollTo(0, s.bottom + window.scrollY - window.innerHeight)
        const links = document.querySelector('.sl-last .sl-acts')!.getBoundingClientRect()
        return links.bottom / window.innerHeight
      })
    await expect.poll(low, { timeout: 5_000 }).toBeLessThan(0.47)
    await page.context().close()
  }, 60_000)

  it('drops chinar leaves over the paper, and rocks the lotus leaves and the lamps', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    expect(await page.locator('.sl-paper').first().locator('.sl-fall').count()).toBe(5)
    const moving = (selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate((el) => el.getAnimations().filter((a) => a.playState === 'running').length)
    for (const s of ['.sl-fall', '.sl-count b', '.sl-lampf', '.sl-boat', '.sl-glint'])
      await expect.poll(() => moving(s), { timeout: 5_000 }).toBeGreaterThan(0)
    await page.context().close()
  }, 40_000)

  it('puts the letter in the painted box once the reply is saved, and says thank you', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    await scrollTo(page, '#rsvp')
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    await page.route('**/_rsvp', async (route) => {
      await held
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) })
    })
    await page.getByRole('button', { name: 'One more' }).click()
    expect(await page.locator('input[name="guestCount"]').inputValue()).toBe('2')
    await reply(page)
    // Not saved yet: the letter stays where it is and the box is open.
    expect(await page.locator('.sl-letter').evaluate((el) => el.getAnimations().length)).toBeLessThan(2)
    expect(await page.locator('.sl-ask').isVisible()).toBe(true)
    release()
    await page.waitForSelector('.sl-done:not([hidden])', { timeout: 15_000 })
    expect(await page.locator('.sl-done b').textContent()).toBe('Thank you')
    expect(await page.locator('.sl-done span').textContent()).toBe('Asha, we have your reply.')
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    await expect.poll(() => opacity(page, '.sl-shut'), { timeout: 5_000 }).toBe(1)
    await expect.poll(() => opacity(page, '.sl-letter'), { timeout: 5_000 }).toBe(1)
    expect(await page.evaluate(() => document.activeElement?.className)).toBe('sl-done')
    await page.context().close()
  }, 60_000)

  it('keeps the letter open when the reply could not be saved', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    await page.route('**/_rsvp', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: { code: 'x', message: 'Please try again.' } }),
      }),
    )
    await reply(page)
    await expect
      .poll(() => page.locator('[data-rsvp-status]').textContent(), { timeout: 10_000 })
      .toMatch(/\S/)
    expect(await page.locator('.sl-ask').isVisible()).toBe(true)
    expect(await page.locator('.sl-done').isVisible()).toBe(false)
    expect(await opacity(page, '.sl-shut')).toBe(0)
    await page.context().close()
  }, 40_000)

  it('counts down every second, without leading zeros, as the kit does', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' }, '', served(loadSample(SAMPLE)))
    // The sample's day may be long gone: the clock then takes itself off the page.
    const sec = page.locator('.sl-count b[data-k="sec"]')
    if ((await sec.count()) === 0) return ctx.skip()
    const before = await sec.textContent()
    await expect.poll(() => sec.textContent(), { timeout: 5_000 }).not.toBe(before)
    expect(await page.locator('.sl-count b[data-k="hours"]').textContent()).toMatch(/^(0|[1-9]\d?)$/)
    await page.context().close()
  }, 40_000)

  it('takes the countdown off the page after the day, with its sheet when nothing else is on it', async (ctx) => {
    if (!browser) return ctx.skip()
    const sample = loadSample(SAMPLE)
    const html = served({
      ...ordered(sample, ['cover', 'countdown', 'functions', 'footer']),
      cover: {},
    }).replace(/data-sl-clock="[^"]+"/, 'data-sl-clock="2020-01-01T00:00:00.000Z"')
    expect(html).toContain('data-sl-clock="2020')
    const page = await phone({ reducedMotion: 'reduce' }, '', html)
    await expect.poll(() => page.locator('#countdown').count(), { timeout: 5_000 }).toBe(0)
    const between = await page.evaluate(
      () =>
        document.querySelector('#functions')!.getBoundingClientRect().top -
        document.querySelector('#cover')!.getBoundingClientRect().bottom,
    )
    expect(Math.abs(between)).toBeLessThan(1)
    await page.context().close()
  }, 40_000)

  it('starts at the top again after a reload, so the film always ends on the cover', async (ctx) => {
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
  }, 90_000)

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

  it('hides the song and “Bigger text” buttons behind the curtains; the tap starts the couple’s song', async (ctx) => {
    if (!browser) return ctx.skip()
    const sample = switched(loadSample(SAMPLE), { easyMode: true })
    const html = served({
      ...sample,
      music: { on: true, song: { id: 'sng_testsong1', title: 'Our song' } },
    } as EventContent)
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await context.newPage()
    await page.route('**/render?**', (route) => route.fulfill({ contentType: 'text/html', body: html }))
    await page.route('**/sng_testsong1**', (route) =>
      route.fulfill({ contentType: 'audio/wav', body: silence() }),
    )
    await page.goto(base, { waitUntil: 'load' })
    const song = page.locator('[data-lme-song]')
    // Hidden from sight is also out of the tab order.
    expect(await song.evaluate((el) => getComputedStyle(el).visibility)).toBe('hidden')
    await page.waitForSelector('.lme-easy', { state: 'attached', timeout: 10_000 })
    expect(await page.locator('.lme-easy').evaluate((el) => getComputedStyle(el).visibility)).toBe('hidden')
    // It floats over the screen, so it must not sit inside the column.
    expect(await song.evaluate((el) => !!el.closest('main'))).toBe(false)
    await page.getByRole('button', { name: 'Open the invitation' }).click()
    await expect
      .poll(() => song.evaluate((el) => el.getAttribute('aria-pressed')), { timeout: 10_000 })
      .toBe('true')
    await page.waitForSelector('#sl-opening.is-gone', { state: 'attached', timeout: 40_000 })
    expect(await song.isVisible()).toBe(true)
    expect(await page.locator('.lme-easy').isVisible()).toBe(true)
    await context.close()
  }, 60_000)

  it('breaks a word wider than the page, and keeps ordinary words in headings whole', async (ctx) => {
    if (!browser) return ctx.skip()
    const sample = loadSample(SAMPLE)
    const long = 'Sreepadmanabhaswamikshetramkalyanamandapam'
    const page = await phone(
      { viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' },
      '',
      served({
        ...sample,
        occasion: 'engagement',
        functions: [
          { ...sample.functions[0]!, name: long, venueName: long },
          { ...sample.functions[1]!, name: 'Grihapravesham celebration' },
        ],
        links: [{ ...sample.links[0]!, label: long.slice(0, 40) }],
      }),
    )
    // The guest's "Bigger text" is the widest the letters get.
    await page.evaluate(() => document.documentElement.setAttribute('data-easy', 'true'))
    const faults = () =>
      page.evaluate(
        (word) => {
          const out: string[] = []
          const texts = document.createTreeWalker(document.querySelector('main.page')!, NodeFilter.SHOW_TEXT)
          while (texts.nextNode()) {
            const node = texts.currentNode as Text
            const el = node.parentElement!
            if (el.closest('.sl-album')) continue
            for (const m of node.data.matchAll(/\S+/g)) {
              const range = document.createRange()
              range.setStart(node, m.index)
              range.setEnd(node, m.index + m[0].length)
              const boxes = [...range.getClientRects()]
              if (boxes.some((r) => r.left < -1 || r.right > window.innerWidth + 1)) out.push(`past ${m[0]}`)
              const lines = new Set(boxes.map((r) => Math.round(r.top / 4))).size
              if (el.closest('h1, h2, h3') && lines > 1 && !m[0].startsWith(word)) out.push(`split ${m[0]}`)
            }
          }
          return out
        },
        long.slice(0, 40),
      )
    await expect.poll(faults, { timeout: 8_000 }).toEqual([])
    for (const width of [320, 390, 460, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      await expect.poll(faults, { timeout: 8_000 }).toEqual([])
      expect(await sideways(page)).toBeLessThanOrEqual(0)
    }
    // A word that long is still large enough to read.
    expect(
      await page
        .locator('.sl-fn h3')
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
    ).toBeGreaterThan(18)
    await page.context().close()
  }, 60_000)

  it('shrinks very long names until the sky over the lake holds them', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' }, '', served(loadSample('long-names.json')))
    const fits = () =>
      page.evaluate(() => {
        const box = document.querySelector<HTMLElement>('.sl-words')!
        const card = document.querySelector<HTMLElement>('.sl-card')!
        const names = [...document.querySelectorAll<HTMLElement>('h1 .sl-n')]
        return (
          box.offsetHeight <= card.clientHeight * 0.46 + 1 &&
          names.every((n) => n.scrollWidth <= n.clientWidth + 1)
        )
      })
    await expect.poll(fits, { timeout: 8_000 }).toBe(true)
    expect(await sideways(page)).toBeLessThanOrEqual(0)
    await page.context().close()
  }, 40_000)

  it('steps two full names down as far as the kit does: never more than 46% of the picture', async (ctx) => {
    if (!browser) return ctx.skip()
    const sample = loadSample(SAMPLE)
    for (const people of [
      { primary: 'Anjali Menon', secondary: 'Karthik Nair' },
      { primary: 'Anu Mary Thomas', secondary: 'George Kurian Varghese' },
    ])
      for (const height of [660, 852]) {
        const page = await phone(
          { viewport: { width: 393, height }, reducedMotion: 'reduce' },
          '',
          served({ ...sample, people: { ...sample.people, ...people } }),
        )
        const share = () =>
          page.evaluate(
            () =>
              document.querySelector<HTMLElement>('.sl-words')!.offsetHeight /
              document.querySelector<HTMLElement>('.sl-card')!.clientHeight,
          )
        await expect.poll(share, { timeout: 8_000 }).toBeLessThanOrEqual(0.461)
        await page.context().close()
      }
  }, 60_000)

  it('shows a tapped photo whole and in its own shape, clear of the viewer’s buttons', async (ctx) => {
    if (!browser) return ctx.skip()
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 1280, height: 800 },
    ]) {
      const page = await phone({ viewport, reducedMotion: 'reduce' })
      await scrollTo(page, '#album')
      await page.locator('#album img').first().click()
      const shown = () =>
        page.evaluate(() => {
          const img = document.querySelector<HTMLImageElement>('.lme-viewer figure img')
          if (!img?.complete || !img.naturalWidth) return 'waiting'
          const r = img.getBoundingClientRect()
          const bar = document.querySelector('.lme-viewer .lme-bar')!.getBoundingClientRect()
          const own = Number(img.getAttribute('width')) / Number(img.getAttribute('height'))
          // On a wide screen the box may be wider than the photo, which then stands whole inside it.
          return r.top >= 0 && r.bottom <= bar.top + 1 && r.width / r.height > own - 0.05
        })
      await expect.poll(shown, { timeout: 10_000 }).toBe(true)
      await page.locator('.lme-viewer button', { hasText: 'Next' }).click({ timeout: 5_000 })
      await expect.poll(shown, { timeout: 10_000 }).toBe(true)
      await page.context().close()
    }
  }, 40_000)

  it('draws Malayalam names at the kit’s size, and the elders’ letters 12.5% larger', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone(
      { reducedMotion: 'reduce' },
      '',
      served(withFonts(loadSample('malayalam.json'), 'easy')),
    )
    const px = (selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
    await page.waitForSelector('h1 .sl-indic', { timeout: 5_000 })
    expect((await px('h1 .sl-indic')) / (await px('h1 .sl-n'))).toBeCloseTo(0.72, 2)
    expect(await px('html')).toBe(18)
    await page.evaluate(() => document.documentElement.setAttribute('data-easy', 'true'))
    await expect.poll(() => px('html'), { timeout: 5_000 }).toBe(22)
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
    await page.waitForSelector('#sl-opening.is-gone', { state: 'attached', timeout: 15_000 })
    expect(await visibility(page)).toBe('visible')
    await context.close()
  }, 40_000)

  it('works boxed in, as “Try it live” shows it: no storage, no address of its own', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await context.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route('**/boxed', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: `<iframe sandbox="allow-scripts allow-forms" src="${base}" style="border:0;width:390px;height:800px"></iframe>`,
      }),
    )
    // The live worker lets its files be read from a boxed page; the preview does not say so itself.
    await page.route(/\/(_t|_lme)\//, async (route) => {
      const response = await route.fetch({ maxRetries: 3 })
      await route.fulfill({
        response,
        headers: { ...response.headers(), 'access-control-allow-origin': '*' },
      })
    })
    await page.goto(new URL('/boxed', base).href, { waitUntil: 'load' })
    const frame = page.frameLocator('iframe')
    await frame.getByRole('button', { name: 'Open the invitation' }).click()
    await frame.locator('#sl-opening.is-gone').waitFor({ state: 'attached', timeout: 40_000 })
    await expect
      .poll(() => frame.locator('.sl-when').evaluate((el) => getComputedStyle(el).opacity), {
        timeout: 10_000,
      })
      .toBe('1')
    expect(errors).toEqual([])
    await context.close()
  }, 60_000)

  it('with reduced motion: no opening, nothing moves, and the journey is a plain list with its landings', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('#sl-opening').isVisible()).toBe(false)
    expect(await visibility(page)).toBe('visible')
    expect(await page.locator('.sl-boat').isVisible()).toBe(false)
    const lands = page.locator('.sl-land')
    expect(await lands.count()).toBe(5)
    for (let i = 0; i < 5; i++) expect(await lands.nth(i).isVisible()).toBe(true)
    expect(
      await page.evaluate(
        () =>
          [...document.querySelectorAll('.sl-w, .sl-w0, .sl-write')].filter(
            (el) => getComputedStyle(el).opacity === '0',
          ).length,
      ),
    ).toBe(0)
    expect(await page.locator('.sl-fall').count()).toBe(0)
    expect(
      await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length),
    ).toBe(0)
    await reply(page)
    await page.waitForSelector('.sl-done:not([hidden])', { timeout: 10_000 })
    expect(await opacity(page, '.sl-shut')).toBe(1)
    expect(await sideways(page)).toBeLessThanOrEqual(0)
    await page.context().close()
  }, 40_000)

  it('without JavaScript: the names, the list with its landings and the reply form', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ javaScriptEnabled: false })
    expect(await page.locator('#sl-opening').isVisible()).toBe(false)
    expect(await visibility(page)).toBe('visible')
    expect(await page.locator('h1 .sl-n').first().isVisible()).toBe(true)
    expect(await page.locator('.sl-boat').isVisible()).toBe(false)
    expect(await page.locator('.sl-land').first().isVisible()).toBe(true)
    expect(await page.locator('.sl-fn .sl-day').first().isVisible()).toBe(true)
    expect(await page.locator('#sl-name').isVisible()).toBe(true)
    await page.context().close()
  }, 40_000)

  it('live map on: the map stands in the kit’s frame inside the column', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone(
      { viewport: { width: 393, height: 852 }, reducedMotion: 'reduce' },
      '',
      served(switched(loadSample(SAMPLE), { liveMap: true })),
    )
    const box = (await page.locator('.sl-fn iframe').first().boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(393)
    expect(Math.round(box.height)).toBe(220)
    expect(await sideways(page)).toBeLessThanOrEqual(0)
    await page.context().close()
  }, 40_000)

  it('ends with its own strip and keeps “Report this page” clear of the “Bigger text” button', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone(
      { viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' },
      '',
      served(switched(loadSample(SAMPLE), { easyMode: true })),
    )
    await page.locator('.lme-easy').click()
    const gap = () =>
      page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight)
        const box = (s: string) => document.querySelector(s)!.getBoundingClientRect()
        return {
          clear: box('.lme-easy').top - box('.sl-made p').bottom,
          strip: document.documentElement.scrollHeight - window.scrollY - box('main.page').bottom,
        }
      })
    await expect.poll(async () => (await gap()).clear, { timeout: 5_000 }).toBeGreaterThanOrEqual(0)
    expect(Math.abs((await gap()).strip)).toBeLessThanOrEqual(1)
    // The kit's own bigger letters, not a zoomed page.
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('20px')
    await page.context().close()
  }, 40_000)
})
