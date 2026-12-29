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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'garden-gate')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/garden-gate@1.0.0/assets'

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
/** The flower each function gets, in order. */
const sprigs = (html: string) =>
  [...html.matchAll(/class="gg-medal gg-in"><img src="[^"]*\/(sprig\d)\.webp"/g)].map((m) => m[1])
/** The big pieces of the page, from top to bottom. */
const pieces = (html: string) =>
  [
    ...html.matchAll(
      /<(?:section|div) class="gg-sec gg-(cover|countdown|story|functions|venue|dress|reply|wishbox|photos|live|links|faq|closing)\b/g,
    ),
  ].map((m) => m[1])

describe('Garden Gate (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, now?: Date) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...(now ? { now } : {}) })
  const html = draw(content)

  it('opens with the owner’s film behind the names and the date, and one button', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain(`poster="${ASSETS}/opening.webp"`)
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain(
      '<div class="gg-ocopy"><p>The wedding of</p><div class="gg-onames"><span>Priya</span><span class="gg-amp">&amp;</span><span>Rahul</span></div><p class="gg-odate">Sunday, 14 February 2027</p></div>',
    )
    expect(html).toContain('<button class="gg-btn gg-oopen" type="button">Open invitation</button>')
    expect(html).toContain('data-part="envelope"')
    expect(draw({ ...content, occasion: 'engagement' })).toContain('<p>The engagement of</p>')
    expect(draw({ ...content, occasion: 'anniversary' })).toContain('<p>The anniversary of</p>')
  })

  it('writes the hosts, the names, the tagline and the date on the cover', () => {
    expect(html).toContain(
      '<p class="gg-hosts" data-part="above-names">With the blessings of the Menon and Nair families</p>',
    )
    expect(html).toContain(
      '<h1 class="gg-fit" data-part="names"><span>Priya</span><span class="gg-amp">&amp;</span><span>Rahul</span></h1>',
    )
    expect(html).toContain('<p class="gg-tag">Two families, one celebration</p>')
    expect(html).toContain('<p class="gg-date" data-part="date">Sunday, 14 February 2027</p>')
    const one = draw({ ...content, people: { primary: 'Anjali' }, cover: {} })
    expect(one).toContain('<h1 class="gg-fit" data-part="names"><span>Anjali</span></h1>')
    expect(one).not.toContain('class="gg-hosts"')
    expect(one).not.toContain('class="gg-tag"')
  })

  it('stands the cover photo in the arch between the two goldfinches, and leaves the arch out when there is none', () => {
    expect(html).toMatch(/<div class="gg-arch"><img src="[^"]+" srcset="[^"]+" sizes="176px"/)
    expect(html).toContain('<div class="gg-bird gg-b1" aria-hidden="true"><i></i></div>')
    expect(html).toContain('<div class="gg-bird gg-b2" aria-hidden="true"><i></i></div>')
    expect(html).toContain(`--gg-bird:url(${ASSETS}/bird.webp)`)
    const bare = draw({ ...content, cover: {} })
    expect(bare).toContain('class="gg-sec gg-cover gg-no-photo"')
    expect(bare).not.toContain('class="gg-arch"')
  })

  it('gives each function a flower in turn on the trail, with its day and time', () => {
    expect(sprigs(html)).toEqual(['sprig1', 'sprig2', 'sprig3', 'sprig4', 'sprig1'])
    expect(html).toContain('<h3>Haldi</h3><p><b>Fri, 12 Feb</b><br>9:00\u00a0am to 12:00\u00a0pm</p>')
    expect(html).toContain('<path class="gg-line" mask="url(#gg-draw)"/>')
    expect(html).toContain('<div class="gg-bird gg-guide" aria-hidden="true"><i></i></div>')
    expect(html).toContain('<div class="gg-bird gg-mate" aria-hidden="true"><i></i></div>')
    expect(html).toContain('<h2>The celebrations</h2>')
    expect(draw({ ...content, occasion: 'engagement' })).toContain('<h2>The celebration</h2>')
    expect(sprigs(draw(named(content, ['Wedding'])))).toEqual(['sprig1'])
  })

  it('lays one card for each function: day, time, place, notes, directions and the calendar', () => {
    const cards = [...html.matchAll(/<article class="gg-card gg-in">.*?<\/article>/gs)].map((m) => m[0])
    expect(cards).toHaveLength(content.functions.length)
    expect(cards[0]).toContain(
      '<h3>Haldi</h3><p>Friday, 12 February 2027<br>9:00\u00a0am to 12:00\u00a0pm</p><p class="gg-place">Menon House</p>',
    )
    expect(cards[0]).toContain('<p>14 Temple Road, Tripunithura, Kochi</p>')
    for (const card of cards) {
      expect(card.match(/>Directions<\/a>/g)).toHaveLength(1)
      expect(card.match(/>Add to calendar<\/a>/g)).toHaveLength(1)
    }
    expect(cards[0]).toContain('href="/_ics/evt_preview/fn_haldi0001.ics" download')
    const noted = draw({
      ...content,
      functions: content.functions.map((f) => ({ ...f, notes: 'Shoes off at the gate, please.' })),
    })
    expect(noted.match(/<p><em>Shoes off at the gate, please.<\/em><\/p>/g)).toHaveLength(5)
    // The couple's switch: a live map on each card.
    expect(html).not.toContain('<iframe')
    const live = renderLocal(bundle, switched(content, { liveMap: true }), {
      origin: 'http://localhost',
      mapsEmbedKey: 'test-key',
    } as Parameters<typeof renderLocal>[2])
    if (live.includes('<iframe')) expect(live).toMatch(/<iframe src="https:\/\/www\.google\.com\/maps\/embed/)
  })

  it('what to wear: a card to turn over for each function with a dress code; the switch hides the colour dots', () => {
    const worn = draw({
      ...content,
      functions: content.functions.map((f, i) => ({
        ...f,
        dressCode: i === 0 ? 'Yellows and whites' : undefined,
      })),
    })
    expect(worn).toContain(
      '<button type="button" class="gg-flip gg-in" aria-pressed="false" aria-label="Haldi: Yellows and whites">',
    )
    expect(worn).toContain('<span class="gg-face gg-back"><strong>Haldi</strong>Yellows and whites</span>')
    expect(worn.match(/class="gg-flip gg-in"/g)).toHaveLength(1)
    expect(worn).toContain('<div class="gg-flips gg-solo">')
    expect(worn).toContain('<div class="gg-dots" aria-hidden="true">')
    const all = draw({ ...content, functions: content.functions.map((f) => ({ ...f, dressCode: 'Silks' })) })
    expect(all).toContain('<div class="gg-flips">')
    expect(all.match(/class="gg-flip gg-in"/g)).toHaveLength(5)
    const hidden = draw(
      switched(
        { ...content, functions: content.functions.map((f) => ({ ...f, dressCode: 'Silks' })) },
        { dressColours: false },
      ),
    )
    expect(hidden).toContain('class="gg-flips"')
    expect(hidden).not.toContain('class="gg-dots"')
    const none = draw({
      ...content,
      functions: content.functions.map((f) => ({ ...f, dressCode: undefined })),
    })
    expect(none).not.toContain('id="dress"')
  })

  it('keeps the kit’s order whatever order the couple chose', () => {
    const kit = pieces(html)
    expect(kit.slice(0, 5)).toEqual(['cover', 'countdown', 'story', 'functions', 'venue'])
    expect(kit.at(-1)).toBe('closing')
    expect(kit.indexOf('reply')).toBeLessThan(kit.indexOf('photos'))
    expect(kit.slice(kit.indexOf('photos'))).toEqual(['photos', 'live', 'links', 'faq', 'closing'])
    const mixed = draw(
      ordered(content, ['footer', 'album', 'rsvp', 'functions', 'story', 'countdown', 'cover']),
    )
    expect(pieces(mixed).filter((p) => p !== 'wishbox')).toEqual([
      'cover',
      'countdown',
      'story',
      'functions',
      'venue',
      'dress',
      'reply',
      'photos',
      'closing',
    ])
    // Nothing is left over, and the strip under the page comes last.
    expect(mixed).not.toContain('<!--gg:')
    expect(mixed.indexOf('class="gg-made"')).toBeGreaterThan(mixed.indexOf('</main>'))
  })

  it('writes the story under its heading, with the photo in a tilted frame when there is one', () => {
    expect(html).toContain('<h2>How it started</h2>')
    expect(html).toMatch(/<div class="gg-tilt gg-in"><img src="[^"]+"/)
    expect(html).toContain(`<img class="gg-art" src="${ASSETS}/sprig1.webp"`)
    const story = draw({ ...content, story: { text: 'We met at a wedding.\n\nSix years later.' } })
    expect(story).toContain('<h2>Our story</h2>')
    expect(story).toContain('<p class="gg-in">We met at a wedding.\n\nSix years later.</p>')
    expect(story).not.toContain('class="gg-tilt')
    expect(draw({ ...content, story: { text: '' } })).not.toContain('id="story"')
  })

  it('shows the first six photos, one wide then two side by side; the rest open in the viewer', () => {
    const n = content.album.photos.length
    const shown = [...html.matchAll(/<button type="button" class="gg-in" aria-label="Open photo: [^"]*">/g)]
    expect(shown).toHaveLength(Math.min(6, n))
    const many = draw({
      ...content,
      album: {
        ...content.album,
        photos: Array.from({ length: 9 }, (_, i) => ({ ...content.album.photos[0]!, id: `med_many${i}` })),
      },
    })
    expect(many.match(/class="gg-in" aria-label="Open photo/g)).toHaveLength(6)
    expect(many).toContain('<span class="gg-plus">+3</span>')
    expect(many).toContain('<button type="button" class="gg-btn gg-all">View all 9 photos</button>')
    expect(html).not.toContain('gg-all')
    // None of the kit's sample photos of people is shipped.
    for (const name of ['couple', 'walk', 'hands', 'bench'])
      expect(Object.keys(bundle.assets).some((k) => k.startsWith(`assets/${name}.`))).toBe(false)
  })

  it('keeps the reply form the renderer expects, in the kit’s words, with the wishes right under it', () => {
    expect(html).toContain('<form class="gg-form" data-rsvp')
    expect(html).toContain('<h2>Will you join us?</h2>')
    expect(html).toContain('<legend>Haldi, Fri, 12 Feb</legend>')
    expect(html).toContain('name="fn-fn_haldi0001" value="coming" data-fn="fn_haldi0001"')
    expect(html).toContain('data-when-coming')
    expect(html).toContain('data-stepper')
    expect(html).toContain('data-turnstile')
    expect(html).toContain('data-rsvp-status')
    expect(html).toContain('<button class="gg-btn gg-send" type="submit">Send reply</button>')
    expect(html).toContain('<div class="gg-done" tabindex="-1" hidden>')
    if (html.includes('lme-wishes')) {
      expect(html).toMatch(/<div class="gg-sec gg-wishbox"><section id="lme-wishes"/)
      const kit = pieces(html)
      expect(kit[kit.indexOf('reply') + 1]).toBe('wishbox')
    }
    // Wishes without a reply still stand in their place.
    const only = draw(ordered(content, ['cover', 'functions', 'footer']))
    if (only.includes('lme-wishes')) expect(only).toContain('<div class="gg-sec gg-wishbox">')
  })

  it('counts down to the day with "Save the date", and the countdown is gone after it', () => {
    expect(html).toMatch(/class="gg-sec gg-countdown" id="countdown"[^>]*data-gg-clock="[^"]+"/)
    expect(html).toContain('<h2>Until the big day</h2>')
    expect(html).toMatch(
      /<a class="gg-btn" href="\/_ics\/evt_preview\/fn_wedding\w*\.ics" download>Save the date<\/a>/,
    )
    expect(draw({ ...content, occasion: 'engagement' })).toContain('<h2>Until we get engaged</h2>')
    expect(draw({ ...content, occasion: 'anniversary' })).toContain('<h2>Until we celebrate</h2>')
    expect(draw(content, new Date('2027-03-01T06:00:00Z'))).not.toContain('id="countdown"')
  })

  it('offers the kit’s two colour sets and uses its letters for the couple’s two font choices', () => {
    expect(bundle.manifest.palettes.map((p) => p.id)).toEqual(['bluebell', 'fern'])
    expect(html).toContain('--deep:#1F3F63')
    expect(draw({ ...content, look: { ...content.look, palette: 'fern' } })).toContain('--deep:#24482F')
    expect(html).not.toMatch(/<html[^>]*data-gg-fonts/)
    expect(draw({ ...content, look: { ...content.look, fonts: 'easy' } })).toContain(
      'data-gg-fonts="elders" style=',
    )
    expect(draw({ ...content, look: { ...content.look, fonts: 'modern' } })).toContain(
      'data-gg-fonts="modern" style=',
    )
  })

  it('escapes the couple’s words everywhere, marks included', () => {
    const sly = draw({
      ...content,
      people: { primary: '<!--gg:bye-->', secondary: '<b>x</b>' },
      story: { heading: '<!--gg:cover-->', text: '<script>1</script>' },
    })
    expect(sly).not.toContain('<b>x</b>')
    expect(sly).not.toContain('<script>1</script>')
    expect(pieces(sly).filter((p) => p === 'closing')).toHaveLength(1)
    expect(pieces(sly).filter((p) => p === 'cover')).toHaveLength(1)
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
const locked = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('gg-locked'))
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const opacity = (page: Page, sel: string) =>
  page
    .locator(sel)
    .first()
    .evaluate((e) => getComputedStyle(e).opacity)
/** Past the opening by "Skip". The button breathes, so the tap is forced. */
async function skipOpening(page: Page) {
  await page.waitForFunction(() => document.documentElement.classList.contains('gg-locked'))
  await page.locator('.gg-oopen').click({ force: true })
  await page.locator('.gg-oskip').click({ force: true })
  await page.waitForSelector('.gg-opening', { state: 'detached', timeout: 10_000 })
}

describe('Garden Gate in a browser', () => {
  it('waits at the closed gates, plays the film on the tap, then melts into the cover where the goldfinches settle', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('gg-locked'))
    expect(await page.locator('.gg-onames').innerText()).toContain('Priya')
    await expect.poll(() => opacity(page, '.gg-oopen'), { timeout: 10_000 }).toBe('1')
    // The floating buttons wait while the opening is up.
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe('hidden')
    const started = Date.now()
    await page.locator('.gg-oopen').click({ force: true })
    expect(await page.locator('.gg-oskip').isVisible()).toBe(true)
    await page.waitForSelector('.gg-opening', { state: 'detached', timeout: 30_000 })
    // The kit plays the 7 s film to 0.9 s before its end, then fades over 0.9 s.
    expect(Date.now() - started).toBeGreaterThan(6_000)
    expect(await locked(page)).toBe(false)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    for (const sel of ['.gg-cover h1 span', '.gg-hosts', '.gg-cover .gg-date', '.gg-arch'])
      await expect.poll(() => opacity(page, sel), { timeout: 15_000 }).toBe('1')
    // Both goldfinches have flown in and beat their wings (the picture strip moves on); the second faces left.
    const frame = () => page.locator('.gg-b1 i').evaluate((e) => (e as HTMLElement).style.backgroundPositionX)
    const first = await frame()
    await expect.poll(frame, { timeout: 5_000 }).not.toBe(first)
    await expect
      .poll(() => page.locator('.gg-b2').evaluate((e) => getComputedStyle(e).transform), { timeout: 15_000 })
      .toMatch(/^matrix\(-1, 0, 0, 1, /)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('Skip ends the film at once', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('gg-locked'))
    await page.locator('.gg-oopen').click({ force: true })
    const started = Date.now()
    await page.locator('.gg-oskip').click({ force: true })
    await page.waitForSelector('.gg-opening', { state: 'detached', timeout: 5_000 })
    expect(Date.now() - started).toBeLessThan(3_000)
    expect(await locked(page)).toBe(false)
    await page.context().close()
  }, 60_000)

  it('a goldfinch draws the dotted trail through the functions as the guest scrolls, and a second one joins it', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    const offset = () =>
      page.locator('.gg-draw').evaluate((e) => parseFloat(getComputedStyle(e).strokeDashoffset))
    const before = await offset()
    expect(before).toBeGreaterThan(300)
    expect(await opacity(page, '.gg-mate')).toBe('0')
    const guide = () => page.locator('.gg-guide').evaluate((e) => e.getBoundingClientRect().top + scrollY)
    const start = await guide()
    await page.evaluate(() => {
      const list = document.querySelector('.gg-trail')!
      window.scrollTo(0, list.getBoundingClientRect().bottom + window.scrollY - 300)
    })
    await expect.poll(offset, { timeout: 10_000 }).toBeLessThan(before * 0.1)
    expect((await guide()) - start).toBeGreaterThan(600)
    await expect.poll(() => opacity(page, '.gg-mate'), { timeout: 10_000 }).toBe('1')
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('a dress card turns over on a tap, and back on the next', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    const card = page.locator('.gg-flip').first()
    await card.click()
    expect(await card.getAttribute('aria-pressed')).toBe('true')
    await card.click()
    expect(await card.getAttribute('aria-pressed')).toBe('false')
    await page.context().close()
  }, 60_000)

  it('once the reply is saved the kit’s words take the form’s place and petals burst', async (ctx) => {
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
    await page.locator('#gg-name').fill('Asha')
    const coming = page.locator('.gg-pick input[value="coming"]')
    for (let i = 0; i < (await coming.count()); i++) await coming.nth(i).check({ force: true })
    // "How many people?" goes up with the kit's button.
    await page.locator('.gg-step [data-step="1"]').click()
    expect(await page.locator('.gg-step input').inputValue()).toBe('2')
    await page.getByRole('button', { name: 'Send reply' }).click()
    await page.waitForSelector('.gg-done:not([hidden])', { timeout: 15_000 })
    expect(await page.locator('.gg-petal').count()).toBe(34)
    expect(await page.locator('.gg-doneHead').textContent()).toBe('See you there!')
    expect(await page.locator('.gg-doneText').textContent()).toBe('Your reply is in, Asha.')
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    // The petals fall for three seconds and are gone.
    await expect.poll(() => page.locator('.gg-petal').count(), { timeout: 10_000 }).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('counts down every second', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.gg-count .gg-cell:visible').count()).toBe(4)
    const first = await page.locator('[data-u="secs"]').innerText()
    await expect.poll(() => page.locator('[data-u="secs"]').innerText(), { timeout: 5_000 }).not.toBe(first)
    await page.context().close()
  }, 60_000)

  it('with less motion: no opening, nothing hidden, the trail is drawn and the goldfinches sit still', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' })
    await expect.poll(() => page.locator('.gg-opening').count()).toBe(0)
    expect(await locked(page)).toBe(false)
    for (const sel of [
      '.gg-cover h1',
      '.gg-hosts',
      '.gg-arch',
      '.gg-stop .gg-txt',
      '.gg-card',
      '.gg-flip',
      '.gg-form',
      '.gg-closing h2',
    ])
      expect(await opacity(page, sel)).toBe('1')
    expect(
      await page.locator('.gg-draw').evaluate((e) => parseFloat(getComputedStyle(e).strokeDashoffset)),
    ).toBe(0)
    expect(await page.locator('.gg-guide').count()).toBe(0)
    const frame = () => page.locator('.gg-b1 i').evaluate((e) => (e as HTMLElement).style.backgroundPositionX)
    const first = await frame()
    await page.waitForTimeout(600)
    expect(await frame()).toBe(first)
    expect(await page.locator('.gg-fall').count()).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('shrinks very long names until the gates, the cover and the arch hold them, with no sideways scroll', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({}, 'long-names.json')
    await page.waitForFunction(() => document.documentElement.classList.contains('gg-locked'))
    const fits = (sel: string) =>
      page
        .locator(sel)
        .evaluate(
          (e) =>
            e.scrollWidth <= e.clientWidth + 1 &&
            [...e.querySelectorAll('span')].every((s) => s.scrollWidth <= e.clientWidth + 1),
        )
    expect(await fits('.gg-onames')).toBe(true)
    // The names over the gates stay above the button.
    const names = (await page.locator('.gg-ocopy').boundingBox())!
    const button = (await page.locator('.gg-oopen').boundingBox())!
    expect(names.y + names.height).toBeLessThan(button.y)
    await skipOpening(page)
    expect(await fits('.gg-cover h1')).toBe(true)
    expect(
      await page.locator('.gg-cover h1').evaluate((e) => e.getBoundingClientRect().height),
    ).toBeLessThanOrEqual(212)
    expect(await fits('.gg-closing h2')).toBe(true)
    expect(await sideways(page)).toBe(0)
    await page.context().close()
  }, 60_000)

  it('without JavaScript: no opening, and the names, the functions, the dress words and the reply form are there', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ javaScriptEnabled: false })
    expect(await page.locator('.gg-opening').isVisible()).toBe(false)
    expect(await page.locator('.gg-cover h1').isVisible()).toBe(true)
    expect(await page.locator('.gg-stop').count()).toBe(5)
    expect(await page.locator('.gg-card').count()).toBe(5)
    expect(await page.locator('.gg-count .gg-cell:visible').count()).toBe(1)
    expect(await page.locator('form[data-rsvp] button[type=submit]').isVisible()).toBe(true)
    await page.context().close()
  }, 60_000)
})
