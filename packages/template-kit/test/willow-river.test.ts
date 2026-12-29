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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'willow-river')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/willow-river@1.0.0/assets'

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
/** The watercolour each function gets, in order: its kind and its picture. */
const arts = (html: string) =>
  [...html.matchAll(/class="wr-fn wr-k-(\w+)"[^>]*><div class="wr-prop"><img src="[^"]*\/(\w+)\.webp"/g)].map(
    (m) => `${m[1]}:${m[2]}`,
  )
/** The big pieces of the page, from top to bottom. */
const pieces = (html: string) =>
  [
    ...html.matchAll(
      /<section class="wr-sec wr-(cover|count|story|functions|venues|dress|reply|photos|live|know|links|closing)\b/g,
    ),
  ].map((m) => m[1])

describe('Willow River (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, now?: Date) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...(now ? { now } : {}) })
  const html = draw(content)

  it('opens with the willow curtain, the names on the linen card and the owner’s film behind them', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain(
      '<div class="wr-haze"></div><div class="wr-willow"></div><div class="wr-bank"></div>',
    )
    expect(html).toMatch(/<html[^>]*style="[^"]*--wr-willow:url\([^)]*\/willow\.webp\)/)
    expect(html).toContain(
      '<span class="wr-names wr-openNames"><span>Priya</span> <span class="wr-amp">&amp;</span> <span>Rahul</span></span>',
    )
    expect(html).toContain('<span class="wr-tap">Tap to open</span>')
    expect(html).toContain('<button class="wr-skip" type="button" hidden>Skip</button>')
    expect(html).toContain('data-part="envelope"')
  })

  it('writes the hosts, the names, the invitation line, the date and the tagline on the cover', () => {
    expect(html).toContain(
      '<p class="wr-hosts" data-part="above-names">With the blessings of the Menon and Nair families</p>',
    )
    expect(html).toContain(
      '<h1 class="wr-names" data-part="names"><span>Priya</span> <span class="wr-amp">&amp;</span> <span>Rahul</span></h1>',
    )
    expect(html).toContain('<p class="wr-invite">invite you to their wedding</p>')
    expect(html).toContain('<p class="wr-date" data-part="date">Sunday, 14 February 2027</p>')
    expect(html).toContain('<p class="wr-tagline">Two families, one celebration</p>')
    const one = draw({ ...content, occasion: 'engagement', people: { primary: 'Anjali' } })
    expect(one).toContain('<h1 class="wr-names" data-part="names"><span>Anjali</span></h1>')
    expect(one).toContain('invites you to the engagement')
    expect(one).not.toContain('class="wr-hosts"')
  })

  it('hangs the cover photo in the flower wreath over the river at dawn, and leaves the wreath out without one', () => {
    expect(html).toContain(
      `<div class="wr-scene wr-dawn" aria-hidden="true"><img src="${ASSETS}/dawn.webp" alt="" width="1152" height="2048">`,
    )
    expect(html).toMatch(/<div class="wr-portrait"><img class="wr-coverPhoto" src="[^"]+"/)
    expect(html).toMatch(/<html[^>]*style="[^"]*--wr-wreath:url\([^)]*\/wreath\.webp\)/)
    const bare = draw({ ...content, cover: {} })
    expect(bare).toContain('class="wr-sec wr-cover wr-no-photo"')
    expect(bare).not.toContain('class="wr-portrait"')
  })

  it('picks each function’s watercolour from its name, as the kit’s list does; any other name gets the wedding arch', () => {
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
      '<h3>Haldi</h3><p class="wr-day">Friday, 12 February</p><p class="wr-hour">9:00 am to 12:00 pm</p>',
    )
    expect(html).toContain(`<img class="wr-bough" src="${ASSETS}/branch.webp"`)
    // A long name steps down a size, as in the kit.
    expect(draw(named(content, ['Mehendi and Mangala Snanam']))).toContain('<h3 class="wr-long">')
  })

  it('lays one linen card for each place under the painted bridge, with its functions, directions and a calendar line for each', () => {
    expect(html).toContain(
      `<div class="wr-scene wr-bridge" data-sway="0.004" aria-hidden="true"><img src="${ASSETS}/bridge.webp"`,
    )
    const sheets = [...html.matchAll(/<article class="wr-sheet wr-venue">.*?<\/article>/gs)].map((m) => m[0])
    expect(sheets).toHaveLength(new Set(content.functions.map((f) => f.venueName)).size)
    const shared = draw({
      ...content,
      functions: content.functions.map((f, i) => ({
        ...f,
        venueName: i < 2 ? 'Menon Family Home' : 'The Lake Pavilion',
        notes: i < 2 ? 'Shoes off at the gate, please.' : undefined,
      })),
    })
    const two = [...shared.matchAll(/<article class="wr-sheet wr-venue">.*?<\/article>/gs)].map((m) => m[0])
    expect(two).toHaveLength(2)
    expect(two[0]).toContain('<h3 class="wr-long">Menon Family Home</h3><p class="wr-for">Haldi, Mehendi</p>')
    // The same note written on two functions is said once.
    expect(two[0]!.match(/class="wr-note"/g)).toHaveLength(1)
    expect(two[0]!.match(/>Get directions<\/a>/g)).toHaveLength(1)
    expect(two[0]!.match(/<span>Add to calendar<\/span>/g)).toHaveLength(2)
    expect(two[1]!.match(/<span>Add to calendar<\/span>/g)).toHaveLength(3)
    expect(two[0]).toContain('href="/_ics/evt_preview/fn_haldi0001.ics" download')
  })

  it('what to wear: only functions with a dress code, and the couple’s switch hides the colour dots', () => {
    const worn = draw({
      ...content,
      functions: content.functions.map((f, i) => ({
        ...f,
        dressCode: i === 0 ? 'Yellows and whites' : undefined,
      })),
    })
    expect(worn).toContain('<dt>Haldi</dt><dd>Yellows and whites</dd>')
    expect(worn.match(/<dt>/g)).toHaveLength(1)
    expect(worn).toContain('<div class="wr-dots" aria-hidden="true">')
    expect(worn).toContain(`<img src="${ASSETS}/meadow.webp"`)
    const all = { ...content, functions: content.functions.map((f) => ({ ...f, dressCode: 'Silks' })) }
    const hidden = draw(switched(all, { dressColours: false }))
    expect(hidden).toContain('class="wr-dressList"')
    expect(hidden).not.toContain('class="wr-dots"')
    // The kit was drawn for five lines; with more, the meadow's mist reaches down to the last one.
    expect(draw(all)).toContain('<section class="wr-sec wr-dress" id="dress">')
    const six = {
      ...all,
      functions: [...all.functions, { ...all.functions[0]!, id: 'fn_six', name: 'Lunch' }],
    }
    expect(draw(six)).toContain('<section class="wr-sec wr-dress wr-many" id="dress">')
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
    expect(mixed).not.toContain('<!--wr:')
    expect(mixed.indexOf('class="wr-made"')).toBeGreaterThan(mixed.indexOf('</main>'))
  })

  it('writes the story on one linen card, a new paragraph at each blank line, under the willow sprig', () => {
    const story = draw({
      ...content,
      story: {
        heading: 'Our story',
        text: 'We met at a wedding.\n\nHe offered me jalebi.\n\n\nSix years later.',
      },
    })
    const text = story.match(/<div class="wr-storyText">(.*?)<\/div>/s)?.[1] ?? ''
    expect([...text.matchAll(/<p>([^<]+)<\/p>/g)].map((m) => m[1])).toEqual([
      'We met at a wedding.',
      'He offered me jalebi.',
      'Six years later.',
    ])
    expect(story).toContain('class="wr-sec wr-story wr-no-story-photo"')
    expect(story).toContain(`<img class="wr-sprig" src="${ASSETS}/sprig.webp"`)
    expect(story).toContain(`<img class="wr-irises" src="${ASSETS}/iris.webp"`)
    expect(html).toMatch(/<figure class="wr-storyFig"><img src="[^"]+"/)
    // A story of a photo alone has no empty linen card, and no irises to lie on it.
    const photo = draw({ ...content, story: { ...content.story, text: '' } })
    expect(photo).not.toContain('class="wr-storyText"')
    expect(photo).not.toContain('class="wr-irises"')
  })

  it('shows the photos two by two and then one wide; a last one left alone is wide too', () => {
    const wide = [...html.matchAll(/<figure( class="wr-wide")?>/g)].map((m) => Boolean(m[1]))
    const n = content.album.photos.length
    expect(wide).toHaveLength(n)
    wide.forEach((w, i) => expect(w).toBe(i % 3 === 2 || (i % 3 === 0 && i === n - 1)))
    // None of the kit's sample photos of people is shipped, and neither are its own copies of GSAP.
    for (const name of Object.keys(bundle.assets)) {
      expect(name).not.toMatch(/photo-/)
      expect(name).not.toMatch(/gsap|ScrollTrigger/)
    }
  })

  it('keeps the reply form the renderer expects, in the kit’s words, with the wishes on their own linen card', () => {
    expect(html).toContain('<form class="wr-sheet wr-form" data-rsvp')
    expect(html).toContain('<h2>Will you come?</h2>')
    expect(html).toContain('name="fn-fn_haldi0001" value="coming" data-fn="fn_haldi0001"')
    expect(html).toContain('data-when-coming')
    expect(html).toContain('data-stepper')
    expect(html).toContain('data-turnstile')
    expect(html).toContain('data-rsvp-status')
    expect(html).toContain('<button class="wr-btn wr-send" type="submit">Send reply</button>')
    expect(html).toContain(`<img class="wr-bow" src="${ASSETS}/ribbon.webp"`)
    const reply = html.match(/<section class="wr-sec wr-reply".*?<\/section>\s*<section/s)?.[0] ?? html
    expect(html).toMatch(/<div class="wr-sheet wr-wishbox"><section id="lme-wishes"/)
    expect(reply).toContain('wr-thanks')
    // Wishes without a reply still lie on their linen.
    const only = draw(ordered(content, ['cover', 'functions', 'footer']))
    if (only.includes('lme-wishes'))
      expect(only).toContain('<section class="wr-sec wr-reply wr-only-wishes">')
  })

  it('counts down to the day on the painted water, and the countdown is gone after it', () => {
    expect(html).toMatch(/class="wr-sec wr-count" id="countdown"[^>]*data-wr-clock="[^"]+"/)
    expect(html).toContain(
      `<div class="wr-scene wr-water" data-sway="0.006" aria-hidden="true"><img src="${ASSETS}/water.webp"`,
    )
    expect(html).toContain('<h2>Until we say yes</h2>')
    expect(draw({ ...content, occasion: 'engagement' })).toContain('<h2>Until the rings</h2>')
    expect(draw({ ...content, occasion: 'anniversary' })).toContain('<h2>Until we celebrate</h2>')
    expect(draw(content, new Date('2027-03-01T06:00:00Z'))).not.toContain('id="countdown"')
  })

  it('ends on the river at dusk with the names and the date, and leaves the kit’s closing line out', () => {
    const closing = html.match(/<section class="wr-sec wr-closing".*?<\/section>/s)?.[0] ?? ''
    expect(closing).toContain(
      `<div class="wr-scene wr-dusk" data-sway="0.005" aria-hidden="true"><img src="${ASSETS}/dusk.webp"`,
    )
    expect(closing).toContain('<h2 class="wr-names wr-closeNames"><span>Priya</span>')
    expect(closing).toContain('<p class="wr-date wr-closeDate">Sunday, 14 February 2027</p>')
    expect(closing).not.toContain('wr-tagline')
  })

  it('uses the kit’s letters for the couple’s two font choices', () => {
    expect(html).not.toMatch(/<html[^>]*data-wr-fonts/)
    expect(draw({ ...content, look: { ...content.look, fonts: 'easy' } })).toContain(
      'data-wr-fonts="elders" style=',
    )
    expect(draw({ ...content, look: { ...content.look, fonts: 'modern' } })).toContain(
      'data-wr-fonts="modern" style=',
    )
  })

  it('leaves the opening out of the couple’s preview', () => {
    const preview = renderLocal(bundle, content, { origin: 'http://localhost', preview: 'page' })
    expect(preview).not.toContain('class="wr-opening"')
    expect(preview).toContain('class="wr-sec wr-cover"')
  })

  it('escapes the couple’s words everywhere, marks included', () => {
    const sly = draw({
      ...content,
      people: { primary: '<!--wr:bye-->', secondary: '<b>x</b>' },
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
const locked = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('wr-locked'))
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const opacity = (page: Page, sel: string) =>
  page
    .locator(sel)
    .first()
    .evaluate((e) => parseFloat(getComputedStyle(e).opacity))
/** The linen card hangs and sways, so the tap is sent to it rather than aimed at it. */
const tap = (page: Page) => page.locator('.wr-openCard').dispatchEvent('click')
async function skipOpening(page: Page) {
  await tap(page)
  await page.locator('.wr-skip').click()
  await page.waitForSelector('.wr-opening', { state: 'detached' })
}

/** How far a picture has been painted in: the kit's own measure, 0% to 135%. */
const grown = (page: Page, sel: string) =>
  page
    .locator(sel)
    .first()
    .evaluate((e) => parseFloat(getComputedStyle(e).getPropertyValue('--wr-g')))
const goTo = (page: Page, sel: string, from = 0.5) =>
  page.evaluate(
    ([s, f]) => {
      const el = document.querySelector(s as string)!
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - window.innerHeight * (f as number))
    },
    [sel, from] as const,
  )

describe('Willow River in a browser', () => {
  it('hangs the willow curtain, plays the film on the tap, settles it onto the cover and writes the names', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('wr-locked'))
    expect(await page.locator('.wr-openNames').innerText()).toContain('Priya')
    expect(await page.locator('.wr-openNames').evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
    // Two rows of fifteen strands on a phone, as the kit hangs them, and the linen card rises into view.
    expect(await page.locator('.wr-willow i').count()).toBe(30)
    await expect.poll(() => opacity(page, '.wr-openCard'), { timeout: 10_000 }).toBe(1)
    // The film waits unseen behind the curtain.
    expect(await opacity(page, '.wr-film')).toBe(0)
    // When the page is handed over, the film lies where the same painting stands on the cover.
    const settled = page.evaluate(
      () =>
        new Promise<number[]>((done) => {
          new MutationObserver(() => {
            if (document.documentElement.classList.contains('wr-locked')) return
            const im = document.querySelector('.wr-dawn canvas') ?? document.querySelector('.wr-dawn img')!
            const b = im.getBoundingClientRect()
            const f = document.querySelector('.wr-film')!.getBoundingClientRect()
            const w = Math.max(b.width, (b.height * 9) / 16)
            const h = (w * 16) / 9
            done([f.left - (b.left + (b.width - w) * 0.28), f.top - (b.top + (b.height - h)), f.width - w])
          }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
        }),
    )
    const started = Date.now()
    await tap(page)
    expect(await page.locator('.wr-skip').isVisible()).toBe(true)
    await expect.poll(() => opacity(page, '.wr-film'), { timeout: 10_000 }).toBe(1)
    for (const off of await settled) expect(Math.abs(off)).toBeLessThan(4)
    // The kit plays 4.65 s of film before the page is handed over, then fades for 1.1 s.
    const handed = Date.now() - started
    expect(handed).toBeGreaterThan(4_600)
    expect(await locked(page)).toBe(false)
    await page.waitForSelector('.wr-opening', { state: 'detached', timeout: 30_000 })
    expect(Date.now() - started).toBeGreaterThan(handed + 800)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    await page.waitForFunction(
      () => document.querySelector('.wr-cover .wr-names')?.classList.contains('wr-done'),
      null,
      { timeout: 15_000 },
    )
    await expect.poll(() => opacity(page, '.wr-cover .wr-portrait'), { timeout: 10_000 }).toBe(1)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('the strands follow the guest’s finger, and a touch anywhere opens it', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone()
    await page.waitForFunction(() => document.querySelectorAll('.wr-willow i').length === 30)
    const lean = () =>
      page.evaluate(() =>
        Math.max(
          ...Array.from(document.querySelectorAll<HTMLElement>('.wr-willow i'), (e) => {
            const m = new DOMMatrix(getComputedStyle(e).transform)
            return Math.abs((Math.atan2(m.b, m.a) * 180) / Math.PI)
          }),
        ),
      )
    // In the breeze alone a strand turns about half a degree.
    expect(await lean()).toBeLessThan(1)
    // A real finger moves in steps; each one pushes the strands near it.
    for (let x = 80; x <= 320; x += 24) {
      await page
        .locator('.wr-opening')
        .dispatchEvent('pointermove', { clientX: x, clientY: 300, movementX: 24 })
      await page.waitForTimeout(16)
    }
    await expect.poll(lean, { timeout: 5_000 }).toBeGreaterThan(1.5)
    // A touch on the willow, away from the card.
    await page.mouse.click(30, 40)
    await expect.poll(() => page.locator('.wr-openCard').isDisabled(), { timeout: 5_000 }).toBe(true)
    expect(await page.locator('.wr-skip').isVisible()).toBe(true)
    await page.context().close()
  }, 60_000)

  it('Skip ends the film at once', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone()
    await tap(page)
    await page.locator('.wr-skip').click()
    await page.waitForSelector('.wr-opening', { state: 'detached', timeout: 5_000 })
    expect(await locked(page)).toBe(false)
    await page.context().close()
  }, 60_000)

  it('a film that cannot start: the willow strands part on their own and petals fly past', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({}, SAMPLE, async (p) => {
      await p.route('**/opening.mp4', (route) => route.abort())
    })
    await page.waitForFunction(() => document.querySelectorAll('.wr-willow i').length === 30)
    const started = Date.now()
    await tap(page)
    // The kit's 26 petals burst from the middle, on top of the 10 that drift.
    await expect.poll(() => page.locator('.wr-opening > .wr-petal').count(), { timeout: 10_000 }).toBe(36)
    // The outermost strand is drawn far off to its side.
    await expect
      .poll(
        () =>
          page
            .locator('.wr-willow i')
            .first()
            .evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).e),
        { timeout: 10_000 },
      )
      .toBeLessThan(-200)
    await page.waitForSelector('.wr-opening', { state: 'detached', timeout: 20_000 })
    // The strands take 3.1 s to part, the outer ones starting a little later, as in the kit.
    expect(Date.now() - started).toBeGreaterThan(3_100)
    expect(await locked(page)).toBe(false)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('the painted scenes sway on a WebGL canvas, and without WebGL the plain paintings show', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    const gl = await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2')))
    await skipOpening(page)
    if (gl) {
      expect(await page.locator('.wr-dawn.wr-lit canvas').count()).toBe(1)
      // Every painted scene of the page has its own canvas.
      expect(await page.locator('.wr-page .wr-scene.wr-lit canvas').count()).toBe(
        await page.locator('.wr-page .wr-scene').count(),
      )
      // The canvas is painted once the scene is reached: its middle is no longer empty.
      await expect
        .poll(
          () =>
            page.locator('.wr-dawn canvas').evaluate((c: HTMLCanvasElement) => {
              const d = c.getContext('2d')!.getImageData(c.width >> 3, c.height >> 3, 1, 1).data
              return d[3]
            }),
          { timeout: 10_000 },
        )
        .toBe(255)
    }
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
    expect(await plain.page.locator('.wr-lit').count()).toBe(0)
    expect(await plain.page.locator('.wr-dawn canvas').count()).toBe(0)
    await expect.poll(() => opacity(plain.page, '.wr-dawn'), { timeout: 10_000 }).toBe(1)
    expect(await plain.page.locator('.wr-dawn img').evaluate((e) => getComputedStyle(e).visibility)).toBe(
      'visible',
    )
    // A scene further down waits unseen, then fades in when it is reached.
    expect(await opacity(plain.page, '.wr-bridge')).toBe(0)
    await goTo(plain.page, '.wr-bridge')
    await expect.poll(() => opacity(plain.page, '.wr-bridge'), { timeout: 10_000 }).toBe(1)
    expect(plain.errors).toEqual([])
    await plain.page.context().close()
  }, 90_000)

  it('as the guest scrolls: the sprig grows down, each watercolour is painted in, the linen cards come into focus', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    // Nothing further down has started yet.
    expect(await grown(page, '.wr-story .wr-sprig')).toBe(0)
    expect(await grown(page, '.wr-fn .wr-prop img')).toBe(0)
    expect(await opacity(page, '.wr-venue')).toBe(0)
    expect(await opacity(page, '.wr-storyText')).toBe(0)
    await goTo(page, '.wr-story', 0.5)
    await expect.poll(() => grown(page, '.wr-story .wr-sprig'), { timeout: 10_000 }).toBe(135)
    await goTo(page, '.wr-storyText', 0.6)
    await expect.poll(() => opacity(page, '.wr-storyText'), { timeout: 10_000 }).toBe(1)
    await goTo(page, '.wr-fn', 0.6)
    await expect.poll(() => grown(page, '.wr-fn .wr-prop img'), { timeout: 10_000 }).toBe(135)
    // The last watercolour is still unpainted while it is below the screen.
    expect(
      await page
        .locator('.wr-fn .wr-prop img')
        .last()
        .evaluate((e) => e.style.getPropertyValue('--wr-g')),
    ).toBe('0%')
    await goTo(page, '.wr-venue', 0.6)
    await expect.poll(() => opacity(page, '.wr-venue'), { timeout: 10_000 }).toBe(1)
    await goTo(page, '.wr-dots', 0.6)
    await expect.poll(() => opacity(page, '.wr-dots i:last-child'), { timeout: 10_000 }).toBe(1)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('once the reply is saved the writing fades, the linen card folds down, the thank-you writes itself in and petals drift past', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    await page.route('**/_rsvp', (route) =>
      route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) }),
    )
    await goTo(page, '#rsvp', 0)
    await page.locator('#wr-name').fill('Asha')
    const coming = page.locator('.wr-pick input[value="coming"]')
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
    await page.waitForSelector('.wr-thanks:not([hidden])', { timeout: 15_000 })
    expect(await page.locator('.wr-thanksHead').textContent()).toBe('See you there')
    expect(await page.locator('.wr-thanksText').textContent()).toBe('Thank you, Asha. Your reply is in.')
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    // The page has come to rest with the reply at the top of the screen.
    expect(await page.locator('#rsvp').evaluate((e) => Math.abs(e.getBoundingClientRect().top))).toBeLessThan(
      2,
    )
    // The kit's 16 petals drift past, and every one is cleared away.
    expect(await page.locator('.wr-reply .wr-petal').count()).toBe(16)
    await page.waitForFunction(
      () => document.querySelector('.wr-thanksHead')?.classList.contains('wr-done'),
      null,
      { timeout: 10_000 },
    )
    await expect.poll(() => page.locator('.wr-reply .wr-petal').count(), { timeout: 20_000 }).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('a link that ends in #rsvp goes to the reply once the opening is over', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({}, SAMPLE + '#rsvp')
    await page.waitForFunction(() => document.documentElement.classList.contains('wr-locked'))
    await skipOpening(page)
    await expect
      .poll(() => page.locator('#rsvp').evaluate((e) => Math.abs(e.getBoundingClientRect().top)), {
        timeout: 10_000,
      })
      .toBeLessThan(60)
    await page.context().close()
  }, 60_000)

  it('counts down every second on the painted water', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.wr-hms').isVisible()).toBe(true)
    const first = await page.locator('.wr-cdS').innerText()
    await expect.poll(() => page.locator('.wr-cdS').innerText(), { timeout: 5_000 }).not.toBe(first)
    await page.context().close()
  }, 60_000)

  it('with less motion: no opening, nothing hidden, and the paintings are plain', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.wr-opening').count()).toBe(0)
    expect(await locked(page)).toBe(false)
    expect(await page.evaluate(() => document.documentElement.classList.contains('wr-move'))).toBe(false)
    for (const sel of [
      '.wr-cover .wr-names',
      '.wr-hosts',
      '.wr-portrait',
      '.wr-dawn',
      '.wr-storyText',
      '.wr-fn .wr-txt p',
      '.wr-venue',
      '.wr-dots i',
      '.wr-form',
      '.wr-album figure',
      '.wr-closeDate',
    ])
      expect(await opacity(page, sel)).toBe(1)
    // The pictures that are painted in with motion stand whole.
    expect(await grown(page, '.wr-fn .wr-prop img')).toBe(135)
    expect(await grown(page, '.wr-story .wr-sprig')).toBe(135)
    expect(await page.locator('.wr-lit, .wr-page canvas, .wr-petal').count()).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('shrinks very long names until the linen card, the cover and the closing hold them, with no sideways scroll', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({}, 'long-names.json')
    const open = page.locator('.wr-openNames')
    expect(await open.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
    expect(await open.evaluate((e) => e.getBoundingClientRect().height)).toBeLessThanOrEqual(152)
    await skipOpening(page)
    const names = page.locator('.wr-cover .wr-names')
    expect(await names.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
    expect(await names.evaluate((e) => e.getBoundingClientRect().height)).toBeLessThanOrEqual(172)
    // A long word in a function's name steps down until it fits, so it is never broken in two.
    expect(
      await page
        .locator('.wr-fn h3')
        .evaluateAll((list) => list.every((e) => e.scrollWidth <= e.clientWidth + 1)),
    ).toBe(true)
    expect(await sideways(page)).toBe(0)
    await page.context().close()
  }, 60_000)

  it('without JavaScript: no opening, and the names, the functions and the reply form are there', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ javaScriptEnabled: false })
    expect(await page.locator('.wr-opening').isVisible()).toBe(false)
    expect(await page.locator('.wr-cover .wr-names').isVisible()).toBe(true)
    expect(await page.locator('.wr-fn').count()).toBe(5)
    expect(await page.locator('form[data-rsvp] button[type=submit]').isVisible()).toBe(true)
    await page.context().close()
  }, 60_000)
})
