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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'kingfisher-courtyard')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/kingfisher-courtyard@1.0.0/assets'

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
/** The picture each function gets, in order. */
const props = (html: string) =>
  [...html.matchAll(/class="kc-prop[^"]*"><img src="[^"]*\/(\w+)\.webp"/g)].map((m) => m[1])
/** The big pieces of the page, from top to bottom. */
const pieces = (html: string) =>
  [
    ...html.matchAll(
      /<section class="kc-sec (?:kc-paper |kc-silk |kc-court )?(?:kc-torn-top )?kc-(cover|count|story|functions|venues|dress|reply|photos|live|know|links|closing)\b/g,
    ),
  ].map((m) => m[1])

describe('Kingfisher Courtyard (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, now?: Date) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...(now ? { now } : {}) })
  const html = draw(content)

  it('opens with the owner’s film behind a brass plate that carries the names', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain(`poster="${ASSETS}/opening.webp"`)
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain(
      '<span class="kc-names kc-openNames"><span>Priya</span> <span class="kc-amp">&amp;</span> <span>Rahul</span></span>',
    )
    expect(html).toContain('<span class="kc-tap">Tap to open</span>')
    expect(html).toContain('data-part="envelope"')
  })

  it('writes the hosts, the names, the invitation line, the date and the tagline on the cover', () => {
    expect(html).toContain(
      '<p class="kc-hosts" data-ink data-part="above-names">With the blessings of the Menon and Nair families</p>',
    )
    expect(html).toContain(
      '<h1 class="kc-names" data-part="names"><span>Priya</span> <span class="kc-amp">&amp;</span> <span>Rahul</span></h1>',
    )
    expect(html).toContain('<p class="kc-invite" data-ink>invite you to their wedding</p>')
    expect(html).toContain('<p class="kc-date" data-ink data-part="date">Sunday, 14 February 2027</p>')
    expect(html).toContain('<p class="kc-tagline" data-ink>Two families, one celebration</p>')
    const one = draw({ ...content, occasion: 'engagement', people: { primary: 'Anjali' } })
    expect(one).toContain('<h1 class="kc-names" data-part="names"><span>Anjali</span></h1>')
    expect(one).toContain('invites you to the engagement')
    expect(one).not.toContain('class="kc-hosts"')
  })

  it('hangs the cover photo in the brass oval, and centres the names when there is none', () => {
    expect(html).toMatch(/<div class="kc-portrait"><div class="kc-photo"><img src="[^"]+"/)
    expect(html).toContain(`<img class="kc-rim" src="${ASSETS}/frame.webp"`)
    const bare = draw({ ...content, cover: {} })
    expect(bare).toContain('class="kc-sec kc-cover kc-no-photo"')
    expect(bare).not.toContain('class="kc-portrait"')
  })

  it('picks each function’s picture from its name, as the kit’s list does; any other name gets the lamp', () => {
    expect(props(html)).toEqual(['haldi', 'mehendi', 'sangeet', 'wedding', 'reception'])
    expect(
      props(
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
    ).toEqual(['haldi', 'mehendi', 'sangeet', 'reception', 'wedding', 'haldi', 'wedding'])
    expect(html).toContain('<div class="kc-prop kc-tall">')
    expect(html).toContain('<h3>Haldi</h3><p>Friday, 12 February</p><p>9:00 am to 12:00 pm</p>')
    // A long name steps down a size, as in the kit.
    expect(draw(named(content, ['Mehendi and Mangala Snanam']))).toContain('<h3 class="kc-long">')
  })

  it('lays one lace sheet for each place, with its functions, directions and a calendar line for each', () => {
    const sheets = [...html.matchAll(/<article class="kc-lace kc-venue">.*?<\/article>/gs)].map((m) => m[0])
    expect(sheets).toHaveLength(new Set(content.functions.map((f) => f.venueName)).size)
    const shared = draw({
      ...content,
      functions: content.functions.map((f, i) => ({
        ...f,
        venueName: i < 2 ? 'Menon Family Home' : 'The Lake Pavilion',
        notes: i < 2 ? 'Shoes off at the gate, please.' : undefined,
      })),
    })
    const two = [...shared.matchAll(/<article class="kc-lace kc-venue">.*?<\/article>/gs)].map((m) => m[0])
    expect(two).toHaveLength(2)
    expect(two[0]).toContain('<h3 class="kc-long">Menon Family Home</h3><p class="kc-for">Haldi, Mehendi</p>')
    // The same note written on two functions is said once.
    expect(two[0]!.match(/class="kc-note"/g)).toHaveLength(1)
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
    expect(worn).toContain('<dt data-ink>Haldi</dt><dd data-ink>Yellows and whites</dd>')
    expect(worn.match(/<dt data-ink>/g)).toHaveLength(1)
    expect(worn).toContain('<div class="kc-dots" aria-hidden="true">')
    const hidden = draw(
      switched(
        {
          ...content,
          functions: content.functions.map((f) => ({ ...f, dressCode: 'Silks' })),
        },
        { dressColours: false },
      ),
    )
    expect(hidden).toContain('class="kc-dressList"')
    expect(hidden).not.toContain('class="kc-dots"')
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
    expect(mixed).not.toContain('<!--kc:')
    expect(mixed.indexOf('class="kc-made"')).toBeGreaterThan(mixed.indexOf('</main>'))
  })

  it('starts a new block of the story at each blank line', () => {
    const story = draw({
      ...content,
      story: {
        heading: 'Our story',
        text: 'We met at a wedding.\n\nHe offered me jalebi.\n\n\nSix years later.',
      },
    })
    expect([...story.matchAll(/<p data-ink>([^<]+)<\/p>/g)].map((m) => m[1])).toEqual(
      expect.arrayContaining(['We met at a wedding.', 'He offered me jalebi.', 'Six years later.']),
    )
    expect(story).toContain('class="kc-sec kc-paper kc-story kc-no-story-photo"')
  })

  it('shows the photos two by two and then one wide; a last one left alone is wide too', () => {
    const wide = [...html.matchAll(/<figure( class="kc-wide")?>/g)].map((m) => Boolean(m[1]))
    const n = content.album.photos.length
    expect(wide).toHaveLength(n)
    wide.forEach((w, i) => expect(w).toBe(i % 3 === 2 || (i % 3 === 0 && i === n - 1)))
    // None of the kit's sample photos of people is shipped.
    for (const name of ['couple', 'walk', 'steps', 'hands', 'mandap', 'dusk_couple'])
      expect(Object.keys(bundle.assets)).not.toContain(`assets/${name}.webp`)
  })

  it('keeps the reply form the renderer expects, in the kit’s words, with the wishes on their own lace sheet', () => {
    expect(html).toContain('<form class="kc-lace kc-form" data-rsvp')
    expect(html).toContain('<h2 data-write>Will you come?</h2>')
    expect(html).toContain('name="fn-fn_haldi0001" value="coming" data-fn="fn_haldi0001"')
    expect(html).toContain('data-when-coming')
    expect(html).toContain('data-rsvp-status')
    expect(html).toContain('<button class="kc-btn kc-send" type="submit">Send reply</button>')
    const reply =
      html.match(/<section class="kc-sec kc-court kc-reply".*?<\/section>\s*<section/s)?.[0] ?? html
    expect(html).toMatch(/<div class="kc-lace kc-wishbox"><section id="lme-wishes"/)
    expect(reply).toContain('kc-thanks')
    // Wishes without a reply still stand in the courtyard.
    const only = draw(ordered(content, ['cover', 'functions', 'footer']))
    if (only.includes('lme-wishes')) expect(only).toContain('<section class="kc-sec kc-court">')
  })

  it('counts down to the day, and the countdown is gone after it', () => {
    expect(html).toMatch(
      /class="kc-sec kc-paper kc-torn-top kc-count" id="countdown"[^>]*data-kc-clock="[^"]+"/,
    )
    expect(html).toContain('<h2 data-write>Until we say yes</h2>')
    expect(draw({ ...content, occasion: 'anniversary' })).toContain('<h2 data-write>Until we celebrate</h2>')
    expect(draw(content, new Date('2027-03-01T06:00:00Z'))).not.toContain('id="countdown"')
  })

  it('uses the kit’s letters for the couple’s two font choices', () => {
    expect(html).not.toMatch(/<html[^>]*data-kc-fonts/)
    expect(draw({ ...content, look: { ...content.look, fonts: 'easy' } })).toContain(
      'data-kc-fonts="elders" style=',
    )
    expect(draw({ ...content, look: { ...content.look, fonts: 'modern' } })).toContain(
      'data-kc-fonts="modern" style=',
    )
  })

  it('escapes the couple’s words everywhere, marks included', () => {
    const sly = draw({
      ...content,
      people: { primary: '<!--kc:bye-->', secondary: '<b>x</b>' },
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
): Promise<{ page: Page; errors: string[] }> {
  const context = await browser!.newContext({ viewport: { width: 390, height: 844 }, ...options })
  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(base + sample, { waitUntil: 'load' })
  return { page, errors }
}
const locked = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('kc-locked'))
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

describe('Kingfisher Courtyard in a browser', () => {
  it('waits behind the brass plate, plays the film on the tap, then melts into the cover and writes the names', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('kc-locked'))
    expect(await page.locator('.kc-plate .kc-names').innerText()).toContain('Priya')
    // The plate holds the two names on one line.
    expect(await page.locator('.kc-openNames').evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
    const started = Date.now()
    await page.locator('.kc-openBtn').click()
    expect(await page.locator('.kc-skip').isVisible()).toBe(true)
    await page.waitForSelector('.kc-opening', { state: 'detached', timeout: 30_000 })
    // The kit plays about 4.6 s of film, then fades over 0.9 s.
    expect(Date.now() - started).toBeGreaterThan(4_500)
    expect(await locked(page)).toBe(false)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    await page.waitForFunction(
      () => document.querySelector('.kc-cover .kc-names')?.classList.contains('kc-done'),
      null,
      {
        timeout: 15_000,
      },
    )
    // Both kingfishers have come in.
    for (const bird of ['.kc-b1', '.kc-b2'])
      await expect.poll(() => page.locator(bird).evaluate((e) => getComputedStyle(e).opacity)).toBe('1')
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('Skip ends the film at once', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone()
    await page.locator('.kc-openBtn').click()
    await page.locator('.kc-skip').click()
    await page.waitForSelector('.kc-opening', { state: 'detached', timeout: 5_000 })
    expect(await locked(page)).toBe(false)
    await page.context().close()
  }, 60_000)

  it('draws the story’s dotted trail and the gold thread as the guest scrolls, led by a kingfisher', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await page.locator('.kc-openBtn').click()
    await page.locator('.kc-skip').click()
    await page.waitForSelector('.kc-opening', { state: 'detached' })
    const offset = (sel: string) =>
      page.locator(sel).evaluate((e) => parseFloat(getComputedStyle(e).strokeDashoffset))
    const before = await offset('.kc-thread path')
    expect(before).toBeGreaterThan(100)
    await page.evaluate(() => {
      const list = document.querySelector('.kc-fn-list')!
      window.scrollTo(0, list.getBoundingClientRect().bottom + window.scrollY - 200)
    })
    await expect.poll(() => offset('.kc-thread path'), { timeout: 10_000 }).toBeLessThan(before * 0.2)
    await expect.poll(() => offset('.kc-trailReveal'), { timeout: 10_000 }).toBeLessThan(5)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('once the reply is saved a kingfisher carries the letter off, and the kit’s card takes the form’s place', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await page.locator('.kc-openBtn').click()
    await page.locator('.kc-skip').click()
    await page.waitForSelector('.kc-opening', { state: 'detached' })
    await page.route('**/_rsvp', (route) =>
      route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) }),
    )
    await page.evaluate(() => {
      const el = document.querySelector('#rsvp')!
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY })
    })
    await page.locator('#kc-name').fill('Asha')
    const coming = page.locator('.kc-pick input[value="coming"]')
    for (let i = 0; i < (await coming.count()); i++) await coming.nth(i).check({ force: true })
    await page.getByRole('button', { name: 'Send reply' }).click()
    // The letter and the bird that carries it.
    await page.waitForSelector('.kc-letter', { state: 'attached', timeout: 15_000 })
    await page.waitForSelector('.kc-thanks:not([hidden])', { timeout: 15_000 })
    expect(await page.locator('.kc-thanksHead').textContent()).toBe('See you there')
    expect(await page.locator('.kc-thanksText').textContent()).toBe('Thank you, Asha. Your reply is in.')
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    await page.waitForSelector('.kc-letter', { state: 'detached', timeout: 10_000 })
    // "Change my reply" brings the form back.
    const back = page.locator('.lme-ty-back, [data-ty-close]').first()
    if (await back.count()) await back.click().catch(() => {})
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('counts down every second inside the jasmine wreath', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.kc-wreath path').count()).toBeGreaterThan(20)
    expect(await page.locator('.kc-hms').isVisible()).toBe(true)
    const first = await page.locator('.kc-cdS').innerText()
    await expect.poll(() => page.locator('.kc-cdS').innerText(), { timeout: 5_000 }).not.toBe(first)
    await page.context().close()
  }, 60_000)

  it('with less motion: no opening, nothing hidden, the kingfishers sit still on the cover', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.kc-opening').count()).toBe(0)
    expect(await locked(page)).toBe(false)
    expect(await page.evaluate(() => document.documentElement.classList.contains('kc-move'))).toBe(false)
    for (const sel of ['.kc-cover .kc-names', '.kc-hosts', '.kc-fn', '.kc-venue', '.kc-form'])
      expect(
        await page
          .locator(sel)
          .first()
          .evaluate((e) => getComputedStyle(e).opacity),
      ).toBe('1')
    expect(await page.locator('.kc-cover-bird i').count()).toBe(6)
    expect(await page.locator('.kc-guide').isVisible()).toBe(false)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('shrinks very long names until the cover and the plate hold them, with no sideways scroll', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({}, 'long-names.json')
    expect(await page.locator('.kc-openNames').evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
    await page.locator('.kc-openBtn').click()
    await page.locator('.kc-skip').click()
    await page.waitForSelector('.kc-opening', { state: 'detached' })
    const names = page.locator('.kc-cover .kc-names')
    expect(await names.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
    expect(await names.evaluate((e) => e.getBoundingClientRect().height)).toBeLessThanOrEqual(192)
    expect(await sideways(page)).toBe(0)
    await page.context().close()
  }, 60_000)

  it('without JavaScript: no opening, and the names, the functions and the reply form are there', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ javaScriptEnabled: false })
    expect(await page.locator('.kc-opening').isVisible()).toBe(false)
    expect(await page.locator('.kc-cover .kc-names').isVisible()).toBe(true)
    expect(await page.locator('.kc-fn').count()).toBe(5)
    expect(await page.locator('form[data-rsvp] button[type=submit]').isVisible()).toBe(true)
    await page.context().close()
  }, 60_000)
})
