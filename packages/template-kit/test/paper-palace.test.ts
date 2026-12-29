import { join } from 'node:path'
import type { Server } from 'node:http'
import type { Browser, BrowserContextOptions, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { EventContent } from '@linksmyevent/content'
import { buildBundle } from '../src/bundle'
import { launchBrowser } from '../src/check/browser'
import { renderLocal } from '../src/local-render'
import { startPreview } from '../src/preview'
import { loadSample } from '../src/samples'

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'paper-palace')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/paper-palace@1.0.0/assets'

const named = (content: EventContent, names: string[]): EventContent => ({
  ...content,
  functions: names.map((name, i) => ({ ...content.functions[0]!, id: `fn_test${i}`, name })),
})
/** The same page with only these sections, in this order. */
const ordered = (content: EventContent, types: string[]): EventContent => ({
  ...content,
  sections: types.map((type) => ({ type, enabled: true })) as EventContent['sections'],
})
const switched = (content: EventContent, settings: Partial<EventContent['settings']>): EventContent => ({
  ...content,
  settings: { ...content.settings, ...settings },
})
/** The paper room each function gets, in order: its kind and its picture. */
const arts = (html: string) =>
  [...html.matchAll(/class="pp-fn pp-k-(\w+)"[^>]*><div class="pp-prop"><img src="[^"]*\/(\w+)\.webp"/g)].map(
    (m) => `${m[1]}:${m[2]}`,
  )
/** The big pieces of the page, from top to bottom. */
const pieces = (html: string) =>
  [
    ...html.matchAll(
      /<section class="pp-sec pp-(cover|count|story|functions|venues|dress|reply|photos|live|know|links|closing)\b/g,
    ),
  ].map((m) => m[1])

describe('Paper Palace (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, now?: Date) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...(now ? { now } : {}) })
  const html = draw(content)

  it('opens with the paper crane, the couple’s letters and the owner’s film with its music', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain('playsinline')
    // The film keeps its music: it is not muted in the markup, and the Sound button waits beside Skip.
    expect(film).not.toContain('muted')
    expect(film).not.toContain('autoplay')
    expect(html).toContain(`<img class="pp-still" src="${ASSETS}/crane.webp"`)
    expect(html).toContain('<span class="pp-mono">P &amp; R</span><span class="pp-tap">Tap to open</span>')
    expect(html).toContain(
      '<button class="pp-sound" type="button" hidden aria-pressed="true">Sound on</button><button class="pp-skip" type="button" hidden>Skip</button>',
    )
    expect(html).toMatch(/<div class="pp-opening" data-part="envelope" hidden>/)
  })

  it('writes the hosts, the names, the invitation line and the date in the carved paper window', () => {
    expect(html).toContain(
      '<p class="pp-hosts" data-part="above-names">With the blessings of the Menon and Nair families</p>',
    )
    expect(html).toContain(
      '<h1 class="pp-names" data-part="names"><span>Priya</span> <span class="pp-amp">&amp;</span> <span>Rahul</span></h1>',
    )
    expect(html).toContain('<p class="pp-invite">invite you to their wedding</p>')
    expect(html).toContain('<p class="pp-date pp-coverDate" data-part="date">Sunday, 14 February 2027</p>')
    expect(html).toContain('<p class="pp-tagline">Two families, one celebration</p>')
    expect(html).toContain(
      `<img class="pp-far" src="${ASSETS}/scene.webp" alt="" width="1152" height="2048"><img class="pp-near" src="${ASSETS}/frame.webp"`,
    )
    const one = draw({ ...content, occasion: 'engagement', people: { primary: 'Anjali' } })
    expect(one).toContain('<h1 class="pp-names" data-part="names"><span>Anjali</span></h1>')
    expect(one).toContain('invites you to the engagement')
    expect(one).not.toContain('class="pp-hosts"')
    expect(one).toContain('<span class="pp-mono">A</span>')
  })

  it('stands the cover photo in a second paper window; without one the tagline goes under the palace', () => {
    expect(html).toMatch(
      /<div class="pp-portrait"><img class="pp-coverPhoto" src="[^"]+"[^>]*><img class="pp-win" src="[^"]*\/frame\.webp"/,
    )
    const bare = draw({ ...content, cover: { tagline: 'Two families' } })
    expect(bare).toContain('class="pp-sec pp-cover pp-no-photo"')
    expect(bare).not.toContain('class="pp-portrait"')
    expect(bare).toContain('</div><p class="pp-tagline pp-under">Two families</p>')
    expect(bare).not.toContain('<p class="pp-tagline">')
  })

  it('picks each function’s paper room from its name, as the kit’s list does; any other name gets the wedding room', () => {
    expect(arts(html)).toEqual(['haldi:v1', 'mehendi:v2', 'sangeet:v3', 'wedding:v4', 'reception:v5'])
    expect(
      arts(
        draw(
          named(content, [
            'Mehendi, Mangala Snanam and Ganesh Puja',
            'Henna night',
            'Garba',
            'Ring ceremony',
            'Muhurtham',
            'हल्दी',
            'Wedding',
          ]),
        ),
      ),
    ).toEqual([
      'haldi:v1',
      'mehendi:v2',
      'sangeet:v3',
      'reception:v5',
      'wedding:v4',
      'haldi:v1',
      'wedding:v4',
    ])
    expect(html).toContain(
      '<h3>Haldi</h3><p class="pp-day">Friday, 12 February</p><p class="pp-hour">9:00 am to 12:00 pm</p>',
    )
    expect(html).toContain(`<div class="pp-hills" aria-hidden="true"><img src="${ASSETS}/hill1.webp"`)
    expect(html).toContain('<div class="pp-fn-list pp-n5">')
    // A long name steps down a size, as in the kit.
    expect(draw(named(content, ['Mehendi and Mangala Snanam']))).toContain('<h3 class="pp-long">')
  })

  it('lays one sheet of paper for each place, with its functions, directions and a calendar line for each', () => {
    const sheets = [...html.matchAll(/<article class="pp-sheet pp-venue">.*?<\/article>/gs)].map((m) => m[0])
    expect(sheets).toHaveLength(new Set(content.functions.map((f) => f.venueName)).size)
    const shared = draw({
      ...content,
      functions: content.functions.map((f, i) => ({
        ...f,
        venueName: i < 2 ? 'Menon Family Home' : 'The Lake Pavilion',
        notes: i < 2 ? 'Shoes off at the gate, please.' : undefined,
      })),
    })
    const two = [...shared.matchAll(/<article class="pp-sheet pp-venue">.*?<\/article>/gs)].map((m) => m[0])
    expect(two).toHaveLength(2)
    expect(two[0]).toContain('<h3 class="pp-long">Menon Family Home</h3><p class="pp-for">Haldi, Mehendi</p>')
    // The same note written on two functions is said once.
    expect(two[0]!.match(/class="pp-note"/g)).toHaveLength(1)
    expect(two[0]!.match(/>Get directions<\/a>/g)).toHaveLength(1)
    expect(two[0]!.match(/<span>Add to calendar<\/span>/g)).toHaveLength(2)
    expect(two[1]!.match(/<span>Add to calendar<\/span>/g)).toHaveLength(3)
    expect(two[0]).toContain('href="/_ics/evt_preview/fn_haldi0001.ics" download')
    // The couple's switch (the kit's showLiveMap). The map needs Linksmyevent's map key; without one the
    // directions button stands alone.
    expect(html).not.toContain('<iframe')
    const live = draw(switched(content, { liveMap: true }))
    if (live.includes('<iframe'))
      expect(live).toMatch(/<iframe src="https:\/\/www\.google\.com\/maps\/embed[^"]*" title="Map of /)
    expect(bundle.manifest.options).toEqual(['liveMap', 'dressColours'])
  })

  it('what to wear: the elephants, only functions with a dress code, and the couple’s switch hides the colour dots', () => {
    const worn = draw({
      ...content,
      functions: content.functions.map((f, i) => ({
        ...f,
        dressCode: i === 0 ? 'Yellows and whites' : undefined,
      })),
    })
    expect(worn).toContain('<dt>Haldi</dt><dd>Yellows and whites</dd>')
    expect(worn.match(/<dt>/g)).toHaveLength(1)
    expect(worn).toContain('<div class="pp-dots" aria-hidden="true">')
    expect(worn).toContain(`<img class="pp-eleph" src="${ASSETS}/eleph.webp"`)
    const all = { ...content, functions: content.functions.map((f) => ({ ...f, dressCode: 'Silks' })) }
    const hidden = draw(switched(all, { dressColours: false }))
    expect(hidden).toContain('class="pp-dressList"')
    expect(hidden).not.toContain('class="pp-dots"')
    const none = draw({
      ...content,
      functions: content.functions.map((f) => ({ ...f, dressCode: undefined })),
    })
    expect(none).not.toContain('id="dress"')
  })

  it('keeps the kit’s order whatever order the couple chose', () => {
    const kit = pieces(html)
    expect(kit.slice(0, 5)).toEqual(['cover', 'count', 'story', 'functions', 'venues'])
    expect(kit.at(-1)).toBe('closing')
    expect(kit.indexOf('reply')).toBeLessThan(kit.indexOf('photos'))
    const mixed = draw(
      ordered(content, ['footer', 'album', 'rsvp', 'functions', 'story', 'countdown', 'cover']),
    )
    expect(pieces(mixed)).toEqual([
      'cover',
      'count',
      'story',
      'functions',
      'venues',
      'dress',
      'reply',
      'photos',
      'closing',
    ])
    // Nothing is left over, and the strip under the page comes last.
    expect(mixed).not.toContain('<!--pp:')
    expect(mixed.indexOf('class="pp-made"')).toBeGreaterThan(mixed.indexOf('</main>'))
  })

  it('writes the story with a new paragraph at each blank line, and the photo on its sheets of paper', () => {
    const story = draw({
      ...content,
      story: {
        heading: 'Our story',
        text: 'We met at a wedding.\n\nHe offered me jalebi.\n\n\nSix years later.',
      },
    })
    const text = story.match(/<div class="pp-storyText">(.*?)<\/div>/s)?.[1] ?? ''
    expect([...text.matchAll(/<p>([^<]+)<\/p>/g)].map((m) => m[1])).toEqual([
      'We met at a wedding.',
      'He offered me jalebi.',
      'Six years later.',
    ])
    expect(story).toContain('class="pp-sec pp-story pp-no-story-photo"')
    expect(html).toMatch(/<figure class="pp-storyFig"><img src="[^"]+"/)
    const photo = draw({ ...content, story: { ...content.story, text: '' } })
    expect(photo).not.toContain('class="pp-storyText"')
  })

  it('shows the photos two by two and then one wide; a last one left alone is wide too', () => {
    const wide = [...html.matchAll(/<figure( class="pp-wide")?>/g)].map((m) => Boolean(m[1]))
    const n = content.album.photos.length
    expect(wide).toHaveLength(n)
    wide.forEach((w, i) => expect(w).toBe(i % 3 === 2 || (i % 3 === 0 && i === n - 1)))
    // None of the kit's sample photos of people is shipped, and neither are its own copies of GSAP.
    for (const name of Object.keys(bundle.assets)) {
      expect(name).not.toMatch(/photo-/)
      expect(name).not.toMatch(/gsap|ScrollTrigger/)
    }
  })

  it('keeps the reply form the renderer expects, in the kit’s words, with the wishes on their own sheet', () => {
    expect(html).toContain('<form class="pp-sheet pp-form" data-rsvp')
    expect(html).toContain('<h2>Will you come?</h2>')
    expect(html).toContain('name="fn-fn_haldi0001" value="coming" data-fn="fn_haldi0001"')
    expect(html).toContain('data-when-coming')
    expect(html).toContain('data-stepper')
    expect(html).toContain('data-turnstile')
    expect(html).toContain('data-rsvp-status')
    expect(html).toContain('<button class="pp-btn pp-send" type="submit">Send reply</button>')
    const reply = html.match(/<section class="pp-sec pp-reply".*?<\/section>\s*<section/s)?.[0] ?? html
    expect(html).toMatch(/<div class="pp-sheet pp-wishbox"><section id="lme-wishes"/)
    expect(reply).toContain('pp-thanks')
    // Wishes without a reply still lie on their sheet.
    const only = draw(ordered(content, ['cover', 'functions', 'footer']))
    if (only.includes('lme-wishes'))
      expect(only).toContain('<section class="pp-sec pp-reply pp-only-wishes">')
  })

  it('counts down to the day over the paper lotus, and the countdown is gone after it', () => {
    expect(html).toMatch(/class="pp-sec pp-count" id="countdown"[^>]*data-pp-clock="[^"]+"/)
    expect(html).toContain(`<img class="pp-lotus" src="${ASSETS}/lotus.webp"`)
    expect(html).toContain('<h2>Until we say yes</h2>')
    expect(draw({ ...content, occasion: 'engagement' })).toContain('<h2>Until the rings</h2>')
    expect(draw({ ...content, occasion: 'anniversary' })).toContain('<h2>Until we celebrate</h2>')
    expect(draw(content, new Date('2027-03-01T06:00:00Z'))).not.toContain('id="countdown"')
  })

  it('ends on the palace at night with the names and the date, and leaves the kit’s closing line out', () => {
    const closing = html.match(/<section class="pp-sec pp-closing".*?<\/section>/s)?.[0] ?? ''
    expect(closing).toContain(
      `<div class="pp-scene pp-night" aria-hidden="true"><img src="${ASSETS}/night.webp"`,
    )
    expect(closing).toContain('<h2 class="pp-names pp-closeNames"><span>Priya</span>')
    expect(closing).toContain('<p class="pp-date pp-closeDate">Sunday, 14 February 2027</p>')
    expect(closing).not.toContain('pp-tagline')
  })

  it('uses the kit’s letters for the couple’s two font choices', () => {
    expect(html).not.toMatch(/<html[^>]*data-pp-fonts/)
    expect(draw({ ...content, look: { ...content.look, fonts: 'easy' } })).toMatch(
      /<html[^>]*data-pp-fonts="elders"/,
    )
    expect(draw({ ...content, look: { ...content.look, fonts: 'modern' } })).toMatch(
      /<html[^>]*data-pp-fonts="modern"/,
    )
  })

  it('leaves the opening out of the couple’s preview', () => {
    const preview = renderLocal(bundle, content, { origin: 'http://localhost', preview: 'page' })
    expect(preview).not.toContain('class="pp-opening"')
    expect(preview).toContain('class="pp-sec pp-cover"')
  })

  it('escapes the couple’s words everywhere, marks included', () => {
    const sly = draw({
      ...content,
      people: { primary: '<!--pp:bye-->', secondary: '<b>x</b>' },
      story: { heading: '<!--wish-->', text: '<script>1</script>' },
    })
    expect(sly).not.toContain('<b>x</b>')
    expect(sly).not.toContain('<script>1</script>')
    expect(pieces(sly).filter((p) => p === 'closing')).toHaveLength(1)
  })
})

// ---------------------------------------------------------------- in a browser
let browser: Browser | null = null
let server: Server | undefined
let base = ''

beforeAll(async () => {
  browser = await launchBrowser()
  if (!browser) return
  const preview = await startPreview(dir, 0, { quiet: true })
  server = preview.server
  base = `http://localhost:${preview.port}/render?sample=`
}, 60_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
})

async function phone(
  options: BrowserContextOptions = {},
  sample = SAMPLE,
  before?: (page: Page) => Promise<void>,
): Promise<{ page: Page; errors: string[] }> {
  const context = await browser!.newContext({ viewport: { width: 390, height: 844 }, ...options })
  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  if (before) await before(page)
  await page.goto(base + sample, { waitUntil: 'load' })
  return { page, errors }
}
const locked = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('pp-locked'))
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const opacity = (page: Page, sel: string) =>
  page
    .locator(sel)
    .first()
    .evaluate((e) => parseFloat(getComputedStyle(e).opacity))
const tap = (page: Page) => page.locator('.pp-openCard').click()
async function skipOpening(page: Page) {
  await tap(page)
  await page.locator('.pp-skip').click()
  await page.waitForSelector('.pp-opening', { state: 'detached' })
}

const goTo = (page: Page, sel: string, from = 0.5) =>
  page.evaluate(
    ([s, f]) => {
      const el = document.querySelector(s as string)!
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - window.innerHeight * (f as number))
    },
    [sel, from] as const,
  )

describe('Paper Palace in a browser', () => {
  it('waits on the paper crane, plays the film with its music on the tap, ends it on the cover and stands the names up', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('pp-locked'))
    expect(await page.locator('.pp-mono').innerText()).toBe('P & R')
    expect(await page.locator('.pp-opening').isVisible()).toBe(true)
    // The page behind cannot be reached, and the film and its two buttons wait unseen.
    expect(await page.locator('.pp-page').evaluate((e: HTMLElement) => e.inert)).toBe(true)
    expect(await opacity(page, '.pp-film')).toBe(0)
    expect(await page.locator('.pp-sound').isVisible()).toBe(false)
    expect(await page.locator('.pp-skip').isVisible()).toBe(false)
    const film = () =>
      page.evaluate(() => {
        const f = document.querySelector<HTMLVideoElement>('.pp-film')
        return f ? { t: f.currentTime, muted: f.muted, paused: f.paused } : null
      })
    // Nothing plays before the guest's tap.
    expect((await film())!.paused).toBe(true)
    // Where the film lies when the page is handed over: on the cover's own stage, as the kit seats it.
    const seated = page.evaluate(
      () =>
        new Promise<number[]>((done) => {
          new MutationObserver(() => {
            if (document.documentElement.classList.contains('pp-locked')) return
            const s = document.querySelector('.pp-show')!.getBoundingClientRect()
            const u = parseFloat(document.documentElement.style.getPropertyValue('--pp-u')) || 1
            done([s.top, s.width - 474.75 * u, s.left + s.width / 2 - innerWidth / 2])
          }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
        }),
    )
    const started = Date.now()
    await tap(page)
    expect(await page.locator('.pp-skip').isVisible()).toBe(true)
    expect(await page.locator('.pp-sound').innerText()).toBe('Sound on')
    await expect.poll(() => opacity(page, '.pp-film'), { timeout: 10_000 }).toBe(1)
    const playing = await film()
    // The kit's default: the music plays. (A browser that refuses sound plays the film without it.)
    if (!playing!.muted) expect(await page.locator('.pp-sound').getAttribute('aria-pressed')).toBe('true')
    // The Sound button turns the music off and on.
    await page.locator('.pp-sound').click()
    expect((await film())!.muted).toBe(!playing!.muted)
    expect(await page.locator('.pp-sound').innerText()).toBe(playing!.muted ? 'Sound on' : 'Sound off')
    await page.locator('.pp-sound').click()
    expect((await film())!.muted).toBe(playing!.muted)
    for (const off of await seated) expect(Math.abs(off)).toBeLessThan(3)
    // The kit hands the page over at 87% of its 8 s film.
    expect(Date.now() - started).toBeGreaterThan(6_500)
    expect(await locked(page)).toBe(false)
    expect(await page.locator('.pp-page').evaluate((e: HTMLElement) => e.inert)).toBe(false)
    // After the film the palace already stands: every sheet is up and the flat picture is gone.
    expect(await page.locator('.pp-stage .pp-lay').count()).toBe(6)
    expect(await page.locator('.pp-far').count()).toBe(0)
    await page.waitForSelector('.pp-opening', { state: 'detached', timeout: 30_000 })
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    // The names are cut into paper letters and stand up.
    await expect
      .poll(() => page.locator('.pp-cover .pp-names .pp-ch').count(), { timeout: 10_000 })
      .toBe('PriyaRahul'.length + 1)
    await expect
      .poll(() => opacity(page, '.pp-cover .pp-names .pp-ch:last-child'), { timeout: 10_000 })
      .toBe(1)
    await expect.poll(() => opacity(page, '.pp-coverDate'), { timeout: 10_000 }).toBe(1)
    expect(await page.locator('.pp-cover .pp-names').getAttribute('aria-label')).toBe('Priya & Rahul')
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('Skip ends the film at once, and the palace pops up from its sheets of paper', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await tap(page)
    await page.locator('.pp-skip').click()
    expect(await locked(page)).toBe(false)
    await page.waitForSelector('.pp-opening', { state: 'detached', timeout: 5_000 })
    // The paper window comes forward and the front sheet unfolds to stand upright.
    await expect.poll(() => opacity(page, '.pp-near'), { timeout: 10_000 }).toBe(1)
    await expect
      .poll(() => page.locator('.pp-lay.pp-front').evaluate((e: HTMLElement) => e.style.transform), {
        timeout: 10_000,
      })
      .toContain('rotateX(0deg)')
    expect(await page.locator('.pp-pbird').count()).toBe(3)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('a film that cannot play: the first picture grows and melts into the page', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({}, SAMPLE, async (p) => {
      await p.route('**/opening.mp4', (route) => route.abort())
    })
    await page.waitForFunction(() => document.documentElement.classList.contains('pp-locked'))
    const started = Date.now()
    await tap(page)
    await page.waitForSelector('.pp-opening', { state: 'detached', timeout: 30_000 })
    // The still grows for 0.9 s before the page is handed over, then melts away for 1.1 s.
    expect(Date.now() - started).toBeGreaterThan(2_000)
    expect(await locked(page)).toBe(false)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    await expect.poll(() => opacity(page, '.pp-near'), { timeout: 10_000 }).toBe(1)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('each function is a lit paper room on a WebGL canvas, and without WebGL the plain pictures show', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    const gl = await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2')))
    await skipOpening(page)
    // Every room has its view, its two paper rings and its canvas; the night has one too.
    expect(await page.locator('.pp-fn .pp-prop .pp-view canvas.pp-room').count()).toBe(5)
    expect(await page.locator('.pp-fn .pp-prop .pp-ring').count()).toBe(10)
    expect(await page.locator('.pp-night canvas.pp-room').count()).toBe(1)
    await goTo(page, '.pp-fn .pp-prop', 0.3)
    if (gl) await expect.poll(() => opacity(page, '.pp-fn .pp-room'), { timeout: 15_000 }).toBe(1)
    expect(errors).toEqual([])
    await page.context().close()

    const plain = await phone({}, SAMPLE, async (p) => {
      await p.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function (
          this: HTMLCanvasElement,
          kind: string,
          ...rest: unknown[]
        ) {
          return kind === 'webgl2' ? null : (get as (...a: unknown[]) => unknown).call(this, kind, ...rest)
        } as typeof get
        if (typeof OffscreenCanvas !== 'undefined') {
          const off = OffscreenCanvas.prototype.getContext
          OffscreenCanvas.prototype.getContext = function (
            this: OffscreenCanvas,
            kind: string,
            ...rest: unknown[]
          ) {
            return kind === 'webgl2' ? null : (off as (...a: unknown[]) => unknown).call(this, kind, ...rest)
          } as typeof off
        }
      })
    })
    await skipOpening(plain.page)
    await goTo(plain.page, '.pp-fn .pp-prop', 0.3)
    await expect.poll(() => opacity(plain.page, '.pp-fn .pp-prop'), { timeout: 10_000 }).toBe(1)
    // The canvas stays unseen and the room's own picture shows.
    expect(await opacity(plain.page, '.pp-fn .pp-room')).toBe(0)
    expect(await plain.page.locator('.pp-fn .pp-view img').first().isVisible()).toBe(true)
    expect(plain.errors).toEqual([])
    await plain.page.context().close()
  }, 90_000)

  it('as the guest scrolls: the photo’s window unfolds, the rooms stand up, the elephants walk in, the sheets unfold', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    // Nothing further down has started yet.
    expect(await opacity(page, '.pp-fn .pp-prop')).toBe(0)
    expect(await opacity(page, '.pp-venue')).toBe(0)
    expect(await opacity(page, '.pp-storyText p')).toBe(0)
    expect(await opacity(page, '.pp-album figure')).toBe(0)
    await goTo(page, '.pp-portrait', 0.5)
    await expect
      .poll(() => page.locator('.pp-coverPhoto').evaluate((e) => getComputedStyle(e).clipPath), {
        timeout: 10_000,
      })
      .toMatch(/^inset\(0%( 0%)*\)$/)
    await goTo(page, '.pp-lotus', 0.6)
    await expect.poll(() => opacity(page, '.pp-lotus'), { timeout: 10_000 }).toBe(1)
    await goTo(page, '.pp-storyFig', 0.5)
    await expect.poll(() => opacity(page, '.pp-storyFig'), { timeout: 10_000 }).toBe(1)
    expect(await page.locator('.pp-storyFig .pp-sheetb').count()).toBe(2)
    await goTo(page, '.pp-storyText', 0.6)
    await expect.poll(() => opacity(page, '.pp-storyText p'), { timeout: 10_000 }).toBe(1)
    await goTo(page, '.pp-fn .pp-prop', 0.5)
    await expect.poll(() => opacity(page, '.pp-fn .pp-prop'), { timeout: 10_000 }).toBe(1)
    // The last room is still folded flat while it is below the screen.
    expect(
      await page
        .locator('.pp-fn .pp-prop')
        .last()
        .evaluate((e) => getComputedStyle(e).opacity),
    ).toBe('0')
    // A function's name is cut into paper letters that stand up.
    await goTo(page, '.pp-fn h3', 0.6)
    await expect.poll(() => opacity(page, '.pp-fn h3 .pp-ch:last-child'), { timeout: 10_000 }).toBe(1)
    await goTo(page, '.pp-venue', 0.6)
    await expect.poll(() => opacity(page, '.pp-venue'), { timeout: 10_000 }).toBe(1)
    expect(await page.locator('.pp-venues .pp-stack .pp-un').count()).toBe(
      2 * (await page.locator('.pp-venue').count()),
    )
    // The one picture of both elephants gives way to two cut-outs that walk in from the sides.
    expect(await page.locator('.pp-eleph').count()).toBe(0)
    expect(await page.locator('.pp-herd img').count()).toBe(2)
    await goTo(page, '.pp-dots', 0.6)
    await expect.poll(() => opacity(page, '.pp-dots i:last-child'), { timeout: 10_000 }).toBe(1)
    await goTo(page, '.pp-album figure', 0.6)
    await expect.poll(() => opacity(page, '.pp-album figure'), { timeout: 10_000 }).toBe(1)
    await goTo(page, '.pp-closeNames', 0.5)
    await expect.poll(() => opacity(page, '.pp-closeNames'), { timeout: 10_000 }).toBe(1)
    expect(await page.locator('canvas.pp-stars').count()).toBe(1)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 120_000)

  it('once the reply is saved the writing fades, the sheet folds down and a paper boat sails away', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    await page.route('**/_rsvp', (route) =>
      route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) }),
    )
    await goTo(page, '#rsvp', 0)
    // The reply's sheet unfolds first.
    await expect.poll(() => opacity(page, '.pp-form'), { timeout: 10_000 }).toBe(1)
    await page.locator('#pp-name').fill('Asha')
    const coming = page.locator('.pp-pick input[value="coming"]')
    // Chosen directly: a tap on these small radios can land beside them while the page is still moving.
    await coming.evaluateAll((radios) =>
      radios.forEach((r) => {
        ;(r as HTMLInputElement).checked = true
        r.dispatchEvent(new Event('input', { bubbles: true }))
        r.dispatchEvent(new Event('change', { bubbles: true }))
      }),
    )
    const tall = await page.locator('form[data-rsvp]').evaluate((e) => e.getBoundingClientRect().height)
    await page.getByRole('button', { name: 'Send reply' }).click()
    // The same sheet grows shorter while the form is still there.
    await expect
      .poll(
        () =>
          page
            .locator('form[data-rsvp]')
            .evaluate((e: HTMLElement) => (e.hidden ? Number.NaN : e.getBoundingClientRect().height)),
        { timeout: 15_000, interval: 50 },
      )
      .toBeLessThan(tall - 100)
    await page.waitForSelector('.pp-thanks:not([hidden])', { timeout: 15_000 })
    expect(await page.locator('.pp-thanksHead').getAttribute('aria-label')).toBe('See you there')
    expect(await page.locator('.pp-thanksText').textContent()).toBe('Thank you, Asha. Your reply is in.')
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    // The page has come to rest with the reply at the top of the screen.
    expect(await page.locator('#rsvp').evaluate((e) => Math.abs(e.getBoundingClientRect().top))).toBeLessThan(
      2,
    )
    // The kit's paper boat unfolds, then sails off to the right and is cleared away.
    expect(await page.locator('.pp-pboat svg path').count()).toBe(5)
    await expect.poll(() => opacity(page, '.pp-thanksText'), { timeout: 15_000 }).toBe(1)
    await expect.poll(() => page.locator('.pp-pboat').count(), { timeout: 20_000 }).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('a link that ends in #rsvp goes to the reply once the opening is over', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({}, SAMPLE + '#rsvp')
    await page.waitForFunction(() => document.documentElement.classList.contains('pp-locked'))
    await skipOpening(page)
    await expect
      .poll(() => page.locator('#rsvp').evaluate((e) => Math.abs(e.getBoundingClientRect().top)), {
        timeout: 10_000,
      })
      .toBeLessThan(60)
    await page.context().close()
  }, 60_000)

  it('counts down every second', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.pp-hms').isVisible()).toBe(true)
    const first = await page.locator('.pp-cdS').innerText()
    await expect.poll(() => page.locator('.pp-cdS').innerText(), { timeout: 5_000 }).not.toBe(first)
    await page.context().close()
  }, 60_000)

  it('with less motion: no opening, nothing hidden, and the palace is one flat picture', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.pp-opening').count()).toBe(0)
    expect(await locked(page)).toBe(false)
    expect(await page.evaluate(() => document.documentElement.classList.contains('pp-move'))).toBe(false)
    for (const sel of [
      '.pp-cover .pp-names',
      '.pp-hosts',
      '.pp-portrait',
      '.pp-far',
      '.pp-near',
      '.pp-storyText p',
      '.pp-fn .pp-prop',
      '.pp-fn h3',
      '.pp-fn .pp-txt p',
      '.pp-venue',
      '.pp-eleph',
      '.pp-dots i',
      '.pp-form',
      '.pp-album figure',
      '.pp-closeNames',
      '.pp-closeDate',
    ])
      expect(await opacity(page, sel), sel).toBe(1)
    expect(await page.locator('.pp-lay, .pp-page canvas, .pp-pbird, .pp-herd, .pp-ch').count()).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('shrinks very long names until the window and the closing hold them, clear of the paper sun, with no sideways scroll', async (ctx) => {
    if (!browser) return ctx.skip()
    for (const width of [360, 390, 430]) {
      const { page } = await phone({ viewport: { width, height: 844 } }, 'long-names.json')
      await skipOpening(page)
      const names = page.locator('.pp-cover .pp-names')
      await page.waitForFunction(() => document.querySelectorAll('.pp-cover .pp-names .pp-ch').length > 0)
      expect(await names.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
      expect(await names.evaluate((e) => e.getBoundingClientRect().height)).toBeLessThanOrEqual(144)
      // The last line of the cover's words ends above the paper sun.
      const gap = await page.evaluate(() => {
        const words = document.querySelector('.pp-coverDate')!.getBoundingClientRect().bottom
        return document.querySelector('.pp-lay.pp-sunp')!.getBoundingClientRect().top - words
      })
      expect(gap, `at ${width}px`).toBeGreaterThan(0)
      // A long word in a function's name steps down until it fits, so it is never broken in two.
      expect(
        await page
          .locator('.pp-fn h3')
          .evaluateAll((list) => list.every((e) => e.scrollWidth <= e.clientWidth + 1)),
      ).toBe(true)
      expect(await sideways(page)).toBe(0)
      await page.context().close()
    }
  }, 120_000)

  it('without JavaScript: no opening, and the names, the functions and the reply form are there', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ javaScriptEnabled: false })
    expect(await page.locator('.pp-opening').isVisible()).toBe(false)
    expect(await page.locator('.pp-cover .pp-names').isVisible()).toBe(true)
    expect(await page.locator('.pp-fn').count()).toBe(5)
    expect(await page.locator('form[data-rsvp] button[type=submit]').isVisible()).toBe(true)
    await page.context().close()
  }, 60_000)
})
