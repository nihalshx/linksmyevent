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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'silk-peacocks')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/silk-peacocks@1.0.0/assets'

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
/** The embroidery each function gets, in order: its kind and its picture. */
const arts = (html: string) =>
  [...html.matchAll(/class="sp-fn sp-k-(\w+)"[^>]*><div class="sp-prop"><img src="[^"]*\/(\w+)\.webp"/g)].map(
    (m) => `${m[1]}:${m[2]}`,
  )
/** The big pieces of the page, from top to bottom. */
const pieces = (html: string) =>
  [
    ...html.matchAll(
      /<section class="sp-sec sp-(cover|count|story|functions|venues|dress|reply|photos|live|know|links|closing)\b/g,
    ),
  ].map((m) => m[1])

describe('Silk Peacocks (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, now?: Date) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...(now ? { now } : {}) })
  const html = draw(content)

  it('opens with the tied silk bundle, the first letters, the owner’s film with its music, Sound and Skip', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain('playsinline')
    // The film has music: it is not muted in the markup, and it never plays by itself.
    expect(film).not.toContain('muted')
    expect(film).not.toContain('autoplay')
    expect(html).toContain(
      `<div class="sp-show"><img class="sp-still" src="${ASSETS}/bundle.webp" alt="" width="1152" height="2048">`,
    )
    expect(html).toContain('<span class="sp-mono">P &amp; R</span><span class="sp-tap">Tap to open</span>')
    expect(html).toContain(
      '<button class="sp-sound" type="button" hidden aria-pressed="true">Sound on</button>',
    )
    expect(html).toContain('<button class="sp-skip" type="button" hidden>Skip</button>')
    expect(html).toContain('data-part="envelope"')
    expect(draw({ ...content, people: { primary: ' Anjali' } })).toContain('<span class="sp-mono">A</span>')
  })

  it('ships the film with its sound track, exactly as the kit has it', () => {
    const film = bundle.assets['assets/opening.mp4']
    expect(film?.mime).toBe('video/mp4')
    const bytes = Buffer.from(film?.base64 ?? '', 'base64')
    expect(bytes.length).toBe(8_983_254)
    // An MP4 with a sound track names its audio codec (AAC: "mp4a") and has a sound handler ("soun").
    expect(bytes.includes(Buffer.from('mp4a'))).toBe(true)
    expect(bytes.includes(Buffer.from('soun'))).toBe(true)
  })

  it('writes the hosts, the names, the invitation line, the date and the tagline on the cover', () => {
    expect(html).toContain(
      '<p class="sp-hosts" data-part="above-names">With the blessings of the Menon and Nair families</p>',
    )
    expect(html).toContain(
      '<h1 class="sp-names" data-part="names"><span>Priya</span> <span class="sp-amp">&amp;</span> <span>Rahul</span></h1>',
    )
    expect(html).toContain('<p class="sp-invite">invite you to their wedding</p>')
    // The day and its month stay on one line, as in the kit.
    expect(html).toContain('<p class="sp-date" data-part="date">Sunday, 14&nbsp;February 2027</p>')
    expect(html).toContain('<p class="sp-tagline">Two families, one celebration</p>')
    const one = draw({ ...content, occasion: 'engagement', people: { primary: 'Anjali' } })
    expect(one).toContain('<h1 class="sp-names" data-part="names"><span>Anjali</span></h1>')
    expect(one).toContain('invites you to the engagement')
    expect(one).not.toContain('class="sp-hosts"')
  })

  it('embroiders the peacocks on the cover and hangs the photo on a silk panel; without a photo the panel is left out', () => {
    expect(html).toContain(`<img class="sp-birds" src="${ASSETS}/birds.webp" alt="" width="860" height="782"`)
    expect(html).toMatch(/<div class="sp-portrait"><img class="sp-coverPhoto" src="[^"]+"/)
    expect(html).toMatch(/<html[^>]*style="[^"]*--sp-panel:url\([^)]*\/panel\.webp\)/)
    expect(html).toMatch(/<html[^>]*style="[^"]*--sp-silk:url\([^)]*\/silk\.webp\)/)
    const bare = draw({ ...content, cover: {} })
    expect(bare).toContain('class="sp-sec sp-cover sp-no-photo"')
    expect(bare).not.toContain('class="sp-portrait"')
  })

  it('picks each function’s embroidery from its name, as the kit’s list does; any other name gets the wedding one', () => {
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
      '<h3>Haldi</h3><p class="sp-day">Friday, 12&nbsp;February</p><p class="sp-hour">9:00\u00a0am to 12:00\u00a0pm</p>',
    )
    // A long name steps down a size, as in the kit.
    expect(draw(named(content, ['Mehendi and Mangala Snanam']))).toContain('<h3 class="sp-long">')
  })

  it('lays one silk panel for each place under the embroidered palace, with its functions, directions and a calendar line for each', () => {
    expect(html).toContain(
      `<div class="sp-scene sp-palace" aria-hidden="true"><img src="${ASSETS}/palace.webp" alt="" width="900" height="675"`,
    )
    const sheets = [...html.matchAll(/<article class="sp-sheet sp-venue">.*?<\/article>/gs)].map((m) => m[0])
    expect(sheets).toHaveLength(new Set(content.functions.map((f) => f.venueName)).size)
    const shared = draw({
      ...content,
      functions: content.functions.map((f, i) => ({
        ...f,
        venueName: i < 2 ? 'Menon Family Home' : 'The Lake Pavilion',
        notes: i < 2 ? 'Shoes off at the gate, please.' : undefined,
      })),
    })
    const two = [...shared.matchAll(/<article class="sp-sheet sp-venue">.*?<\/article>/gs)].map((m) => m[0])
    expect(two).toHaveLength(2)
    expect(two[0]).toContain('<h3 class="sp-long">Menon Family Home</h3><p class="sp-for">Haldi, Mehendi</p>')
    // The same note written on two functions is said once.
    expect(two[0]!.match(/class="sp-note"/g)).toHaveLength(1)
    expect(two[0]!.match(/>Get directions<\/a>/g)).toHaveLength(1)
    expect(two[0]!.match(/<span>Add to calendar<\/span>/g)).toHaveLength(2)
    expect(two[1]!.match(/<span>Add to calendar<\/span>/g)).toHaveLength(3)
    expect(two[0]).toContain('href="/_ics/evt_preview/fn_haldi0001.ics" download')
  })

  it('the couple’s switches: a live map on each place, and the colour dots taken out', () => {
    expect(bundle.manifest.options).toEqual(['liveMap'])
    // Pages carry no Google Maps key (owner, 28 Dec 2026), so the live map draws nothing and breaks nothing.
    expect(html).not.toContain('<iframe')
    const mapped = draw(switched(content, { liveMap: true }))
    expect(mapped).not.toContain('<iframe')
    expect(mapped.match(/>Get directions<\/a>/g)).toHaveLength(
      new Set(content.functions.map((f) => f.venueName)).size,
    )
    const worn = draw({
      ...content,
      functions: content.functions.map((f, i) => ({
        ...f,
        dressCode: i === 0 ? 'Yellows and whites' : undefined,
      })),
    })
    expect(worn).toContain('<dt>Haldi</dt><dd>Yellows and whites</dd>')
    expect(worn.match(/<dt>/g)).toHaveLength(1)
    expect(worn).toContain(`<img class="sp-spools" src="${ASSETS}/spools.webp"`)
    // The kit keeps its four dots in the page (its stylesheet does not show them); the switch takes them out.
    expect(worn).toContain('<div class="sp-dots" aria-hidden="true">')
    const all = { ...content, functions: content.functions.map((f) => ({ ...f, dressCode: 'Silks' })) }
    const hidden = draw(switched(all, { dressColours: false }))
    expect(hidden).toContain('class="sp-dressList"')
    expect(hidden).not.toContain('class="sp-dots"')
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
    expect(mixed).not.toContain('<!--sp:')
    expect(mixed.indexOf('class="sp-made"')).toBeGreaterThan(mixed.indexOf('</main>'))
  })

  it('writes the story with a new paragraph at each blank line, and the photo as a stitched print', () => {
    const story = draw({
      ...content,
      story: {
        heading: 'Our story',
        text: 'We met at a wedding.\n\nHe offered me jalebi.\n\n\nSix years later.',
      },
    })
    const text = story.match(/<div class="sp-storyText">(.*?)<\/div>/s)?.[1] ?? ''
    expect([...text.matchAll(/<p>([^<]+)<\/p>/g)].map((m) => m[1])).toEqual([
      'We met at a wedding.',
      'He offered me jalebi.',
      'Six years later.',
    ])
    expect(story).toContain('class="sp-sec sp-story sp-no-story-photo"')
    expect(html).toMatch(/<figure class="sp-storyFig"><img class="sp-storyPhoto" src="[^"]+"/)
    const photo = draw({ ...content, story: { ...content.story, text: '' } })
    expect(photo).not.toContain('class="sp-storyText"')
  })

  it('shows the photos two by two and then one wide; a last one left alone is wide too', () => {
    const wide = [...html.matchAll(/<figure( class="sp-wide")?>/g)].map((m) => Boolean(m[1]))
    const n = content.album.photos.length
    expect(wide).toHaveLength(n)
    wide.forEach((w, i) => expect(w).toBe(i % 3 === 2 || (i % 3 === 0 && i === n - 1)))
    // None of the kit's sample photos of people is shipped, and neither are its own copies of GSAP.
    for (const name of Object.keys(bundle.assets)) {
      expect(name).not.toMatch(/photo-/)
      expect(name).not.toMatch(/gsap|ScrollTrigger/)
    }
  })

  it('keeps the reply form the renderer expects, in the kit’s words, with the wishes on their own silk panel', () => {
    expect(html).toContain('<form class="sp-sheet sp-form" data-rsvp')
    expect(html).toContain('<h2>Will you come?</h2>')
    expect(html).toContain('name="fn-fn_haldi0001" value="coming" data-fn="fn_haldi0001"')
    expect(html).toContain('data-when-coming')
    expect(html).toContain('data-stepper')
    expect(html).toContain('data-turnstile')
    expect(html).toContain('data-rsvp-status')
    expect(html).toContain('<button class="sp-btn sp-send" type="submit">Send reply</button>')
    const reply = html.match(/<section class="sp-sec sp-reply".*?<\/section>\s*<section/s)?.[0] ?? html
    expect(html).toMatch(/<div class="sp-sheet sp-wishbox"><section id="lme-wishes"/)
    // The thank-you card knows where the small peacocks are.
    expect(reply).toContain(
      `class="sp-sheet sp-thanks" tabindex="-1" data-sp-birds="${ASSETS}/birds.webp" hidden`,
    )
    // Wishes without a reply still lie on their silk.
    const only = draw(ordered(content, ['cover', 'functions', 'footer']))
    if (only.includes('lme-wishes'))
      expect(only).toContain('<section class="sp-sec sp-reply sp-only-wishes">')
  })

  it('counts down to the day inside the embroidered wreath, and the countdown is gone after it', () => {
    expect(html).toMatch(/class="sp-sec sp-count" id="countdown"[^>]*data-sp-clock="[^"]+"/)
    expect(html).toContain(
      `<img class="sp-wreath" src="${ASSETS}/wreath.webp" alt="" width="860" height="860"`,
    )
    expect(html).toContain('<h2>Until we say yes</h2>')
    expect(draw({ ...content, occasion: 'engagement' })).toContain('<h2>Until the rings</h2>')
    expect(draw({ ...content, occasion: 'anniversary' })).toContain('<h2>Until we celebrate</h2>')
    expect(draw(content, new Date('2027-03-01T06:00:00Z'))).not.toContain('id="countdown"')
  })

  it('ends on the night silk with the names and the date, and leaves the kit’s closing line out', () => {
    const closing = html.match(/<section class="sp-sec sp-closing".*?<\/section>/s)?.[0] ?? ''
    expect(closing).toContain(
      `<div class="sp-scene sp-night" aria-hidden="true"><img src="${ASSETS}/night.webp"`,
    )
    expect(closing).toContain('<h2 class="sp-names sp-closeNames"><span>Priya</span>')
    expect(closing).toContain('<p class="sp-date sp-closeDate">Sunday, 14&nbsp;February 2027</p>')
    expect(closing).not.toContain('sp-tagline')
  })

  it('uses the kit’s letters for the couple’s two font choices', () => {
    expect(html).not.toMatch(/<html[^>]*data-sp-fonts/)
    expect(draw({ ...content, look: { ...content.look, fonts: 'easy' } })).toContain(
      'data-sp-fonts="elders" style=',
    )
    expect(draw({ ...content, look: { ...content.look, fonts: 'modern' } })).toContain(
      'data-sp-fonts="modern" style=',
    )
  })

  it('carries the kit’s needle paths for every embroidery, and no CSS loops', () => {
    const script = bundle.files['script.js'] ?? ''
    for (const key of ['birds', 'wreath', 'v1', 'v2', 'v3', 'v4', 'v5', 'palace'])
      expect(script).toMatch(new RegExp(`\\b${key}: \\{\\s*w: 400,`))
    expect(bundle.files['styles.css']).not.toContain('@keyframes')
  })

  it('leaves the opening out of the couple’s preview', () => {
    const preview = renderLocal(bundle, content, { origin: 'http://localhost', preview: 'page' })
    expect(preview).not.toContain('class="sp-opening"')
    expect(preview).toContain('class="sp-sec sp-cover"')
  })

  it('escapes the couple’s words everywhere, marks included', () => {
    const sly = draw({
      ...content,
      people: { primary: '<!--sp:bye-->', secondary: '<b>x</b>' },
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
const locked = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('sp-locked'))
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const opacity = (page: Page, sel: string) =>
  page
    .locator(sel)
    .first()
    .evaluate((e) => parseFloat(getComputedStyle(e).opacity))
const tap = (page: Page) => page.locator('.sp-openCard').click()
async function skipOpening(page: Page) {
  await page.waitForFunction(() => document.documentElement.classList.contains('sp-locked'))
  await tap(page)
  await page.locator('.sp-skip').click()
  await page.waitForSelector('.sp-opening', { state: 'detached' })
}
/** How far a word has been written in thread: the kit's own measure, 0% to 140%. */
const written = (page: Page, sel: string) =>
  page
    .locator(sel)
    .first()
    .evaluate((e) => parseFloat(getComputedStyle(e).getPropertyValue('--sp-wipe')))
const goTo = (page: Page, sel: string, from = 0.5) =>
  page.evaluate(
    ([s, f]) => {
      const el = document.querySelector(s as string)!
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - window.innerHeight * (f as number))
    },
    [sel, from] as const,
  )
const film = (page: Page) =>
  page.locator('.sp-film').evaluate((v: HTMLVideoElement) => ({
    time: v.currentTime,
    paused: v.paused,
    muted: v.muted,
    length: v.duration,
  }))

describe('Silk Peacocks in a browser', () => {
  it('shows the silk bundle, plays the film with its music on the tap, melts into the page and writes the names', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('sp-locked'))
    expect(await page.locator('.sp-mono').innerText()).toBe('P & R')
    await expect.poll(() => opacity(page, '.sp-openCard .sp-tap'), { timeout: 10_000 }).toBe(1)
    // The film waits unseen and silent behind the still picture, which fills the screen (9 by 16, centred).
    expect(await opacity(page, '.sp-film')).toBe(0)
    expect((await film(page)).paused).toBe(true)
    expect(await page.locator('.sp-sound').isVisible()).toBe(false)
    const box = () =>
      page.locator('.sp-show').evaluate((e) => {
        const r = e.getBoundingClientRect()
        return [r.left, r.top, r.width, r.height].map(Math.round)
      })
    expect(await box()).toEqual([-42, 0, 475, 844])
    const started = Date.now()
    await tap(page)
    expect(await page.locator('.sp-skip').isVisible()).toBe(true)
    expect(await page.locator('.sp-sound').isVisible()).toBe(true)
    await expect.poll(() => opacity(page, '.sp-film'), { timeout: 10_000 }).toBe(1)
    const playing = await film(page)
    expect(playing.paused).toBe(false)
    expect(Math.round(playing.length)).toBe(8)
    // The music plays, as the kit has it; a browser that refuses sound gets the film without it and says so.
    expect(await page.locator('.sp-sound').innerText()).toBe(playing.muted ? 'Sound off' : 'Sound on')
    expect(await page.locator('.sp-sound').getAttribute('aria-pressed')).toBe(String(!playing.muted))
    // The page is handed over at 87% of the film, while the picture has grown by the kit's 6%.
    await page.waitForFunction(() => !document.documentElement.classList.contains('sp-locked'), null, {
      timeout: 30_000,
    })
    const handed = Date.now() - started
    expect(handed).toBeGreaterThan(6_900)
    expect((await film(page)).time).toBeGreaterThan(8 * 0.87)
    expect((await box())[2]).toBe(Math.round(474.75 * 1.06))
    // The Sound button stays until the music ends, then the opening is gone.
    expect(await page.locator('.sp-sound').isVisible()).toBe(true)
    await page.waitForSelector('.sp-opening', { state: 'detached', timeout: 30_000 })
    expect(Date.now() - started).toBeGreaterThan(8_000)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    // The names are written in thread one after the other, then the two needles sew the peacocks.
    await page.waitForFunction(
      () =>
        Array.from(document.querySelectorAll('.sp-cover .sp-names span')).every((e) =>
          e.classList.contains('sp-done'),
        ),
      null,
      { timeout: 15_000 },
    )
    await expect.poll(() => opacity(page, '.sp-invite'), { timeout: 10_000 }).toBe(1)
    await page.waitForSelector('.sp-sewbox.sp-birds.sp-sewn', { timeout: 20_000 })
    expect(errors).toEqual([])
    await page.context().close()
  }, 120_000)

  it('the Sound button turns the music off and on', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('sp-locked'))
    await tap(page)
    const sound = page.locator('.sp-sound')
    await expect.poll(() => opacity(page, '.sp-sound'), { timeout: 10_000 }).toBe(1)
    const before = (await film(page)).muted
    await sound.click()
    expect((await film(page)).muted).toBe(!before)
    expect(await sound.innerText()).toBe(before ? 'Sound on' : 'Sound off')
    expect(await sound.getAttribute('aria-pressed')).toBe(String(before))
    await sound.click()
    expect((await film(page)).muted).toBe(before)
    expect(await sound.innerText()).toBe(before ? 'Sound off' : 'Sound on')
    await page.context().close()
  }, 60_000)

  it('Skip ends the film at once and fades its music', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('sp-locked'))
    await tap(page)
    await page.locator('.sp-skip').click()
    expect(await locked(page)).toBe(false)
    await page.waitForSelector('.sp-opening', { state: 'detached', timeout: 5_000 })
    await page.waitForFunction(
      () => document.querySelector('.sp-cover .sp-names span')?.classList.contains('sp-done'),
      null,
      { timeout: 15_000 },
    )
    await page.context().close()
  }, 60_000)

  it('a film that cannot play: the still picture grows and melts into the page', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({}, SAMPLE, async (p) => {
      await p.route('**/opening.mp4', (route) => route.abort())
    })
    await page.waitForFunction(() => document.documentElement.classList.contains('sp-locked'))
    const started = Date.now()
    await tap(page)
    // The film is refused at once; the picture grows for a second before the page is handed over (1.2 s melt).
    await page.waitForFunction(() => !document.documentElement.classList.contains('sp-locked'), null, {
      timeout: 20_000,
    })
    expect(Date.now() - started).toBeGreaterThanOrEqual(1_000)
    expect(await page.locator('.sp-sound').isVisible()).toBe(false)
    expect(
      await page.locator('.sp-still').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a),
    ).toBeGreaterThan(1.1)
    await page.waitForSelector('.sp-opening', { state: 'detached', timeout: 20_000 })
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('as the guest scrolls: each embroidery is sewn by two needles, then sparkles; headings are written in thread', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    // Every embroidery waits faint in its own box, under the canvas the stitches are laid on.
    const boxes = await page.locator('.sp-fn .sp-prop .sp-sewbox').count()
    expect(boxes).toBe(5)
    expect(await opacity(page, '.sp-fn .sp-sewbox > img')).toBeCloseTo(0.1, 5)
    expect(await page.locator('.sp-fn .sp-sewbox > canvas').count()).toBe(5)
    expect(await written(page, '.sp-fn h3')).toBe(0)
    await goTo(page, '.sp-fn', 0.5)
    // Two needles for the picture; a third writes the name.
    await expect.poll(() => page.locator('.sp-fn .sp-sewbox .sp-needle').count(), { timeout: 10_000 }).toBe(2)
    // Stitches are laid on the canvas while the needles move.
    await expect
      .poll(
        () =>
          page
            .locator('.sp-fn .sp-sewbox > canvas')
            .first()
            .evaluate((c: HTMLCanvasElement) => {
              const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
              let n = 0
              for (let i = 3; i < d.length; i += 4 * 97) if (d[i]) n++
              return n
            }),
        { timeout: 10_000 },
      )
      .toBeGreaterThan(20)
    await expect.poll(() => written(page, '.sp-fn h3'), { timeout: 15_000 }).toBe(140)
    // The kit sews a function for 4.6 s; then the picture stands whole, seven sparkles and the light run over it.
    await page.waitForSelector('.sp-fn .sp-sewbox.sp-sewn', { timeout: 20_000 })
    await expect.poll(() => opacity(page, '.sp-fn .sp-sewbox > img'), { timeout: 10_000 }).toBe(1)
    const first = page.locator('.sp-fn .sp-sewbox').first()
    expect(await first.locator('.sp-glint').count()).toBe(7)
    expect(await first.locator('.sp-shine i').count()).toBe(1)
    await expect.poll(() => first.locator('.sp-needle, canvas').count(), { timeout: 10_000 }).toBe(0)
    // The last embroidery is still unsewn while it is below the screen.
    expect(
      await page
        .locator('.sp-fn .sp-sewbox')
        .last()
        .evaluate((e) => e.classList.contains('sp-sewn')),
    ).toBe(false)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 120_000)

  it('silk panels unroll for the photo, the places and the reply; the spools roll in; light slides over the silk', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    // Each panel lies rolled up inside its own wrapper.
    const venues = await page.locator('.sp-venue').count()
    expect(await page.locator('.sp-unroll > .sp-ua > .sp-venue').count()).toBe(venues)
    expect(await page.locator('.sp-unroll > .sp-ua > .sp-form').count()).toBe(1)
    expect(await page.locator('.sp-cover .sp-unroll > .sp-ua > .sp-portrait').count()).toBe(1)
    const rolled = (sel: string) =>
      page
        .locator(sel)
        .first()
        .evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).f / e.getBoundingClientRect().height)
    expect(await rolled('.sp-venues .sp-ua')).toBeCloseTo(-1, 1)
    await goTo(page, '.sp-venues .sp-unroll', 0.6)
    await page.waitForSelector('.sp-venues .sp-unroll.sp-flat', { timeout: 15_000 })
    expect(
      await page
        .locator('.sp-venues .sp-ua')
        .first()
        .evaluate((e) => getComputedStyle(e).transform),
    ).toBe('none')
    await expect.poll(() => written(page, '.sp-venue h3'), { timeout: 10_000 }).toBe(140)
    // The palace above the places is sewn too.
    await page.waitForSelector('.sp-palace .sp-sewbox.sp-sewn', { timeout: 20_000 })
    expect(await opacity(page, '.sp-spools')).toBe(0)
    await goTo(page, '.sp-dress', 0.5)
    await expect.poll(() => opacity(page, '.sp-spools'), { timeout: 10_000 }).toBe(1)
    await goTo(page, '.sp-form', 0.5)
    await page.waitForSelector('.sp-reply .sp-unroll.sp-flat', { timeout: 15_000 })
    // The sheen is one fixed band behind the words; it moves sideways with the scroll.
    const sheen = () =>
      page.locator('.sp-sheen').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).e)
    const at = await sheen()
    await page.evaluate(() => window.scrollBy(0, 500))
    await expect.poll(async () => Math.abs((await sheen()) - at), { timeout: 10_000 }).toBeGreaterThan(20)
    // The night silk has its stars.
    await goTo(page, '.sp-closing', 0.3)
    await expect
      .poll(() => page.locator('.sp-stars').evaluate((c: HTMLCanvasElement) => c.width), { timeout: 10_000 })
      .toBeGreaterThan(300)
    await expect.poll(() => written(page, '.sp-closeNames'), { timeout: 15_000 }).toBe(140)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 120_000)

  it('once the reply is saved the writing fades, the silk panel folds down and a small pair of peacocks is sewn on the thank-you', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    await page.route('**/_rsvp', (route) =>
      route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) }),
    )
    await goTo(page, '#rsvp', 0)
    await page.waitForSelector('.sp-reply .sp-unroll.sp-flat', { timeout: 15_000 })
    await page.locator('#sp-name').fill('Asha')
    const coming = page.locator('.sp-pick input[value="coming"]')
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
    // The same panel grows shorter while the form is still there.
    await expect
      .poll(
        () =>
          page
            .locator('form[data-rsvp]')
            .evaluate((e: HTMLElement) => (e.hidden ? Number.NaN : e.getBoundingClientRect().height)),
        { timeout: 15_000, interval: 50 },
      )
      .toBeLessThan(tall - 100)
    await page.waitForSelector('.sp-thanks:not([hidden])', { timeout: 15_000 })
    expect(await page.locator('.sp-thanksHead').textContent()).toBe('See you there')
    expect(await page.locator('.sp-thanksText').textContent()).toBe('Thank you, Asha. Your reply is in.')
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    // The page has come to rest with the reply at the top of the screen.
    expect(await page.locator('#rsvp').evaluate((e) => Math.abs(e.getBoundingClientRect().top))).toBeLessThan(
      2,
    )
    // The small peacocks: the same picture and needle paths as the cover, 190 px wide, sewn by two needles.
    const tiny = page.locator('.sp-thanks > .sp-sewbox.sp-tiny')
    expect(await tiny.count()).toBe(1)
    expect(await tiny.locator('img').getAttribute('src')).toContain('/birds.webp')
    expect(await tiny.evaluate((e) => Math.round(e.getBoundingClientRect().width))).toBe(190)
    await expect.poll(() => tiny.locator('.sp-needle').count(), { timeout: 10_000 }).toBe(2)
    await expect.poll(() => written(page, '.sp-thanksHead'), { timeout: 15_000 }).toBe(140)
    await page.waitForSelector('.sp-thanks > .sp-sewbox.sp-tiny.sp-sewn', { timeout: 20_000 })
    expect(await opacity(page, '.sp-thanksText')).toBe(1)
    expect(errors).toEqual([])
    await page.context().close()
  }, 120_000)

  it('a link that ends in #rsvp goes to the reply once the opening is over', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({}, SAMPLE + '#rsvp')
    await skipOpening(page)
    await expect
      .poll(() => page.locator('#rsvp').evaluate((e) => Math.abs(e.getBoundingClientRect().top)), {
        timeout: 10_000,
      })
      .toBeLessThan(60)
    await page.context().close()
  }, 60_000)

  it('counts down every second inside the wreath', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.sp-hms').isVisible()).toBe(true)
    const first = await page.locator('.sp-cdS').innerText()
    await expect.poll(() => page.locator('.sp-cdS').innerText(), { timeout: 5_000 }).not.toBe(first)
    await page.context().close()
  }, 60_000)

  it('with less motion: no opening, nothing hidden, no needles, and every embroidery stands whole', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.sp-opening').count()).toBe(0)
    expect(await locked(page)).toBe(false)
    expect(await page.evaluate(() => document.documentElement.classList.contains('sp-move'))).toBe(false)
    for (const sel of [
      '.sp-cover .sp-names',
      '.sp-hosts',
      '.sp-invite',
      '.sp-birds',
      '.sp-portrait',
      '.sp-wreath',
      '.sp-storyFig',
      '.sp-storyText p',
      '.sp-fn .sp-prop img',
      '.sp-fn .sp-txt p',
      '.sp-palace img',
      '.sp-venue',
      '.sp-spools',
      '.sp-form',
      '.sp-album figure',
      '.sp-closeDate',
    ])
      expect(await opacity(page, sel)).toBe(1)
    // Words that are written in thread with motion stand whole.
    expect(await written(page, '.sp-fn h3')).toBe(140)
    expect(await page.locator('.sp-cover .sp-names').evaluate((e) => getComputedStyle(e).maskImage)).toBe(
      'none',
    )
    expect(
      await page.locator('.sp-sewbox, .sp-needle, .sp-unroll, .sp-sheen, .sp-stars, .sp-page canvas').count(),
    ).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('shrinks very long names until the cover and the night silk hold them, with no sideways scroll', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({}, 'long-names.json')
    await skipOpening(page)
    const names = page.locator('.sp-cover .sp-names')
    expect(await names.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
    expect(await names.evaluate((e) => e.getBoundingClientRect().height)).toBeLessThanOrEqual(202)
    const close = page.locator('.sp-closeNames')
    expect(await close.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
    expect(await close.evaluate((e) => e.getBoundingClientRect().height)).toBeLessThanOrEqual(232)
    // A long word in a function's or a place's name steps down until it fits, so it is never broken in two.
    expect(
      await page
        .locator('.sp-fn h3, .sp-venue h3')
        .evaluateAll((list) => list.every((e) => e.scrollWidth <= e.clientWidth + 1)),
    ).toBe(true)
    expect(await sideways(page)).toBe(0)
    await page.context().close()
  }, 60_000)

  it('no picture lies over the countdown’s words from 360 to 430 px wide', async (ctx) => {
    if (!browser) return ctx.skip()
    for (const width of [360, 390, 430]) {
      const { page } = await phone({ viewport: { width, height: 844 }, reducedMotion: 'reduce' })
      const gap = await page.evaluate(() => {
        const wreath = document.querySelector('.sp-wreath')!.getBoundingClientRect()
        const hours = document.querySelector('.sp-hms')!.getBoundingClientRect()
        const dial = document.querySelector('.sp-dial')!.getBoundingClientRect()
        // The number stands inside the ring (its inner edge is about a fifth in), the hours under the wreath.
        return {
          under: hours.top - (wreath.top + wreath.height * 0.93),
          inside: Math.min(
            dial.top - (wreath.top + wreath.height * 0.2),
            wreath.bottom - wreath.height * 0.2 - dial.bottom,
          ),
        }
      })
      expect(gap.under).toBeGreaterThanOrEqual(0)
      expect(gap.inside).toBeGreaterThanOrEqual(0)
      await page.context().close()
    }
  }, 60_000)

  it('without JavaScript: no opening, and the names, the functions and the reply form are there', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ javaScriptEnabled: false })
    expect(await page.locator('.sp-opening').isVisible()).toBe(false)
    expect(await page.locator('.sp-cover .sp-names').isVisible()).toBe(true)
    expect(await page.locator('.sp-fn').count()).toBe(5)
    expect(await page.locator('form[data-rsvp] button[type=submit]').isVisible()).toBe(true)
    await page.context().close()
  }, 60_000)
})
