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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'the-garden-walk')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/the-garden-walk@1.0.0/assets'
const NB = '\u00a0'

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
/** The painting each function gets, in order: its kind and its picture. */
const arts = (html: string) =>
  [...html.matchAll(/class="gw-fn gw-k-(\w+)"[^>]*><div class="gw-prop"><img src="[^"]*\/(\w+)\.webp"/g)].map(
    (m) => `${m[1]}:${m[2]}`,
  )
/** The big pieces of the page, from top to bottom. */
const pieces = (html: string) =>
  [
    ...html.matchAll(
      /<section class="gw-sec gw-(cover|count|story|functions|venues|dress|reply|photos|live|know|links|closing)\b/g,
    ),
  ].map((m) => m[1])

describe('The Garden Walk (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, now?: Date) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...(now ? { now } : {}) })
  const html = draw(content)

  it('opens with the flower bud, the initials, the owner’s film with its music, and the Sound and Skip buttons', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain('playsinline')
    // The film has a sound track and the kit plays it after the tap: it is not muted in the page.
    expect(film).not.toContain('muted')
    expect(film).not.toContain('autoplay')
    expect(html).toContain(`<img class="gw-bud" src="${ASSETS}/bud.webp"`)
    expect(html).toContain('<div class="gw-glow"></div>')
    expect(html).toContain(
      '<span class="gw-mono">P &amp; R</span><span class="gw-tap">Tap to open</span></button>',
    )
    expect(html).toContain(
      '<button class="gw-sound" type="button" hidden aria-pressed="true">Sound on</button>',
    )
    expect(html).toContain('<button class="gw-skip" type="button" hidden>Skip</button>')
    expect(html).toContain('data-part="envelope"')
    // One name has one initial.
    expect(draw({ ...content, people: { primary: ' Anjali' } })).toContain('<span class="gw-mono">A</span>')
  })

  it('writes the hosts, the names, the invitation line, the date and the tagline on the cover', () => {
    expect(html).toContain(
      '<p class="gw-hosts" data-part="above-names">With the blessings of the Menon and Nair families</p>',
    )
    expect(html).toContain(
      '<h1 class="gw-names" data-part="names"><span>Priya</span> <span class="gw-amp">&amp;</span> <span>Rahul</span></h1>',
    )
    expect(html).toContain('<p class="gw-invite">invite you to their wedding</p>')
    // The day keeps its month beside it, as in the kit.
    expect(html).toContain(
      `<p class="gw-date gw-coverDate" data-part="date">Sunday, 14${NB}February 2027</p>`,
    )
    expect(html).toContain('<p class="gw-tagline">Two families, one celebration</p>')
    const one = draw({ ...content, occasion: 'engagement', people: { primary: 'Anjali' } })
    expect(one).toContain('<h1 class="gw-names" data-part="names"><span>Anjali</span></h1>')
    expect(one).toContain('invites you to the engagement')
    expect(one).not.toContain('class="gw-hosts"')
  })

  it('stands the cover on the lake painting behind the wisteria arch, with the photo in its own arch', () => {
    expect(html).toContain(
      `<div class="gw-stage" data-gw-art="${ASSETS}/" aria-hidden="true"><img class="gw-fb gw-tDay" src="${ASSETS}/day.webp" alt="" width="1152" height="2048"><img class="gw-fb gw-tArch" src="${ASSETS}/arch1.webp"`,
    )
    expect(html).toMatch(/<div class="gw-portrait"><img class="gw-coverPhoto" src="[^"]+"/)
    const bare = draw({ ...content, cover: {} })
    expect(bare).toContain('class="gw-sec gw-cover gw-no-photo"')
    expect(bare).not.toContain('class="gw-portrait"')
  })

  it('picks each function’s painting from its name, as the kit’s list does; any other name gets the wedding one', () => {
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
      `<h3>Haldi</h3><p class="gw-day">Friday, 12${NB}February</p><p class="gw-hour">9:00${NB}am to 12:00${NB}pm</p>`,
    )
    expect(html).toContain('<div class="gw-fnList gw-n5">')
    expect(html).toContain(`<img class="gw-bank" src="${ASSETS}/bank.webp"`)
    // A long name steps down a size, as in the kit.
    expect(draw(named(content, ['Mehendi and Mangala Snanam']))).toContain('<h3 class="gw-long">')
    expect(draw({ ...content, occasion: 'engagement' })).toContain('<h2>The engagement</h2>')
  })

  it('lays one arched card for each place, with its functions, directions and a calendar line for each', () => {
    const sheets = [...html.matchAll(/<article class="gw-sheet gw-venue">.*?<\/article>/gs)].map((m) => m[0])
    expect(sheets).toHaveLength(new Set(content.functions.map((f) => f.venueName)).size)
    const shared = draw({
      ...content,
      functions: content.functions.map((f, i) => ({
        ...f,
        venueName: i < 2 ? 'Menon Family Home' : 'The Lake Pavilion',
        notes: i < 2 ? 'Shoes off at the gate, please.' : undefined,
      })),
    })
    const two = [...shared.matchAll(/<article class="gw-sheet gw-venue">.*?<\/article>/gs)].map((m) => m[0])
    expect(two).toHaveLength(2)
    expect(two[0]).toContain('<h3 class="gw-long">Menon Family Home</h3><p class="gw-for">Haldi, Mehendi</p>')
    // The same note written on two functions is said once.
    expect(two[0]!.match(/class="gw-note"/g)).toHaveLength(1)
    expect(two[0]!.match(/>Get directions<\/a>/g)).toHaveLength(1)
    expect(two[0]!.match(/<span>Add to calendar<\/span>/g)).toHaveLength(2)
    expect(two[1]!.match(/<span>Add to calendar<\/span>/g)).toHaveLength(3)
    expect(two[0]).toContain('href="/_ics/evt_preview/fn_haldi0001.ics" download')
    // The gate that opens on each card comes to the stylesheet from the layout.
    expect(html).toMatch(/<html[^>]*style="[^"]*--gw-gate:url\([^)]*\/gate\.webp\)/)
    // The live map is the couple's switch.
    expect(html).not.toContain('<iframe')
  })

  it('what to wear: only functions with a dress code, in the flower frame, and the couple’s switch hides the colour petals', () => {
    const worn = draw({
      ...content,
      functions: content.functions.map((f, i) => ({
        ...f,
        dressCode: i === 0 ? 'Yellows and whites' : undefined,
      })),
    })
    expect(worn).toContain('<dt>Haldi</dt><dd>Yellows and whites</dd>')
    expect(worn.match(/<dt>/g)).toHaveLength(1)
    expect(worn).toContain('<div class="gw-dots" aria-hidden="true"><i></i><i></i><i></i><i></i></div>')
    expect(worn).toContain('<div class="gw-bower" aria-hidden="true"><i></i><i></i></div>')
    expect(worn).toMatch(/<html[^>]*style="[^"]*--gw-bower:url\([^)]*\/arch2\.webp\)/)
    const all = { ...content, functions: content.functions.map((f) => ({ ...f, dressCode: 'Silks' })) }
    const hidden = draw(switched(all, { dressColours: false }))
    expect(hidden).toContain('class="gw-dressList"')
    expect(hidden).not.toContain('class="gw-dots"')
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
    expect(kit.indexOf('dress')).toBeLessThan(kit.indexOf('reply'))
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
    expect(mixed).not.toContain('<!--gw:')
    expect(mixed.indexOf('class="gw-made"')).toBeGreaterThan(mixed.indexOf('</main>'))
  })

  it('writes the story under the birch arch, a new paragraph at each blank line', () => {
    const story = draw({
      ...content,
      story: {
        heading: 'Our story',
        text: 'We met at a wedding.\n\nHe offered me jalebi.\n\n\nSix years later.',
      },
    })
    const text = story.match(/<div class="gw-storyText">(.*?)<\/div>/s)?.[1] ?? ''
    expect([...text.matchAll(/<p>([^<]+)<\/p>/g)].map((m) => m[1])).toEqual([
      'We met at a wedding.',
      'He offered me jalebi.',
      'Six years later.',
    ])
    expect(story).toContain('class="gw-sec gw-story gw-no-story-photo"')
    expect(story).toContain(`<img class="gw-birch" src="${ASSETS}/arch3.webp"`)
    expect(html).toMatch(/<figure class="gw-storyFig"><img src="[^"]+"/)
    // A story of a photo alone has no empty block of words.
    const photo = draw({ ...content, story: { ...content.story, text: '' } })
    expect(photo).not.toContain('class="gw-storyText"')
  })

  it('shows the photos two by two and then one wide; a last one left alone is wide too', () => {
    const wide = [...html.matchAll(/<figure( class="gw-wide")?>/g)].map((m) => Boolean(m[1]))
    const n = content.album.photos.length
    expect(wide).toHaveLength(n)
    wide.forEach((w, i) => expect(w).toBe(i % 3 === 2 || (i % 3 === 0 && i === n - 1)))
    // None of the kit's sample photos of people is shipped, and neither are its own copies of GSAP.
    for (const name of Object.keys(bundle.assets)) {
      expect(name).not.toMatch(/photo-/)
      expect(name).not.toMatch(/gsap|ScrollTrigger/)
    }
  })

  it('keeps the reply form the renderer expects, in the kit’s words, with the wishes on their own card', () => {
    expect(html).toContain('<form class="gw-sheet gw-form" data-rsvp')
    expect(html).toContain('<h2>Will you come?</h2>')
    expect(html).toContain('name="fn-fn_haldi0001" value="coming" data-fn="fn_haldi0001"')
    expect(html).toContain('data-when-coming')
    expect(html).toContain('data-stepper')
    expect(html).toContain('data-turnstile')
    expect(html).toContain('data-rsvp-status')
    expect(html).toContain('<button class="gw-btn gw-send" type="submit">Send reply</button>')
    // The lantern the card leaves as.
    expect(html).toContain(`id="rsvp" data-part="reply" data-gw-lantern="${ASSETS}/lantern.webp"`)
    const reply = html.match(/<section class="gw-sec gw-reply".*?<\/section>\s*<section/s)?.[0] ?? html
    expect(html).toMatch(/<div class="gw-sheet gw-wishbox"><section id="lme-wishes"/)
    expect(reply).toContain('gw-thanks')
    // Wishes without a reply still lie on their card.
    const only = draw(ordered(content, ['cover', 'functions', 'footer']))
    if (only.includes('lme-wishes'))
      expect(only).toContain('<section class="gw-sec gw-reply gw-only-wishes">')
  })

  it('counts down to the day on the lake with the two swans, and the countdown is gone after it', () => {
    expect(html).toMatch(/class="gw-sec gw-count" id="countdown"[^>]*data-gw-clock="[^"]+"/)
    expect(html).toContain(
      `<div class="gw-scene gw-water" aria-hidden="true"><img src="${ASSETS}/water.webp"`,
    )
    expect(html).toContain(
      `<div class="gw-swans" aria-hidden="true"><img src="${ASSETS}/swan1.webp" alt="" width="900" height="533" loading="lazy"><img src="${ASSETS}/swan2.webp"`,
    )
    expect(html).toContain('<h2>Until we say yes</h2>')
    expect(draw({ ...content, occasion: 'engagement' })).toContain('<h2>Until the rings</h2>')
    expect(draw({ ...content, occasion: 'anniversary' })).toContain('<h2>Until we celebrate</h2>')
    expect(draw(content, new Date('2027-03-01T06:00:00Z'))).not.toContain('id="countdown"')
  })

  it('ends at night on the same lake with the names and the date, and leaves the kit’s closing line out', () => {
    const closing = html.match(/<section class="gw-sec gw-closing".*?<\/section>/s)?.[0] ?? ''
    expect(closing).toContain(
      `<div class="gw-scene gw-dusk" aria-hidden="true"><img src="${ASSETS}/dusk.webp"`,
    )
    expect(closing).toContain(`data-gw-lantern="${ASSETS}/lantern.webp"`)
    expect(closing).toContain('<h2 class="gw-names gw-closeNames"><span>Priya</span>')
    expect(closing).toContain(`<p class="gw-date gw-closeDate">Sunday, 14${NB}February 2027</p>`)
    expect(closing).not.toContain('gw-tagline')
  })

  it('uses the kit’s letters for the couple’s two font choices', () => {
    expect(html).not.toMatch(/<html[^>]*data-gw-fonts/)
    expect(draw({ ...content, look: { ...content.look, fonts: 'easy' } })).toContain(
      'data-gw-fonts="elders" style=',
    )
    expect(draw({ ...content, look: { ...content.look, fonts: 'modern' } })).toContain(
      'data-gw-fonts="modern" style=',
    )
  })

  it('leaves the opening out of the couple’s preview', () => {
    const preview = renderLocal(bundle, content, { origin: 'http://localhost', preview: 'page' })
    expect(preview).not.toContain('class="gw-opening"')
    expect(preview).not.toContain('<video')
    expect(preview).toContain('class="gw-sec gw-cover"')
  })

  it('escapes the couple’s words everywhere, marks included', () => {
    const sly = draw({
      ...content,
      people: { primary: '<!--gw:bye-->', secondary: '<b>x</b>' },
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
/** The same page drawn from content no sample file has (one function, say). */
const drawn = (change: (c: EventContent) => EventContent) => async (page: Page) => {
  const body = renderLocal(buildBundle(dir), change(loadSample(SAMPLE)), { origin: new URL(base).origin })
  await page.route('**/render?sample=drawn', (route) => route.fulfill({ contentType: 'text/html', body }))
}
const locked = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('gw-locked'))
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const opacity = (page: Page, sel: string) =>
  page
    .locator(sel)
    .first()
    .evaluate((e) => parseFloat(getComputedStyle(e).opacity))
/** How large an element is drawn: its scale, from its transform. */
const scale = (page: Page, sel: string, nth = 0) =>
  page
    .locator(sel)
    .nth(nth)
    .evaluate((e) => {
      const m = new DOMMatrix(getComputedStyle(e).transform)
      return Math.hypot(m.a, m.b)
    })
const scrollY = (page: Page) => page.evaluate(() => window.scrollY)
async function skipOpening(page: Page) {
  await page.locator('.gw-openCard').click()
  await page.locator('.gw-skip').click()
  await page.waitForSelector('.gw-opening', { state: 'detached' })
}
const goTo = (page: Page, sel: string, from = 0.5) =>
  page.evaluate(
    ([s, f]) => {
      const el = document.querySelector(s as string)!
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - window.innerHeight * (f as number))
    },
    [sel, from] as const,
  )
/** Scroll to a point inside a tall part: 0 is its top at the top of the screen, 1 its bottom at the bottom. */
const walkTo = (page: Page, sel: string, part: number) =>
  page.evaluate(
    ([s, f]) => {
      const el = document.querySelector(s as string)!
      const top = el.getBoundingClientRect().top + window.scrollY
      window.scrollTo(0, top + (el.getBoundingClientRect().height - window.innerHeight) * (f as number))
    },
    [sel, part] as const,
  )
/** Turn the wheel down the whole page, as a guest's finger does, and say where each turn left the page. */
async function wheelDown(page: Page, turn = 700) {
  await page.mouse.move(195, 420)
  const stops: number[] = []
  for (let i = 0; i < 80; i++) {
    const from = await scrollY(page)
    await page.mouse.wheel(0, turn)
    // The page takes a moment to follow the wheel; a page that is held never does.
    for (let wait = 0; wait < 40 && (await scrollY(page)) === from; wait++) await page.waitForTimeout(25)
    stops.push(await scrollY(page))
    const end = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
    if (stops.at(-1)! >= end - 2) break
  }
  return stops
}

describe('The Garden Walk in a browser', () => {
  it('the bud breathes and glows; a tap plays the film with its music, which ends exactly on the cover, and the names are written', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('gw-locked'))
    // The initials and "Tap to open" rise into view, and the page behind cannot be used.
    await expect.poll(() => opacity(page, '.gw-mono'), { timeout: 10_000 }).toBe(1)
    await expect.poll(() => opacity(page, '.gw-tap'), { timeout: 10_000 }).toBe(1)
    expect(await page.locator('.gw-mono').innerText()).toBe('P & R')
    expect(await page.locator('.gw-page').evaluate((e: HTMLElement) => e.inert)).toBe(true)
    // The bud breathes (it grows to 1.035 and back over 5 s) and its glow comes and goes.
    const sizes: number[] = []
    const glows: number[] = []
    for (let i = 0; i < 8; i++) {
      sizes.push(await scale(page, '.gw-bud'))
      glows.push(await opacity(page, '.gw-glow'))
      await page.waitForTimeout(250)
    }
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeGreaterThan(0.004)
    expect(Math.max(...sizes)).toBeLessThanOrEqual(1.036)
    expect(Math.max(...glows) - Math.min(...glows)).toBeGreaterThan(0.2)
    // The picture sits exactly where the cover painting sits: a 9 by 16 picture that covers the screen from the
    // bottom, as the painting on the cover's stage does.
    const seat = await page.evaluate(() => {
      const op = document.querySelector('.gw-opening')!.getBoundingClientRect()
      const show = document.querySelector('.gw-show')!.getBoundingClientRect()
      const stage = document.querySelector('.gw-stage')!.getBoundingClientRect()
      const h = Math.max(stage.height, (stage.width * 16) / 9)
      const w = (h * 9) / 16
      return [
        show.left - (stage.left + (stage.width - w) / 2),
        show.top - (stage.bottom - h),
        show.width - w,
        show.height - h,
        op.height - stage.height,
      ]
    })
    for (const off of seat) expect(Math.abs(off)).toBeLessThan(1.5)
    // The film waits unseen and silent until the tap.
    expect(await opacity(page, '.gw-film')).toBe(0)
    expect(await page.locator('.gw-film').evaluate((v: HTMLVideoElement) => v.paused)).toBe(true)
    expect(await page.locator('.gw-sound').isVisible()).toBe(false)

    const started = Date.now()
    await page.locator('.gw-openCard').click()
    // Sound and Skip show while it plays, and the music is on, as the kit has it.
    expect(await page.locator('.gw-skip').isVisible()).toBe(true)
    expect(await page.locator('.gw-sound').isVisible()).toBe(true)
    expect(await page.locator('.gw-sound').innerText()).toBe('Sound on')
    expect(await page.locator('.gw-sound').getAttribute('aria-pressed')).toBe('true')
    await expect.poll(() => opacity(page, '.gw-film'), { timeout: 10_000 }).toBe(1)
    const playing = await page
      .locator('.gw-film')
      .evaluate((v: HTMLVideoElement) => ({ muted: v.muted, paused: v.paused, volume: v.volume }))
    expect(playing).toEqual({ muted: false, paused: false, volume: 1 })
    expect(await locked(page)).toBe(true)
    // The kit hands the page over at 81% of the film (6.5 s of 8 s) and the picture melts away in 1 s.
    await page.waitForFunction(() => !document.documentElement.classList.contains('gw-locked'), null, {
      timeout: 20_000,
    })
    const handed = Date.now() - started
    expect(handed).toBeGreaterThan(6_300)
    expect(await page.locator('.gw-page').evaluate((e: HTMLElement) => e.inert)).toBe(false)
    expect(await page.locator('.gw-film').evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(
      6.4,
    )
    await expect.poll(() => opacity(page, '.gw-show'), { timeout: 5_000 }).toBe(0)
    // The music plays on to its last note, then the opening is taken away.
    expect(await page.locator('.gw-opening').count()).toBe(1)
    await page.waitForSelector('.gw-opening', { state: 'detached', timeout: 15_000 })
    expect(Date.now() - started).toBeGreaterThan(7_800)
    expect(await scrollY(page)).toBe(0)
    await page.waitForFunction(
      () => document.querySelector('.gw-cover .gw-names')?.classList.contains('gw-done'),
      null,
      { timeout: 15_000 },
    )
    await expect.poll(() => opacity(page, '.gw-invite'), { timeout: 10_000 }).toBe(1)
    await expect.poll(() => opacity(page, '.gw-coverDate'), { timeout: 10_000 }).toBe(1)
    expect(errors).toEqual([])
    await page.context().close()
  }, 120_000)

  it('the Sound button turns the music off and on, and a phone that will not play sound gets the silent film', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone()
    await page.locator('.gw-openCard').click()
    const film = page.locator('.gw-film')
    const sound = page.locator('.gw-sound')
    await expect.poll(() => opacity(page, '.gw-sound'), { timeout: 5_000 }).toBe(1)
    await sound.click()
    expect(await film.evaluate((v: HTMLVideoElement) => v.muted)).toBe(true)
    expect(await sound.innerText()).toBe('Sound off')
    expect(await sound.getAttribute('aria-pressed')).toBe('false')
    await sound.click()
    expect(await film.evaluate((v: HTMLVideoElement) => v.muted)).toBe(false)
    expect(await sound.innerText()).toBe('Sound on')
    await page.context().close()

    // A tap the browser does not count as the guest's own may not start sound: the film plays silent.
    const quiet = await phone()
    await quiet.page.waitForFunction(() => document.documentElement.classList.contains('gw-locked'))
    await quiet.page.locator('.gw-openCard').dispatchEvent('click')
    await expect.poll(() => opacity(quiet.page, '.gw-film'), { timeout: 10_000 }).toBe(1)
    const state = await quiet.page
      .locator('.gw-film')
      .evaluate((v: HTMLVideoElement) => ({ muted: v.muted, paused: v.paused }))
    expect(state.paused).toBe(false)
    if (state.muted) expect(await quiet.page.locator('.gw-sound').innerText()).toBe('Sound off')
    await quiet.page.context().close()
  }, 60_000)

  it('Skip ends the film at once and fades its music', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await page.locator('.gw-openCard').click()
    const started = Date.now()
    await page.locator('.gw-skip').click()
    expect(await locked(page)).toBe(false)
    // 0.7 s for the picture and the music to fade, then the opening is taken away.
    await expect
      .poll(() => page.locator('.gw-film').evaluate((v: HTMLVideoElement) => v.volume), { timeout: 5_000 })
      .toBeLessThan(0.5)
    await page.waitForSelector('.gw-opening', { state: 'detached', timeout: 5_000 })
    expect(Date.now() - started).toBeGreaterThan(1_000)
    await page.waitForFunction(
      () => document.querySelector('.gw-cover .gw-names')?.classList.contains('gw-done'),
      null,
      { timeout: 15_000 },
    )
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('a film that cannot play: the bud grows towards the guest, petals fly and it melts into the page', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({}, SAMPLE, async (p) => {
      await p.route('**/opening.mp4', (route) => route.abort())
    })
    await page.waitForFunction(() => document.documentElement.classList.contains('gw-locked'))
    await page.locator('.gw-openCard').click()
    // The bud grows to 5.5 times its size in 2.4 s; the page is handed over 1.3 s in.
    await expect.poll(() => scale(page, '.gw-bud'), { timeout: 10_000 }).toBeGreaterThan(1.5)
    expect(await page.locator('.gw-sound').isVisible()).toBe(false)
    await page.waitForFunction(() => !document.documentElement.classList.contains('gw-locked'), null, {
      timeout: 10_000,
    })
    await page.waitForSelector('.gw-opening', { state: 'detached', timeout: 10_000 })
    expect(await scrollY(page)).toBe(0)
    await page.waitForFunction(
      () => document.querySelector('.gw-cover .gw-names')?.classList.contains('gw-done'),
      null,
      { timeout: 15_000 },
    )
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('scrolling the cover walks through the wisteria arch, the birch arch and the flower frame, on WebGL or on plain layers', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    const gl = await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2')))
    await skipOpening(page)
    // The cover is one long stroll (4.2 screens) with a screen that stays in view; its words stand in three acts.
    const tall = await page.locator('.gw-cover').evaluate((e) => e.getBoundingClientRect().height)
    expect(Math.round(tall)).toBe(Math.round(844 * 4.2))
    expect(await page.locator('.gw-walk').evaluate((e) => getComputedStyle(e).position)).toBe('sticky')
    expect(await page.locator('.gw-act').count()).toBe(3)
    expect(await page.locator('.gw-a1 .gw-names, .gw-a1 .gw-invite, .gw-a1 .gw-coverDate').count()).toBe(3)
    expect(await page.locator('.gw-a2 .gw-hosts').count()).toBe(1)
    expect(await page.locator('.gw-a3 .gw-portrait, .gw-a3 .gw-tagline').count()).toBe(2)
    if (gl) {
      await expect.poll(() => page.locator('.gw-stage.gw-gl canvas').count(), { timeout: 15_000 }).toBe(1)
      expect(await page.locator('.gw-tDay').evaluate((e) => getComputedStyle(e).visibility)).toBe('hidden')
    }
    const seen = (sel: string) => page.locator(sel).evaluate((e) => +e.style.opacity)
    // At the gate: the names under the wisteria arch.
    await expect.poll(() => seen('.gw-a1'), { timeout: 10_000 }).toBe(1)
    expect(await seen('.gw-a2')).toBe(0)
    expect(await seen('.gw-a3')).toBe(0)
    // Half way: through the first arch, the line above the names under the birch arch.
    await walkTo(page, '.gw-cover', 0.51)
    await expect.poll(() => seen('.gw-a2'), { timeout: 10_000 }).toBeGreaterThan(0.95)
    expect(await seen('.gw-a1')).toBe(0)
    expect(await page.locator('.gw-a1').evaluate((e) => getComputedStyle(e).visibility)).toBe('hidden')
    // At the end: the photo and the tagline inside the flower frame.
    await walkTo(page, '.gw-cover', 0.97)
    await expect.poll(() => seen('.gw-a3'), { timeout: 10_000 }).toBe(1)
    expect(await seen('.gw-a2')).toBe(0)
    // The screen stayed in view the whole way, and the page was never moved sideways.
    expect(await page.locator('.gw-walk').evaluate((e) => Math.round(e.getBoundingClientRect().top))).toBe(0)
    expect(await sideways(page)).toBe(0)
    // Petals are in the air: one canvas over the page that takes no taps.
    expect(await page.locator('canvas.gw-air').evaluate((e) => getComputedStyle(e).pointerEvents)).toBe(
      'none',
    )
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
      })
    })
    await skipOpening(plain.page)
    // Without WebGL the four paintings are plain layers that grow and fade with the scroll.
    await expect.poll(() => plain.page.locator('.gw-stage .gw-fb').count(), { timeout: 10_000 }).toBe(4)
    expect(await plain.page.locator('.gw-stage canvas').count()).toBe(0)
    expect(await plain.page.locator('.gw-tArch').evaluate((e) => +e.style.opacity)).toBe(1)
    await walkTo(plain.page, '.gw-cover', 0.51)
    await expect
      .poll(() => plain.page.locator('.gw-tArch3').evaluate((e) => +e.style.opacity), { timeout: 10_000 })
      .toBeGreaterThan(0.9)
    expect(await plain.page.locator('.gw-tArch').evaluate((e) => +e.style.opacity)).toBe(0)
    expect(await scale(plain.page, '.gw-tArch')).toBeGreaterThan(5)
    await walkTo(plain.page, '.gw-cover', 0.97)
    await expect
      .poll(() => plain.page.locator('.gw-tArch2').evaluate((e) => +e.style.opacity), { timeout: 10_000 })
      .toBe(1)
    expect(plain.errors).toEqual([])
    await plain.page.context().close()
  }, 120_000)

  it('the number counts down to today’s value while the two swans glide together', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    const days = Number(await page.locator('.gw-cdD').innerText())
    // Every value the number shows from now on.
    await page.evaluate(() => {
      const d = document.querySelector('.gw-cdD')!
      const shown: number[] = []
      ;(window as unknown as { shown: number[] }).shown = shown
      new MutationObserver(() => shown.push(Number(d.textContent))).observe(d, {
        childList: true,
        characterData: true,
        subtree: true,
      })
    })
    const gap = () =>
      page.evaluate(() => {
        const [a, b] = Array.from(document.querySelectorAll('.gw-swans img'), (e) =>
          e.getBoundingClientRect(),
        )
        return b!.left - a!.right
      })
    await goTo(page, '.gw-count', 0.6)
    const apart = await gap()
    expect(await opacity(page, '.gw-swans img')).toBeLessThan(0.2)
    await goTo(page, '.gw-dial', 0.5)
    await expect.poll(() => page.locator('.gw-cdD').innerText(), { timeout: 10_000 }).toBe(String(days))
    const shown = await page.evaluate(() => (window as unknown as { shown: number[] }).shown)
    // It starts 40 above and comes down, never up.
    expect(shown[0]).toBeGreaterThan(days + 30)
    expect(shown[0]).toBeLessThanOrEqual(days + 40)
    for (let i = 1; i < shown.length; i++) expect(shown[i]!).toBeLessThanOrEqual(shown[i - 1]!)
    expect(shown.at(-1)).toBe(days)
    // The swans come in from the sides as the lake passes, until they nearly touch.
    await goTo(page, '.gw-count + section', 0.7)
    await expect.poll(() => opacity(page, '.gw-swans img'), { timeout: 10_000 }).toBeGreaterThan(0.9)
    await expect.poll(gap, { timeout: 10_000 }).toBeLessThan(apart - 60)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('in the story the birch arch grows in and the photo rises inside it', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    expect(await opacity(page, '.gw-birch')).toBe(0)
    const clip = () => page.locator('.gw-storyFig img').evaluate((e) => getComputedStyle(e).clipPath)
    expect(await clip()).toContain('inset(100%')
    await goTo(page, '.gw-story', 0.1)
    await expect.poll(() => opacity(page, '.gw-birch'), { timeout: 10_000 }).toBe(1)
    await expect.poll(() => scale(page, '.gw-birch'), { timeout: 10_000 }).toBeCloseTo(1, 2)
    await expect.poll(clip, { timeout: 10_000 }).toContain('inset(0%')
    // The photo stands inside the arch, and the words begin under its feet.
    const box = await page.evaluate(() => {
      const r = (s: string) => document.querySelector(s)!.getBoundingClientRect()
      return { arch: r('.gw-birch'), fig: r('.gw-storyFig'), text: r('.gw-storyText') }
    })
    expect(box.fig.top).toBeGreaterThan(box.arch.top)
    expect(box.fig.bottom).toBeLessThan(box.arch.bottom)
    expect(box.fig.left).toBeGreaterThan(box.arch.left)
    expect(box.text.top).toBeGreaterThanOrEqual(box.arch.bottom)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('each function fills the screen, an arch opens in it and leads to the next, petals by day and lights by evening; the page moves on after the last', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    // Five functions: one screen that stays in view, and 105% of a screen of scroll for each walk to the next.
    const tall = await page.locator('.gw-fnList').evaluate((e) => e.getBoundingClientRect().height)
    expect(Math.round(tall)).toBe(Math.round(844 * (1 + 4 * 1.05)))
    expect(await page.locator('.gw-rooms').evaluate((e) => getComputedStyle(e).position)).toBe('sticky')
    expect(await page.locator('.gw-rooms .gw-fn').count()).toBe(5)
    const showing = () =>
      page
        .locator('.gw-rooms .gw-fn')
        .evaluateAll((list) =>
          list.flatMap((e, i) => ((e as HTMLElement).style.visibility === 'visible' ? [i] : [])),
        )
    await walkTo(page, '.gw-fnList', 0)
    await expect.poll(showing, { timeout: 10_000 }).toEqual([0])
    expect(await opacity(page, '.gw-fn .gw-txt')).toBe(1)
    // Petals fall over the haldi painting: the canvas over it is being drawn on.
    const painted = () =>
      page.locator('.gw-rooms canvas').evaluate((c: HTMLCanvasElement) => {
        const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
        let n = 0
        for (let i = 3; i < d.length; i += 4) if (d[i]! > 0) n++
        return n
      })
    await expect.poll(painted, { timeout: 10_000 }).toBeGreaterThan(20)
    // Three quarters of the way to the next: an arch has opened in the painting and the mehendi shows through it.
    await page.evaluate(() => window.scrollBy(0, 844 * 1.05 * 0.75))
    await expect.poll(showing, { timeout: 10_000 }).toEqual([0, 1])
    await expect
      .poll(
        () =>
          page
            .locator('.gw-fn')
            .nth(1)
            .evaluate((e) => e.style.clipPath),
        { timeout: 10_000 },
      )
      .toMatch(/^inset\(.+ round .+\)$/)
    expect(await opacity(page, '.gw-rim')).toBeGreaterThan(0)
    await expect.poll(() => opacity(page, '.gw-fn .gw-txt'), { timeout: 5_000 }).toBeLessThan(0.02)
    // Through it: the mehendi fills the screen with its name, day and time.
    await page.evaluate(() => window.scrollBy(0, 844 * 1.05 * 0.25 + 4))
    await expect.poll(showing, { timeout: 10_000 }).toEqual([1])
    await expect
      .poll(
        () =>
          page
            .locator('.gw-fn .gw-txt')
            .nth(1)
            .evaluate((e) => +e.style.opacity),
        { timeout: 5_000 },
      )
      .toBe(1)
    // The evening functions have lights that drift up.
    await walkTo(page, '.gw-fnList', 0.53)
    await expect.poll(showing, { timeout: 10_000 }).toEqual([2])
    await expect.poll(painted, { timeout: 10_000 }).toBeGreaterThan(20)
    // The last one, then the page moves on: the screen lets go and the places follow.
    await walkTo(page, '.gw-fnList', 1)
    await expect.poll(showing, { timeout: 10_000 }).toEqual([4])
    await page.mouse.move(195, 420)
    await page.mouse.wheel(0, 900)
    await expect
      .poll(() => page.locator('.gw-rooms').evaluate((e) => e.getBoundingClientRect().bottom), {
        timeout: 5_000,
      })
      .toBeLessThan(100)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()

    // One function: one screen, nothing to walk through, and the page scrolls past it.
    const one = await phone(
      {},
      'drawn',
      drawn((c) => ({ ...c, functions: [c.functions[3]!] })),
    )
    await skipOpening(one.page)
    expect(
      Math.round(await one.page.locator('.gw-fnList').evaluate((e) => e.getBoundingClientRect().height)),
    ).toBe(844)
    await walkTo(one.page, '.gw-fnList', 0)
    await expect
      .poll(() => one.page.locator('.gw-fn').evaluate((e) => (e as HTMLElement).style.visibility), {
        timeout: 10_000,
      })
      .toBe('visible')
    expect(await one.page.locator('.gw-fn h3').innerText()).toBe('Wedding')
    expect(await opacity(one.page, '.gw-fn .gw-txt')).toBe(1)
    await one.page.mouse.move(195, 420)
    await one.page.mouse.wheel(0, 900)
    await expect
      .poll(() => one.page.locator('.gw-rooms').evaluate((e) => e.getBoundingClientRect().bottom), {
        timeout: 5_000,
      })
      .toBeLessThan(100)
    expect(one.errors).toEqual([])
    await one.page.context().close()
  }, 120_000)

  it('scrolling always moves on: the wheel goes from the top of the page to its end, through the walk and the celebrations', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    const stops = await wheelDown(page)
    // Every turn of the wheel moved the page, until the end.
    for (let i = 1; i < stops.length; i++) expect(stops[i]!).toBeGreaterThan(stops[i - 1]!)
    const end = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
    expect(stops.at(-1)).toBeGreaterThanOrEqual(end - 2)
    // The night scene is on the screen with its nine lanterns.
    expect(await page.locator('.gw-closing .gw-lan').count()).toBe(9)
    await expect
      .poll(() => page.locator('.gw-closing').evaluate((e) => e.getBoundingClientRect().top), {
        timeout: 5_000,
      })
      .toBeLessThan(844)
    expect(errors).toEqual([])
    await page.context().close()
  }, 120_000)

  it('a small iron gate opens on each address, the flower frame closes in and the colour petals open', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    const places = await page.locator('.gw-venue').count()
    // Two leaves of the gate stand closed on every card.
    expect(await page.locator('.gw-venue .gw-leaf').count()).toBe(places * 2)
    expect(
      await page
        .locator('.gw-venue .gw-leaf')
        .first()
        .evaluate((e) => getComputedStyle(e).backgroundImage),
    ).toContain('gate.webp')
    await goTo(page, '.gw-venue', 0.5)
    // The left leaf swings back on its hinge (104 degrees in 2.4 s), then both are taken away.
    await expect
      .poll(
        () =>
          page
            .locator('.gw-venue')
            .first()
            .locator('.gw-leaf')
            .first()
            .evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).m11)
            .catch(() => -1),
        { timeout: 10_000 },
      )
      .toBeLessThan(0.5)
    await expect
      .poll(() => page.locator('.gw-venue').first().locator('.gw-leaf').count(), { timeout: 10_000 })
      .toBe(0)
    // The gates further down are still closed.
    expect(await page.locator('.gw-venue').last().locator('.gw-leaf').count()).toBe(2)
    expect(await page.locator('.gw-venue .gw-btn').first().innerText()).toBe('Get directions')

    expect(await opacity(page, '.gw-bower')).toBe(0)
    expect(await scale(page, '.gw-bower')).toBeCloseTo(1.22, 2)
    await goTo(page, '.gw-dress', 0.2)
    await expect.poll(() => opacity(page, '.gw-bower'), { timeout: 10_000 }).toBe(1)
    await expect.poll(() => scale(page, '.gw-bower'), { timeout: 10_000 }).toBeCloseTo(1, 2)
    for (let i = 0; i < 4; i++)
      await expect.poll(() => scale(page, '.gw-dots i', i), { timeout: 10_000 }).toBeCloseTo(1, 2)
    await expect.poll(() => opacity(page, '.gw-dressList dd'), { timeout: 10_000 }).toBe(1)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('no flower lies over the words of “What to wear”, with five functions and with many long lines, at 360 to 430 px', async (ctx) => {
    if (!browser) return ctx.skip()
    for (const width of [360, 390, 430]) {
      for (const sample of [SAMPLE, 'long-names.json']) {
        const { page } = await phone({ viewport: { width, height: 844 }, reducedMotion: 'reduce' }, sample)
        const clear = await page.evaluate(() => {
          const sec = document.querySelector('.gw-dress')!.getBoundingClientRect()
          const [top, bottom] = Array.from(document.querySelectorAll('.gw-bower i'), (e) =>
            e.getBoundingClientRect(),
          )
          const head = document.querySelector('.gw-dress h2')!.getBoundingClientRect()
          const last = document.querySelector('.gw-dressList dd:last-child')!.getBoundingClientRect()
          return {
            // The wisteria hangs over the first 45% of its piece; the heading starts under it.
            wisteria: top!.top + top!.height * 0.45 - head.top,
            // The roses fill the lowest 23% of the frame's own height; the last line ends above them.
            roses: last.bottom - (bottom!.bottom - (bottom!.height / 0.56) * 0.23),
            pieces: top!.height + bottom!.height - sec.height,
            topTall: top!.height,
          }
        })
        expect(clear.wisteria).toBeLessThan(6)
        expect(clear.roses).toBeLessThan(6)
        // The two pieces never overlap, and the wisteria is never pulled longer than the kit drew it.
        expect(clear.pieces).toBeLessThan(1)
        expect(clear.topTall).toBeLessThanOrEqual(393.5)
        await page.context().close()
      }
    }
  }, 120_000)

  it('once the reply is saved the writing fades, the card folds away and leaves as a paper lantern, and the thank-you writes itself in', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    await page.route('**/_rsvp', (route) =>
      route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) }),
    )
    await goTo(page, '#rsvp', 0)
    await page.locator('#gw-name').fill('Asha')
    const coming = page.locator('.gw-pick input[value="coming"]')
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
    // The same card grows shorter while the form is still there.
    await expect
      .poll(
        () =>
          page
            .locator('form[data-rsvp]')
            .evaluate((e: HTMLElement) => (e.hidden ? Number.NaN : e.getBoundingClientRect().height)),
        { timeout: 15_000, interval: 50 },
      )
      .toBeLessThan(tall - 100)
    // The lantern glows where the card was.
    await expect.poll(() => page.locator('img.gw-fly').count(), { timeout: 10_000 }).toBe(1)
    expect(await page.locator('img.gw-fly').getAttribute('src')).toBe(`${ASSETS}/lantern.webp`)
    await page.waitForSelector('.gw-thanks:not([hidden])', { timeout: 15_000 })
    expect(await page.locator('.gw-thanksHead').textContent()).toBe('See you there')
    expect(await page.locator('.gw-thanksText').textContent()).toBe('Thank you, Asha. Your reply is in.')
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    // The page has come to rest with the reply at the top of the screen.
    expect(await page.locator('#rsvp').evaluate((e) => Math.abs(e.getBoundingClientRect().top))).toBeLessThan(
      2,
    )
    // The lantern rises off the top (4.6 s) and is cleared away; the thank-you is written while it goes.
    const y0 = await page.locator('img.gw-fly').evaluate((e) => e.getBoundingClientRect().top)
    await expect
      .poll(
        () =>
          page
            .locator('img.gw-fly')
            .evaluate((e) => e.getBoundingClientRect().top)
            .catch(() => -999),
        { timeout: 10_000 },
      )
      .toBeLessThan(y0 - 60)
    await page.waitForFunction(
      () => document.querySelector('.gw-thanksHead')?.classList.contains('gw-done'),
      null,
      { timeout: 15_000 },
    )
    await expect.poll(() => page.locator('img.gw-fly').count(), { timeout: 15_000 }).toBe(0)
    await expect.poll(() => opacity(page, '.gw-again'), { timeout: 10_000 }).toBe(1)
    // Linksmyevent's own thank-you scene has come over the page by now (it waits 5 s for the lantern).
    const back = page.locator('.lme-ty-back')
    if (await back.count()) await back.click()
    // "Change my reply" brings the form back.
    await page.locator('.gw-again').click()
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(true)
    expect(await opacity(page, 'form[data-rsvp] h2')).toBe(1)
    expect(errors).toEqual([])
    await page.context().close()
  }, 120_000)

  it('at the end it is night on the same lake and lanterns rise beside the names', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    expect(await page.locator('.gw-closing .gw-lan').count()).toBe(9)
    await goTo(page, '.gw-closing', 0.1)
    await page.waitForFunction(
      () => document.querySelector('.gw-closeNames')?.classList.contains('gw-done'),
      null,
      { timeout: 15_000 },
    )
    await expect.poll(() => opacity(page, '.gw-closeDate'), { timeout: 10_000 }).toBe(1)
    // A lantern goes up: the same one stands higher a moment later.
    const tops = () =>
      page
        .locator('.gw-closing .gw-lan')
        .evaluateAll((list) => list.map((e) => new DOMMatrix(getComputedStyle(e).transform).f))
    const before = await tops()
    await page.waitForTimeout(1_200)
    const after = await tops()
    expect(after.filter((y, i) => y < before[i]! - 5).length).toBeGreaterThanOrEqual(7)
    // They keep to the two sides of the lake, clear of the names in the middle.
    const xs = await page.locator('.gw-closing .gw-lan').evaluateAll((list) =>
      list.map((e) => {
        const r = e.getBoundingClientRect()
        return (r.left + r.width / 2) / window.innerWidth
      }),
    )
    for (const x of xs) expect(x < 0.3 || x > 0.72).toBe(true)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('a link that ends in #rsvp goes to the reply once the opening is over', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({}, SAMPLE + '#rsvp')
    await page.waitForFunction(() => document.documentElement.classList.contains('gw-locked'))
    // Behind the opening the page stays on the cover, where the film ends.
    await expect.poll(() => scrollY(page), { timeout: 5_000 }).toBe(0)
    await skipOpening(page)
    await expect
      .poll(() => page.locator('#rsvp').evaluate((e) => Math.abs(e.getBoundingClientRect().top)), {
        timeout: 10_000,
      })
      .toBeLessThan(60)
    await page.context().close()
  }, 60_000)

  it('counts down every second on the lake', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.gw-hms').isVisible()).toBe(true)
    const first = await page.locator('.gw-cdS').innerText()
    await expect.poll(() => page.locator('.gw-cdS').innerText(), { timeout: 5_000 }).not.toBe(first)
    await page.context().close()
  }, 60_000)

  it('with less motion: no opening, nothing pinned, nothing hidden, and the wheel goes from top to end', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.gw-opening').count()).toBe(0)
    expect(await locked(page)).toBe(false)
    expect(await page.evaluate(() => document.documentElement.classList.contains('gw-move'))).toBe(false)
    // No long stroll and no screen that stays in view: the cover and each function are plain blocks.
    expect(await page.locator('.gw-walk, .gw-rooms, .gw-act, .gw-leaf, .gw-lan, canvas').count()).toBe(0)
    expect(await page.locator('.gw-cover').evaluate((e) => e.getBoundingClientRect().height)).toBeLessThan(
      1_300,
    )
    expect(
      await page
        .locator('.gw-page *')
        .evaluateAll((list) => list.filter((e) => getComputedStyle(e).position === 'sticky').length),
    ).toBe(0)
    for (const sel of [
      '.gw-cover .gw-names',
      '.gw-hosts',
      '.gw-invite',
      '.gw-coverDate',
      '.gw-portrait',
      '.gw-tArch',
      '.gw-dial span',
      '.gw-swans img',
      '.gw-birch',
      '.gw-storyText p',
      '.gw-bank',
      '.gw-venue',
      '.gw-bower',
      '.gw-dots i',
      '.gw-dressList dd',
      '.gw-form',
      '.gw-album figure',
      '.gw-closeNames',
      '.gw-closeDate',
    ])
      expect(await opacity(page, sel)).toBe(1)
    // Every function is readable, one under the other, each with its painting.
    const fns = await page.locator('.gw-fn').evaluateAll((list) =>
      list.map((e) => {
        const r = e.getBoundingClientRect()
        const t = e.querySelector('.gw-txt')!.getBoundingClientRect()
        return {
          top: r.top + window.scrollY,
          tall: r.height,
          shown: getComputedStyle(e).visibility,
          words: t.height,
        }
      }),
    )
    expect(fns).toHaveLength(5)
    fns.forEach((f, i) => {
      expect(f.shown).toBe('visible')
      expect(f.tall).toBeGreaterThan(400)
      expect(f.words).toBeGreaterThan(80)
      if (i) expect(f.top).toBeGreaterThanOrEqual(fns[i - 1]!.top + fns[i - 1]!.tall - 1)
    })
    // The names are whole (no mask waits to be wiped away).
    expect(await page.locator('.gw-cover .gw-names').evaluate((e) => getComputedStyle(e).maskImage)).toBe(
      'none',
    )
    const stops = await wheelDown(page)
    for (let i = 1; i < stops.length; i++) expect(stops[i]!).toBeGreaterThan(stops[i - 1]!)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('shrinks very long names until the cover and the closing hold them, with no sideways scroll', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({}, 'long-names.json')
    await page.waitForFunction(() => document.documentElement.classList.contains('gw-locked'))
    await skipOpening(page)
    const fits = (sel: string) =>
      page
        .locator(sel)
        .evaluate(
          (e) =>
            e.scrollWidth <= e.clientWidth + 1 &&
            Array.from(e.children).every((c) => c.scrollWidth <= c.clientWidth + 1),
        )
    expect(await fits('.gw-cover .gw-names')).toBe(true)
    expect(
      await page.locator('.gw-cover .gw-names').evaluate((e) => (e as HTMLElement).offsetHeight),
    ).toBeLessThanOrEqual(212)
    expect(await fits('.gw-closeNames')).toBe(true)
    expect(
      await page.locator('.gw-closeNames').evaluate((e) => (e as HTMLElement).offsetHeight),
    ).toBeLessThanOrEqual(232)
    // A long line above the names steps down until it fits its place under the birch arch, no word broken.
    expect(
      await page.locator('.gw-a2 .gw-hosts').evaluate((e) => (e as HTMLElement).offsetHeight),
    ).toBeLessThanOrEqual(844 * 0.36 + 1)
    // A long word in a function's name steps down until it fits, so it is never broken in two, and every
    // function's name, day and time fit under its painting.
    expect(
      await page
        .locator('.gw-fn h3')
        .evaluateAll((list) => list.every((e) => e.scrollWidth <= e.parentElement!.clientWidth - 52 + 1)),
    ).toBe(true)
    expect(
      await page
        .locator('.gw-fn .gw-txt')
        .evaluateAll((list) => list.every((e) => e.scrollHeight <= e.clientHeight + 1)),
    ).toBe(true)
    expect(await sideways(page)).toBe(0)
    await page.context().close()

    const still = await phone({ reducedMotion: 'reduce' }, 'long-names.json')
    expect(
      await still.page.locator('.gw-cover .gw-names').evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
    ).toBe(true)
    expect(await sideways(still.page)).toBe(0)
    await still.page.context().close()
  }, 90_000)

  it('a long story heading: the birch arch goes down with the photo, which still stands inside it', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone(
      { reducedMotion: 'reduce' },
      'drawn',
      drawn((c) => ({
        ...c,
        story: { ...c.story!, heading: 'How the two of us first met at a garden gate' },
      })),
    )
    const box = await page.evaluate(() => {
      const r = (s: string) => document.querySelector(s)!.getBoundingClientRect()
      return {
        head: r('.gw-storyHead'),
        arch: r('.gw-birch'),
        fig: r('.gw-storyFig'),
        text: r('.gw-storyText'),
      }
    })
    expect(box.head.height).toBeGreaterThan(90)
    expect(box.arch.top).toBeGreaterThanOrEqual(box.head.bottom)
    expect(box.fig.top).toBeGreaterThan(box.arch.top + 60)
    expect(box.fig.bottom).toBeLessThan(box.arch.bottom)
    expect(box.text.top).toBeGreaterThanOrEqual(box.arch.bottom)
    await page.context().close()
  }, 60_000)

  it('without JavaScript: no opening, and the names, the functions and the reply form are there', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ javaScriptEnabled: false })
    expect(await page.locator('.gw-opening').isVisible()).toBe(false)
    expect(await page.locator('.gw-cover .gw-names').isVisible()).toBe(true)
    expect(await page.locator('.gw-fn').count()).toBe(5)
    expect(await page.locator('.gw-fn h3').first().isVisible()).toBe(true)
    expect(await page.locator('form[data-rsvp] button[type=submit]').isVisible()).toBe(true)
    await page.context().close()
  }, 60_000)
})
