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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'peony-cake')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/peony-cake@1.0.0/assets'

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
/** The cake each function gets, in order: its kind and its picture. */
const cakes = (html: string) =>
  [...html.matchAll(/class="pk-fn pk-k-(\w+)"[^>]*><div class="pk-prop"><img src="[^"]*\/(\w+)\.webp"/g)].map(
    (m) => `${m[1]}:${m[2]}`,
  )
/** The big pieces of the page, from top to bottom. */
const pieces = (html: string) =>
  [
    ...html.matchAll(
      /<section class="pk-sec pk-(cover|count|story|functions|venues|dress|reply|photos|live|know|links|closing)\b/g,
    ),
  ].map((m) => m[1])

describe('Peony Cake (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, now?: Date) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...(now ? { now } : {}) })
  const html = draw(content)

  it('opens with the flower doors, the names and the owner’s film behind them', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain(`<div class="pk-scene pk-gate" aria-hidden="true"><img src="${ASSETS}/doors.webp"`)
    expect(html).toContain(
      '<span class="pk-names pk-openNames"><span>Priya</span> <span class="pk-amp">&amp;</span> <span>Rahul</span></span>',
    )
    expect(html).toContain('<span class="pk-tap">Tap to open</span>')
    expect(html).toContain('<button class="pk-skip" type="button" hidden>Skip</button>')
    expect(html).toContain('data-part="envelope"')
  })

  it('writes the hosts, the names, the invitation line, the date and the tagline on the cover', () => {
    expect(html).toContain(
      '<p class="pk-hosts" data-part="above-names">With the blessings of the Menon and Nair families</p>',
    )
    expect(html).toContain(
      '<h1 class="pk-names" data-part="names"><span>Priya</span> <span class="pk-amp">&amp;</span> <span>Rahul</span></h1>',
    )
    expect(html).toContain('<p class="pk-invite">invite you to their wedding</p>')
    expect(html).toContain('<p class="pk-date" data-part="date">Sunday, 14 February 2027</p>')
    expect(html).toContain('<p class="pk-tagline">Two families, one celebration</p>')
    const one = draw({ ...content, occasion: 'engagement', people: { primary: 'Anjali' } })
    expect(one).toContain('<h1 class="pk-names" data-part="names"><span>Anjali</span></h1>')
    expect(one).toContain('invites you to the engagement')
    expect(one).not.toContain('class="pk-hosts"')
  })

  it('hangs the cover photo in the gilt frame with flowers at its corners, and leaves the frame out without one', () => {
    expect(html).toMatch(/<div class="pk-portrait"><img class="pk-coverPhoto" src="[^"]+"/)
    expect(html).toContain(`<img class="pk-corner" src="${ASSETS}/spray.webp"`)
    expect(html).toContain(`<img class="pk-corner pk-r" src="${ASSETS}/spray2.webp"`)
    const bare = draw({ ...content, cover: {} })
    expect(bare).toContain('class="pk-sec pk-cover pk-no-photo"')
    expect(bare).not.toContain('class="pk-portrait"')
  })

  it('builds the cover cake from the kit’s four tiers and its blooms', () => {
    expect(html.match(/<div class="pk-t pk-t[1-4]">/g)).toHaveLength(4)
    expect(html.match(/<div class="pk-bl"/g)).toHaveLength(31)
    expect(html).toContain(
      '<div class="pk-bl" data-r="120" style="left:68%;top:15%;width:26%;transform:rotate(120deg)">',
    )
  })

  it('picks each function’s cake from its name, as the kit’s list does; any other name gets the wedding cake', () => {
    expect(cakes(html)).toEqual(['haldi:p1', 'mehendi:p2', 'sangeet:p3', 'wedding:p4', 'reception:p5'])
    expect(
      cakes(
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
      'haldi:p1',
      'mehendi:p2',
      'sangeet:p3',
      'reception:p5',
      'wedding:p4',
      'haldi:p1',
      'wedding:p4',
    ])
    expect(html).toContain(
      '<h3>Haldi</h3><p class="pk-day">Friday, 12 February</p><p class="pk-hour">9:00 am to 12:00 pm</p>',
    )
    // A long name steps down a size, as in the kit.
    expect(draw(named(content, ['Mehendi and Mangala Snanam']))).toContain('<h3 class="pk-long">')
  })

  it('lays one torn letter for each place, with its functions, directions and a calendar line for each', () => {
    const sheets = [...html.matchAll(/<article class="pk-sheet pk-venue">.*?<\/article>/gs)].map((m) => m[0])
    expect(sheets).toHaveLength(new Set(content.functions.map((f) => f.venueName)).size)
    const shared = draw({
      ...content,
      functions: content.functions.map((f, i) => ({
        ...f,
        venueName: i < 2 ? 'Menon Family Home' : 'The Lake Pavilion',
        notes: i < 2 ? 'Shoes off at the gate, please.' : undefined,
      })),
    })
    const two = [...shared.matchAll(/<article class="pk-sheet pk-venue">.*?<\/article>/gs)].map((m) => m[0])
    expect(two).toHaveLength(2)
    expect(two[0]).toContain('<h3 class="pk-long">Menon Family Home</h3><p class="pk-for">Haldi, Mehendi</p>')
    // The same note written on two functions is said once.
    expect(two[0]!.match(/class="pk-note"/g)).toHaveLength(1)
    expect(two[0]!.match(/>Get directions<\/a>/g)).toHaveLength(1)
    expect(two[0]!.match(/<span>Add to calendar<\/span>/g)).toHaveLength(2)
    expect(two[1]!.match(/<span>Add to calendar<\/span>/g)).toHaveLength(3)
    expect(two[0]).toContain('href="/_ics/evt_preview/fn_haldi0001.ics" download')
  })

  it('what to wear: only functions with a dress code, and the couple’s switch hides the sugared almonds', () => {
    const worn = draw({
      ...content,
      functions: content.functions.map((f, i) => ({
        ...f,
        dressCode: i === 0 ? 'Yellows and whites' : undefined,
      })),
    })
    expect(worn).toContain('<dt>Haldi</dt><dd>Yellows and whites</dd>')
    expect(worn.match(/<dt>/g)).toHaveLength(1)
    expect(worn).toContain('<div class="pk-dots" aria-hidden="true">')
    const hidden = draw(
      switched(
        {
          ...content,
          functions: content.functions.map((f) => ({ ...f, dressCode: 'Silks' })),
        },
        { dressColours: false },
      ),
    )
    expect(hidden).toContain('class="pk-dressList"')
    expect(hidden).not.toContain('class="pk-dots"')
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
    expect(mixed).not.toContain('<!--pk:')
    expect(mixed.indexOf('class="pk-made"')).toBeGreaterThan(mixed.indexOf('</main>'))
  })

  it('starts a new torn letter of the story at each blank line', () => {
    const story = draw({
      ...content,
      story: {
        heading: 'Our story',
        text: 'We met at a wedding.\n\nHe offered me jalebi.\n\n\nSix years later.',
      },
    })
    const text = story.match(/<div class="pk-storyText">(.*?)<\/div>/s)?.[1] ?? ''
    expect([...text.matchAll(/<p>([^<]+)<\/p>/g)].map((m) => m[1])).toEqual([
      'We met at a wedding.',
      'He offered me jalebi.',
      'Six years later.',
    ])
    expect(story).toContain('class="pk-sec pk-story pk-no-story-photo"')
    expect(story).toContain(`<img class="pk-bow" src="${ASSETS}/bow.webp"`)
  })

  it('shows the photos two by two and then one wide; a last one left alone is wide too', () => {
    const wide = [...html.matchAll(/<figure( class="pk-wide")?>/g)].map((m) => Boolean(m[1]))
    const n = content.album.photos.length
    expect(wide).toHaveLength(n)
    wide.forEach((w, i) => expect(w).toBe(i % 3 === 2 || (i % 3 === 0 && i === n - 1)))
    // None of the kit's sample photos of people is shipped, and neither are its own copies of GSAP.
    for (const name of Object.keys(bundle.assets)) {
      expect(name).not.toMatch(/photo-/)
      expect(name).not.toMatch(/gsap|ScrollTrigger/)
    }
  })

  it('keeps the reply form the renderer expects, in the kit’s words, with the wishes on their own letter', () => {
    expect(html).toContain('<form class="pk-sheet pk-form" data-rsvp')
    expect(html).toContain('<h2>Will you come?</h2>')
    expect(html).toContain('name="fn-fn_haldi0001" value="coming" data-fn="fn_haldi0001"')
    expect(html).toContain('data-when-coming')
    expect(html).toContain('data-stepper')
    expect(html).toContain('data-turnstile')
    expect(html).toContain('data-rsvp-status')
    expect(html).toContain('<button class="pk-btn pk-send" type="submit">Send reply</button>')
    const reply = html.match(/<section class="pk-sec pk-reply".*?<\/section>\s*<section/s)?.[0] ?? html
    expect(html).toMatch(/<div class="pk-sheet pk-wishbox"><section id="lme-wishes"/)
    expect(reply).toContain('pk-thanks')
    // Wishes without a reply still lie on the velvet.
    const only = draw(ordered(content, ['cover', 'functions', 'footer']))
    if (only.includes('lme-wishes'))
      expect(only).toContain('<section class="pk-sec pk-reply pk-only-wishes">')
  })

  it('counts down to the day under the lace, and the countdown is gone after it', () => {
    expect(html).toMatch(/class="pk-sec pk-count" id="countdown"[^>]*data-pk-clock="[^"]+"/)
    expect(html).toContain(`<img class="pk-icing" src="${ASSETS}/lace.webp"`)
    expect(html).toContain('<h2>Until we say yes</h2>')
    expect(draw({ ...content, occasion: 'engagement' })).toContain('<h2>Until the rings</h2>')
    expect(draw({ ...content, occasion: 'anniversary' })).toContain('<h2>Until we celebrate</h2>')
    expect(draw(content, new Date('2027-03-01T06:00:00Z'))).not.toContain('id="countdown"')
  })

  it('ends by candlelight with the names and the date, and leaves the kit’s closing line out', () => {
    const closing = html.match(/<section class="pk-sec pk-closing".*?<\/section>/s)?.[0] ?? ''
    expect(closing).toContain('<div class="pk-flames" aria-hidden="true"><i></i><i></i><i></i><i></i></div>')
    expect(closing).toContain('<h2 class="pk-names pk-closeNames"><span>Priya</span>')
    expect(closing).toContain('<p class="pk-date pk-closeDate">Sunday, 14 February 2027</p>')
    expect(closing).not.toContain('pk-tagline')
  })

  it('uses the kit’s letters for the couple’s two font choices', () => {
    expect(html).not.toMatch(/<html[^>]*data-pk-fonts/)
    expect(draw({ ...content, look: { ...content.look, fonts: 'easy' } })).toContain(
      'data-pk-fonts="elders" style=',
    )
    expect(draw({ ...content, look: { ...content.look, fonts: 'modern' } })).toContain(
      'data-pk-fonts="modern" style=',
    )
  })

  it('leaves the opening out of the couple’s preview', () => {
    const preview = renderLocal(bundle, content, { origin: 'http://localhost', preview: 'page' })
    expect(preview).not.toContain('class="pk-opening"')
    expect(preview).toContain('class="pk-sec pk-cover"')
  })

  it('escapes the couple’s words everywhere, marks included', () => {
    const sly = draw({
      ...content,
      people: { primary: '<!--pk:bye-->', secondary: '<b>x</b>' },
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
const locked = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('pk-locked'))
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const opacity = (page: Page, sel: string) =>
  page
    .locator(sel)
    .first()
    .evaluate((e) => parseFloat(getComputedStyle(e).opacity))
async function skipOpening(page: Page) {
  await page.locator('.pk-openCard').click()
  await page.locator('.pk-skip').click()
  await page.waitForSelector('.pk-opening', { state: 'detached' })
}

describe('Peony Cake in a browser', () => {
  it('waits at the flower doors, plays the film on the tap, then clears to the cover and writes the names', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('pk-locked'))
    expect(await page.locator('.pk-openNames').innerText()).toContain('Priya')
    expect(await page.locator('.pk-openNames').evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
    // The film waits unseen behind the picture of the doors.
    expect(await opacity(page, '.pk-film')).toBe(0)
    const started = Date.now()
    await page.locator('.pk-openCard').click()
    expect(await page.locator('.pk-skip').isVisible()).toBe(true)
    await expect.poll(() => opacity(page, '.pk-film'), { timeout: 10_000 }).toBe(1)
    await page.waitForFunction(() => !document.documentElement.classList.contains('pk-locked'), null, {
      timeout: 30_000,
    })
    // The kit plays 4.35 s of film before the page is handed over, then fades for 1.7 s.
    const handed = Date.now() - started
    expect(handed).toBeGreaterThan(4_300)
    await page.waitForSelector('.pk-opening', { state: 'detached', timeout: 30_000 })
    expect(Date.now() - started).toBeGreaterThan(handed + 1_000)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    await page.waitForFunction(
      () => document.querySelector('.pk-cover .pk-names')?.classList.contains('pk-done'),
      null,
      { timeout: 15_000 },
    )
    await expect.poll(() => opacity(page, '.pk-cover .pk-portrait'), { timeout: 10_000 }).toBe(1)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('Skip ends the film at once', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone()
    await page.locator('.pk-openCard').click()
    await page.locator('.pk-skip').click()
    await page.waitForSelector('.pk-opening', { state: 'detached', timeout: 5_000 })
    expect(await locked(page)).toBe(false)
    await page.context().close()
  }, 60_000)

  it('a film that cannot start: the camera moves through the picture of the doors into the light instead', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({}, SAMPLE, async (p) => {
      await p.route('**/opening.mp4', (route) => route.abort())
    })
    const started = Date.now()
    await page.locator('.pk-openCard').click()
    // The doors grow towards the guest and the golden light opens.
    await expect
      .poll(() => page.locator('.pk-gate').evaluate((e) => e.getBoundingClientRect().width), {
        timeout: 10_000,
      })
      .toBeGreaterThan(600)
    await expect.poll(() => opacity(page, '.pk-glow'), { timeout: 10_000 }).toBeGreaterThan(0.5)
    await page.waitForSelector('.pk-opening', { state: 'detached', timeout: 20_000 })
    // 2.9 s of camera, then 1.6 s of fade, as in the kit.
    expect(Date.now() - started).toBeGreaterThan(4_000)
    expect(await locked(page)).toBe(false)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('the painted flowers sway on a WebGL canvas, and without WebGL the plain picture shows', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    const gl = await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2')))
    await skipOpening(page)
    if (gl) {
      expect(await page.locator('.pk-paint.pk-lit canvas').count()).toBe(1)
      // The canvas is painted once the scene lights up: its middle is no longer empty.
      await expect
        .poll(
          () =>
            page.locator('.pk-paint canvas').evaluate((c: HTMLCanvasElement) => {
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
    expect(await plain.page.locator('.pk-lit').count()).toBe(0)
    expect(await plain.page.locator('.pk-paint canvas').count()).toBe(0)
    await expect.poll(() => opacity(plain.page, '.pk-paint'), { timeout: 10_000 }).toBe(1)
    expect(await plain.page.locator('.pk-paint img').evaluate((e) => getComputedStyle(e).visibility)).toBe(
      'visible',
    )
    expect(plain.errors).toEqual([])
    await plain.page.context().close()
  }, 90_000)

  it('stacks the cake tier by tier as the guest scrolls, then opens the flowers down its side', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    expect(await opacity(page, '.pk-t4')).toBe(0)
    // Not yet there (a slow machine may have started it by a hair).
    expect(await opacity(page, '.pk-t1')).toBeLessThan(0.2)
    // Part of the way: the lowest tier has landed, the top one has not.
    await page.evaluate(() => {
      const box = document.querySelector('.pk-cakebox')!.getBoundingClientRect()
      window.scrollTo(0, box.top + window.scrollY - window.innerHeight * 0.82 + box.height * 0.3)
    })
    await expect.poll(() => opacity(page, '.pk-t4'), { timeout: 10_000 }).toBe(1)
    // Not yet there (a slow machine may have started it by a hair).
    expect(await opacity(page, '.pk-t1')).toBeLessThan(0.2)
    await page.evaluate(() => {
      const box = document.querySelector('.pk-cakebox')!.getBoundingClientRect()
      window.scrollTo(0, box.bottom + window.scrollY - window.innerHeight * 0.9)
    })
    await expect.poll(() => opacity(page, '.pk-t1'), { timeout: 10_000 }).toBe(1)
    const bloom = () =>
      page
        .locator('.pk-bl')
        .last()
        .evaluate((e) => e.getBoundingClientRect().width)
    await expect.poll(bloom, { timeout: 10_000 }).toBeGreaterThan(30)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('once the reply is saved the letter dissolves into petals, and the kit’s card takes the form’s place', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    await page.route('**/_rsvp', (route) =>
      route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) }),
    )
    await page.evaluate(() => {
      const el = document.querySelector('#rsvp')!
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY })
    })
    await page.locator('#pk-name').fill('Asha')
    const coming = page.locator('.pk-pick input[value="coming"]')
    // Chosen directly: a tap on these small radios can land beside them while the page is still moving.
    await coming.evaluateAll((radios) =>
      radios.forEach((r) => {
        ;(r as HTMLInputElement).checked = true
        r.dispatchEvent(new Event('input', { bubbles: true }))
        r.dispatchEvent(new Event('change', { bubbles: true }))
      }),
    )
    await page.getByRole('button', { name: 'Send reply' }).click()
    // The kit's 34 petals burst from the letter.
    await expect.poll(() => page.locator('.pk-reply .pk-petal').count(), { timeout: 15_000 }).toBe(34)
    await page.waitForSelector('.pk-thanks:not([hidden])', { timeout: 15_000 })
    expect(await page.locator('.pk-thanksHead').textContent()).toBe('See you there')
    expect(await page.locator('.pk-thanksText').textContent()).toBe('Thank you, Asha. Your reply is in.')
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    // Every petal falls and is cleared away.
    await expect.poll(() => page.locator('.pk-reply .pk-petal').count(), { timeout: 10_000 }).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('a link that ends in #rsvp goes to the reply once the opening is over', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({}, SAMPLE + '#rsvp')
    expect(await locked(page)).toBe(true)
    await skipOpening(page)
    await expect
      .poll(() => page.locator('#rsvp').evaluate((e) => Math.abs(e.getBoundingClientRect().top)), {
        timeout: 10_000,
      })
      .toBeLessThan(60)
    await page.context().close()
  }, 60_000)

  it('counts down every second on the lace doily', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.pk-hms').isVisible()).toBe(true)
    const first = await page.locator('.pk-cdS').innerText()
    await expect.poll(() => page.locator('.pk-cdS').innerText(), { timeout: 5_000 }).not.toBe(first)
    await page.context().close()
  }, 60_000)

  it('with less motion: no opening, nothing hidden, the cake stands whole and the pictures are plain', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.pk-opening').count()).toBe(0)
    expect(await locked(page)).toBe(false)
    expect(await page.evaluate(() => document.documentElement.classList.contains('pk-move'))).toBe(false)
    for (const sel of [
      '.pk-cover .pk-names',
      '.pk-hosts',
      '.pk-portrait',
      '.pk-t1',
      '.pk-fn .pk-txt',
      '.pk-venue',
      '.pk-form',
      '.pk-album figure',
    ])
      expect(await opacity(page, sel)).toBe(1)
    expect(await page.locator('.pk-lit, .pk-page canvas, .pk-petal').count()).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('shrinks very long names until the doors, the cover and the closing hold them, with no sideways scroll', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({}, 'long-names.json')
    const open = page.locator('.pk-openNames')
    expect(await open.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
    expect(await open.evaluate((e) => e.getBoundingClientRect().height)).toBeLessThanOrEqual(152)
    await skipOpening(page)
    const names = page.locator('.pk-cover .pk-names')
    expect(await names.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
    expect(await names.evaluate((e) => e.getBoundingClientRect().height)).toBeLessThanOrEqual(172)
    expect(await sideways(page)).toBe(0)
    await page.context().close()
  }, 60_000)

  it('without JavaScript: no opening, and the names, the functions and the reply form are there', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ javaScriptEnabled: false })
    expect(await page.locator('.pk-opening').isVisible()).toBe(false)
    expect(await page.locator('.pk-cover .pk-names').isVisible()).toBe(true)
    expect(await page.locator('.pk-fn').count()).toBe(5)
    expect(await page.locator('form[data-rsvp] button[type=submit]').isVisible()).toBe(true)
    await page.context().close()
  }, 60_000)
})
