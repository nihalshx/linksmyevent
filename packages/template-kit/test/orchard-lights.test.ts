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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'orchard-lights')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/orchard-lights@1.0.0/assets'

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
/** The same page with this many album photos. */
const album = (content: EventContent, n: number): EventContent => ({
  ...content,
  album: {
    ...content.album,
    photos: Array.from({ length: n }, (_, i) => content.album.photos[i % content.album.photos.length]!),
  },
})
/** The picture on each function's medal, in order. */
const medals = (html: string) =>
  [...html.matchAll(/class="ol-medal ol-in"><img src="[^"]*\/(\w+)\.webp"/g)].map((m) => m[1])
/** The big pieces of the page, from top to bottom. */
const pieces = (html: string) =>
  [
    ...html.matchAll(
      /<(?:section|div) class="ol-sec ol-(cover|portrait|countdown|story|functions|venue|dress|reply|wishbox|photos|live|links|faq|closing)\b/g,
    ),
  ].map((m) => m[1])

describe('Orchard Lights (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, options: Partial<Parameters<typeof renderLocal>[2]> = {}) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...options })
  const html = draw(content)

  it('opens with the owner’s film behind the names and the date in live letters, and one button', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain(`poster="${ASSETS}/opening.webp"`)
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain(
      '<div class="ol-ocopy"><p>The wedding of</p><div class="ol-onames ol-fit2"><span>Priya</span> <span class="ol-amp">&amp;</span> <span>Rahul</span></div><p class="ol-odate">Sunday, 14 February 2027</p></div>',
    )
    expect(html).toContain('<button type="button" class="ol-btn ol-oopen">Open invitation</button>')
    expect(html).toContain('<button type="button" class="ol-oskip" hidden>Skip</button>')
    expect(html).toContain('data-part="envelope"')
    expect(draw({ ...content, occasion: 'engagement' })).toContain('<p>The engagement of</p>')
    expect(draw({ ...content, occasion: 'anniversary' })).toContain('<p>The anniversary of</p>')
    // The couple's preview rests on the page: no opening.
    const preview = draw(content, { preview: 'page' })
    expect(preview).not.toContain('class="ol-opening"')
    expect(preview).toContain('class="ol-sec ol-cover"')
  })

  it('writes the hosts, the names, the tagline and the date on the cover’s sheet of paper', () => {
    expect(html).toContain(
      '<p class="ol-hosts" data-part="above-names">With the blessings of the Menon and Nair families</p>',
    )
    expect(html).toContain(
      '<h1 class="ol-fit" data-part="names"><span>Priya</span> <span class="ol-amp">&amp;</span> <span>Rahul</span></h1>',
    )
    expect(html).toContain('<p class="ol-tag">Two families, one celebration</p>')
    expect(html).toContain('<p class="ol-date" data-part="date">Sunday, 14 February 2027</p>')
    expect(html).toContain(`<img class="ol-far" src="${ASSETS}/day.webp"`)
    expect(html).toContain(`<img class="ol-near" src="${ASSETS}/frame.webp"`)
    expect(html).toContain('<div class="ol-bird ol-b1" aria-hidden="true"><i></i></div>')
    const one = draw({ ...content, people: { primary: 'Anjali' }, cover: {} })
    expect(one).toContain('<h1 class="ol-fit" data-part="names"><span>Anjali</span></h1>')
    expect(one).not.toContain('class="ol-hosts"')
    expect(one).not.toContain('class="ol-tag"')
  })

  it('paints the cover photo under the cover, and leaves that part out when there is none', () => {
    expect(html).toMatch(/<section class="ol-sec ol-portrait"><div class="ol-canvas"><img src="[^"]+"/)
    const bare = draw({ ...content, cover: {} })
    expect(bare).not.toContain('class="ol-sec ol-portrait"')
    // None of the kit's sample photos of people is shipped, and no font or animation file.
    for (const name of Object.keys(bundle.assets)) expect(name).toMatch(/^assets\/[\w-]+\.(webp|mp4)$/)
    for (const name of ['b', 'c', 'd'])
      expect(Object.keys(bundle.assets)).not.toContain(`assets/${name}.webp`)
  })

  it('gives each function a medal with the kit’s four pictures in turn, its day and its hours', () => {
    expect(medals(html)).toEqual(['thing1', 'thing2', 'thing3', 'thing4', 'thing1'])
    expect(html).toContain('<h3 class="ol-pen">Haldi</h3><p><b>Fri, 12 Feb</b><br>9:00 am to 12:00 pm</p>')
    // A function with no end shows only when it starts.
    expect(html).toContain('<h3 class="ol-pen">Mehendi</h3><p><b>Fri, 12 Feb</b><br>4:00 pm</p>')
    expect(html).toContain('<h2 class="ol-pen">The celebrations</h2>')
    expect(draw({ ...content, occasion: 'engagement' })).toContain('<h2 class="ol-pen">The celebration</h2>')
    expect(medals(draw(named(content, ['Wedding'])))).toEqual(['thing1'])
    expect(medals(draw(named(content, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'])))).toHaveLength(8)
    // The route and the bird that flies it.
    expect(html).toContain('<mask id="ol-draw" maskUnits="userSpaceOnUse">')
    expect(html).toContain('<div class="ol-bird ol-guide" aria-hidden="true"><i></i></div>')
  })

  it('“Meet us here”: a card for each function with its place, directions and the calendar', () => {
    const cards = [...html.matchAll(/<article class="ol-card ol-in">.*?<\/article>/gs)].map((m) => m[0])
    expect(cards).toHaveLength(content.functions.length)
    expect(cards[0]).toContain(
      '<h3>Haldi</h3><p>Friday, 12 February 2027<br>9:00 am to 12:00 pm</p><p class="ol-place">Menon House</p>',
    )
    expect(cards[0]).toContain('>Directions</a>')
    expect(cards[0]).toContain('href="/_ics/evt_preview/fn_haldi0001.ics" download')
    expect(cards[0]).toContain('>Add to calendar</a>')
    expect(cards[2]).toContain('<p><em>Dinner will be served from 8 pm.</em></p>')
    expect(html).toContain(`<img class="ol-house ol-in" src="${ASSETS}/house.webp"`)
    // The couple's switch (a live Google map on each card) draws nothing without a map key: the card stays whole.
    expect(html).not.toContain('<iframe')
    const mapped = draw(switched(content, { liveMap: true }))
    expect(mapped).not.toContain('<iframe src=""')
    expect(mapped.match(/>Directions<\/a>/g)).toHaveLength(content.functions.length)
  })

  it('what to wear: a swatch only for functions with a dress code, and the couple’s switch hides the colour dots', () => {
    const flips = [...html.matchAll(/<button type="button" class="ol-flip ol-in"[^>]*>/g)].map((m) => m[0])
    expect(flips).toHaveLength(content.functions.filter((f) => f.dressCode).length)
    expect(flips[0]).toContain('aria-pressed="false" aria-label="Haldi: Yellow"')
    expect(html).toContain(
      '<span class="ol-face"><strong>Haldi</strong></span><span class="ol-face ol-back"><strong>Haldi</strong>Yellow</span>',
    )
    expect(html).toContain('<div class="ol-flips">')
    expect(html).toContain('<div class="ol-dots" aria-hidden="true">')
    const solo = draw({
      ...content,
      functions: content.functions.map((f, i) => ({ ...f, dressCode: i === 0 ? 'Yellows' : undefined })),
    })
    expect(solo).toContain('<div class="ol-flips ol-solo">')
    const hidden = draw(switched(content, { dressColours: false }))
    expect(hidden).toContain('class="ol-flips"')
    expect(hidden).not.toContain('class="ol-dots"')
    const none = draw({
      ...content,
      functions: content.functions.map((f) => ({ ...f, dressCode: undefined })),
    })
    expect(none).not.toContain('id="dress"')
  })

  it('keeps the kit’s order whatever order the couple chose', () => {
    expect(pieces(html)).toEqual([
      'cover',
      'portrait',
      'countdown',
      'story',
      'functions',
      'venue',
      'dress',
      'reply',
      'wishbox',
      'photos',
      'live',
      'links',
      'faq',
      'closing',
    ])
    const mixed = draw(
      ordered(content, ['footer', 'album', 'rsvp', 'functions', 'story', 'countdown', 'cover']),
    )
    expect(pieces(mixed)).toEqual([
      'cover',
      'portrait',
      'countdown',
      'story',
      'functions',
      'venue',
      'dress',
      'reply',
      'wishbox',
      'photos',
      'closing',
    ])
    // Nothing is left over, and Linksmyevent's own thank-you card is still there, once.
    expect(mixed).not.toContain('<!--ol:')
    expect(mixed.match(/<dialog class="lme-ty-card"/g)).toHaveLength(1)
    expect(html.lastIndexOf('<dialog class="lme-ty-card"')).toBeGreaterThan(html.indexOf('</main>'))
    // The strip with "Report this page" stands at the foot of the closing picture, the place the kit keeps for it.
    const closing = html.match(/<section class="ol-sec ol-closing".*?<\/section>/s)?.[0] ?? ''
    expect(closing).toContain('<footer class="ol-slot-foot">')
    expect(closing).toContain('Report this page')
    expect(closing).toContain(
      '<h2 class="ol-fit"><span>Priya</span> <span class="ol-amp">&amp;</span> <span>Rahul</span></h2>',
    )
    expect(closing).toContain(`<img class="ol-far ol-dusk" src="${ASSETS}/dusk.webp"`)
  })

  it('tells the story in one piece that keeps the couple’s own line breaks, with the photo painted above it', () => {
    expect(html).toContain('<h2 class="ol-pen">How it started</h2>')
    expect(html).toMatch(/<div class="ol-canvas ol-wide ol-in"><img src="[^"]+"/)
    const story = draw({
      ...content,
      story: { text: 'We met at a wedding.\n\nHe offered me jalebi.' },
    })
    expect(story).toContain('<h2 class="ol-pen">Our story</h2>')
    expect(story).toContain('<p class="ol-in">We met at a wedding.\n\nHe offered me jalebi.</p>')
    expect(story).not.toContain('ol-canvas ol-wide')
  })

  it('shows the first six photos, one wide and then two side by side; the rest open in the viewer', () => {
    const shown = (h: string) => [
      ...h.matchAll(/<button type="button" class="ol-in" aria-label="Open photo: /g),
    ]
    expect(shown(html)).toHaveLength(content.album.photos.length)
    expect(html).not.toContain('class="ol-plus"')
    expect(html).not.toContain('ol-btn ol-viewall')
    const nine = draw(album(content, 9))
    expect(shown(nine)).toHaveLength(6)
    expect(nine).toContain('<span class="ol-plus">+3</span>')
    expect(nine).toContain('<button type="button" class="ol-btn ol-viewall">View all 9 photos</button>')
    expect(draw(album(content, 0))).not.toContain('id="album"')
  })

  it('keeps the reply form the renderer expects, in the kit’s words, with the wishes after it', () => {
    expect(html).toContain('<form class="ol-form" data-rsvp')
    expect(html).toContain('<h2 class="ol-pen">Save you a seat?</h2>')
    expect(html).toContain('<legend>Haldi, Fri, 12 Feb</legend>')
    expect(html).toContain('name="fn-fn_haldi0001" value="coming" data-fn="fn_haldi0001"')
    expect(html).toContain("<span>Can't come</span>")
    expect(html).toContain('data-when-coming')
    expect(html).toContain('data-stepper')
    expect(html).toContain('data-turnstile')
    expect(html).toContain('data-rsvp-status')
    expect(html).toContain('<button class="ol-btn ol-send" type="submit">Send reply</button>')
    expect(html).toContain('<div class="ol-done" tabindex="-1" hidden>')
    expect(html).toMatch(
      /<div class="ol-sec ol-wishbox"><svg class="ol-edge ol-top"[^>]*>.*?<\/svg><section id="lme-wishes"/s,
    )
    // Wishes without a reply still stand in the same place.
    const only = draw(ordered(content, ['cover', 'functions', 'album', 'footer']))
    if (only.includes('lme-wishes'))
      expect(pieces(only)).toEqual([
        'cover',
        'portrait',
        'functions',
        'venue',
        'dress',
        'wishbox',
        'photos',
        'closing',
      ])
  })

  it('counts down on four lanterns, with “Save the date”, and the countdown is gone after the day', () => {
    expect(html).toMatch(/class="ol-sec ol-countdown" id="countdown"[^>]*data-ol-clock="[^"]+"/)
    expect(html).toContain('<h2 class="ol-pen">Until the big day</h2>')
    expect(html.match(/<div class="ol-lantern">/g)).toHaveLength(4)
    for (const u of ['days', 'hours', 'mins', 'secs']) expect(html).toContain(`<small>${u}</small>`)
    // "Save the date" keeps the first function of the day itself.
    expect(html).toContain(
      '<a class="ol-btn" href="/_ics/evt_preview/fn_wedding001.ics" download>Save the date</a>',
    )
    expect(draw({ ...content, occasion: 'engagement' })).toContain(
      '<h2 class="ol-pen">Until we get engaged</h2>',
    )
    expect(draw({ ...content, occasion: 'anniversary' })).toContain(
      '<h2 class="ol-pen">Until we celebrate</h2>',
    )
    expect(draw(content, { now: new Date('2027-03-01T06:00:00Z') })).not.toContain('id="countdown"')
  })

  it('uses the kit’s letters for the couple’s two font choices, and the kit’s two colour sets', () => {
    expect(html).toMatch(/<html[^>]*data-ol-palette="orchard" style=/)
    expect(html).not.toMatch(/<html[^>]*data-ol-fonts/)
    expect(draw({ ...content, look: { ...content.look, fonts: 'easy' } })).toContain(
      'data-ol-fonts="elders" style=',
    )
    expect(draw({ ...content, look: { ...content.look, fonts: 'modern' } })).toContain(
      'data-ol-fonts="modern" style=',
    )
    expect(draw(content, { palette: 'plum' })).toMatch(/<html[^>]*data-ol-palette="plum"/)
  })

  it('draws the kit’s brushed edges, each from its own fixed seed', () => {
    const edges = [
      ...html.matchAll(/<svg class="ol-edge ol-(\w+)"[^>]*><path fill="currentColor" d="([^"]+)"/g),
    ]
    expect(edges.map((m) => m[1])).toEqual(['under', 'bottom', 'top', 'top', 'top', 'top', 'top', 'inn'])
    // Eight different drawings, none empty.
    expect(new Set(edges.map((m) => m[2])).size).toBe(8)
    for (const m of edges) expect(m[2]!.startsWith('M0,60 L0,30 L0.0,')).toBe(true)
  })

  it('escapes the couple’s words everywhere, marks included', () => {
    const sly = draw({
      ...content,
      people: { primary: '<!--ol:bye-->', secondary: '<b>x</b>' },
      story: { heading: '<!--ol:end-->', text: '<script>1</script>' },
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
  change?: (content: EventContent) => EventContent,
): Promise<{ page: Page; errors: string[] }> {
  const context = await browser!.newContext({ viewport: { width: 390, height: 844 }, ...options })
  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  // A page the samples do not hold: the same preview server, with this content drawn in its place.
  if (change)
    await page.route('**/render?*', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: renderLocal(buildBundle(dir), change(loadSample(sample)), { origin: 'http://localhost' }),
      }),
    )
  await page.goto(base + sample, { waitUntil: 'load' })
  return { page, errors }
}
const locked = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('ol-locked'))
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
/** The button breathes while it waits, so the tap is sent straight to it. */
const tapOpen = async (page: Page) => {
  await page.waitForSelector('.ol-opening.ol-on')
  await page.locator('.ol-oopen').dispatchEvent('click')
}
const skipOpening = async (page: Page) => {
  await tapOpen(page)
  await page.locator('.ol-oskip').dispatchEvent('click')
  await page.waitForSelector('.ol-opening', { state: 'detached', timeout: 10_000 })
}
const number = (page: Page, sel: string, prop: string) =>
  page
    .locator(sel)
    .first()
    .evaluate((e, p) => parseFloat(getComputedStyle(e).getPropertyValue(p)), prop)

describe('Orchard Lights in a browser', () => {
  it('waits behind the names, plays the whole film on the tap, then fades into the cover and writes the names', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('ol-locked'))
    expect(await page.locator('.ol-onames').innerText()).toContain('Priya')
    expect(await page.locator('.ol-odate').innerText()).toBe('Sunday, 14 February 2027')
    // The names keep inside the screen.
    expect(
      await page
        .locator('.ol-onames')
        .evaluate((e) => [...e.querySelectorAll('span')].every((s) => s.scrollWidth <= e.clientWidth + 1)),
    ).toBe(true)
    // The page cannot scroll while the opening is up.
    await page.mouse.wheel(0, 600)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    const started = Date.now()
    await tapOpen(page)
    expect(await page.locator('.ol-oopen').isDisabled()).toBe(true)
    expect(await page.locator('.ol-oskip').getAttribute('hidden')).toBeNull()
    const film = page.locator('.ol-film')
    const plays = await film
      .evaluate(
        (v: HTMLVideoElement) =>
          new Promise<boolean>((done) => {
            const t = setTimeout(() => done(v.currentTime > 0.2), 2500)
            v.addEventListener('timeupdate', () => {
              if (v.currentTime > 0.2) {
                clearTimeout(t)
                done(true)
              }
            })
          }),
      )
      .catch(() => false)
    await page.waitForSelector('.ol-opening', { state: 'detached', timeout: 30_000 })
    // The kit plays the film to 0.9 s before its end (8 s), then fades over 0.9 s. A browser that cannot play
    // the film goes to the page instead.
    if (plays) expect(Date.now() - started).toBeGreaterThan(7_000)
    expect(await locked(page)).toBe(false)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    // The names are written word by word, then the ink is dry.
    await page.waitForFunction(
      () => {
        const words = [...document.querySelectorAll('.ol-cover h1 .ol-ink')]
        return words.length >= 3 && words.every((w) => w.classList.contains('ol-dry'))
      },
      null,
      { timeout: 15_000 },
    )
    expect(await page.locator('.ol-cover h1').getAttribute('aria-label')).toBe('Priya & Rahul')
    expect(await number(page, '.ol-cover h1', 'opacity')).toBe(1)
    // The bird has looped across and settled at its place.
    await expect
      .poll(
        () =>
          page.locator('.ol-b1').evaluate((e) => {
            const m = new DOMMatrixReadOnly(getComputedStyle(e).transform)
            return Math.abs(m.e) < 1 && Math.abs(m.f) < 1 && Math.abs(m.a - 1) < 0.01
          }),
        { timeout: 15_000 },
      )
      .toBe(true)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('Skip ends the film at once, and a link that ends in #rsvp goes to the reply after it', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    expect(await locked(page)).toBe(false)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    await page.context().close()

    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const linked = await context.newPage()
    await linked.goto(base + SAMPLE + '#rsvp', { waitUntil: 'load' })
    await skipOpening(linked)
    await expect
      .poll(() =>
        linked.evaluate(() => Math.abs(document.querySelector('#rsvp')!.getBoundingClientRect().top)),
      )
      .toBeLessThan(3)
    expect(errors).toEqual([])
    await context.close()
  }, 60_000)

  it('as the guest scrolls: the bird draws the route through the functions, and the orchard turns from day to night', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    const before = await number(page, '.ol-trail mask path', 'stroke-dashoffset')
    expect(before).toBeGreaterThan(500)
    expect(await number(page, '.ol-dusk', 'opacity')).toBe(0)
    await page.evaluate(() => {
      const list = document.querySelector('.ol-trail')!
      window.scrollTo(0, list.getBoundingClientRect().bottom + window.scrollY - 300)
    })
    await expect
      .poll(() => number(page, '.ol-trail mask path', 'stroke-dashoffset'), { timeout: 10_000 })
      .toBeLessThan(before * 0.2)
    // The bird leads the line: it has left the top of the route.
    expect(
      await page.locator('.ol-guide').evaluate((e) => new DOMMatrixReadOnly(getComputedStyle(e).transform).f),
    ).toBeGreaterThan(300)
    // Each heading is written as it arrives.
    await expect
      .poll(() => page.locator('.ol-functions h2 .ol-ink.ol-dry').count(), { timeout: 10_000 })
      .toBe(2)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await expect.poll(() => number(page, '.ol-dusk', 'opacity'), { timeout: 10_000 }).toBeGreaterThan(0.98)
    // Then the stars and the fireflies come out on the canvas.
    await expect
      .poll(
        () =>
          page.locator('.ol-glow').evaluate((c: HTMLCanvasElement) => {
            const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
            for (let i = 3; i < d.length; i += 4) if (d[i]! > 40) return true
            return false
          }),
        { timeout: 10_000 },
      )
      .toBe(true)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('once the reply is saved the kit’s words take the form’s place and petals burst after a yes', async (ctx) => {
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
    await page.locator('#ol-name').fill('Asha')
    const coming = page.locator('.ol-pick input[value="coming"]')
    for (let i = 0; i < (await coming.count()); i++) await coming.nth(i).check({ force: true })
    await page.locator('[data-step="1"]').click()
    expect(await page.locator('.ol-step input').inputValue()).toBe('2')
    await page.getByRole('button', { name: 'Send reply' }).click()
    await page.waitForSelector('.ol-done:not([hidden])', { timeout: 15_000 })
    expect(await page.locator('.ol-petal').count()).toBe(34)
    expect(await page.locator('.ol-doneHead').textContent()).toBe('See you there!')
    expect(await page.locator('.ol-doneText').textContent()).toBe('Your reply is in, Asha.')
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    // The guest stays with the reply, though the long form above the page's rest is gone.
    expect(
      await page.evaluate(() => Math.abs(document.querySelector('#rsvp')!.getBoundingClientRect().top)),
    ).toBeLessThan(3)
    // The petals fall for 3 s and are swept away; then Linksmyevent's thank-you scene, in this design's art.
    await page.waitForSelector('.ol-petal', { state: 'detached', timeout: 10_000 })
    const back = page.locator('.lme-ty-back').first()
    await back.waitFor({ state: 'visible', timeout: 10_000 })
    await back.click()
    // "Change my reply" brings the form back.
    await page.locator('.ol-again').click()
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(true)
    expect(await page.locator('.ol-done').isVisible()).toBe(false)
    // A "no" is thanked in the kit's other words, with no petals.
    const no = page.locator('.ol-pick input[value="no"]')
    for (let i = 0; i < (await no.count()); i++) await no.nth(i).check({ force: true })
    await page.locator('form[data-rsvp] button[type=submit]').click()
    await page.waitForSelector('.ol-done:not([hidden])', { timeout: 15_000 })
    expect(await page.locator('.ol-doneHead').textContent()).toBe('Thank you for telling us')
    expect(await page.locator('.ol-doneText').textContent()).toBe("We'll miss you, Asha.")
    expect(await page.locator('.ol-petal').count()).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('counts down every second on the lanterns, and a tapped swatch turns over', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    const secs = page.locator('[data-u="secs"]')
    const first = await secs.innerText()
    expect(first).toMatch(/^\d\d$/)
    await expect.poll(() => secs.innerText(), { timeout: 5_000 }).not.toBe(first)
    expect(Number(await page.locator('[data-u="days"]').innerText())).toBeGreaterThanOrEqual(0)
    const flip = page.locator('.ol-flip').first()
    await flip.click()
    expect(await flip.getAttribute('aria-pressed')).toBe('true')
    await flip.click()
    expect(await flip.getAttribute('aria-pressed')).toBe('false')
    await page.context().close()
  }, 60_000)

  it('more than six photos: the sixth and “View all photos” open Linksmyevent’s viewer on every photo', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' }, SAMPLE, (c) => album(c, 9))
    expect(await page.locator('.ol-grid button').count()).toBe(6)
    expect(await page.locator('.ol-plus').innerText()).toBe('+3')
    await page.locator('.ol-viewall').click()
    await page.waitForSelector('.lme-viewer[open]')
    expect(await page.locator('.lme-viewer .lme-count').innerText()).toContain('9')
    await page.keyboard.press('Escape')
    await page.waitForSelector('.lme-viewer', { state: 'detached' })
    // A key press on a photo's button opens it too.
    await page.locator('.ol-grid button').nth(1).focus()
    await page.keyboard.press('Enter')
    await page.waitForSelector('.lme-viewer[open]')
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('with less motion: no opening, nothing hidden, the route is drawn and the orchard is at night', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' })
    await page.waitForSelector('.ol-opening', { state: 'detached' })
    expect(await locked(page)).toBe(false)
    for (const sel of [
      '.ol-cover h1',
      '.ol-hosts',
      '.ol-canvas',
      '.ol-lantern',
      '.ol-stop .ol-txt',
      '.ol-medal',
      '.ol-card',
      '.ol-flip',
      '.ol-form',
      '.ol-grid button',
      '.ol-closing h2',
    ]) {
      const first = page.locator(sel).first()
      expect(await first.evaluate((e) => getComputedStyle(e).opacity), sel).toBe('1')
      expect(await first.evaluate((e) => getComputedStyle(e).filter), sel).toBe('none')
    }
    // No handwriting: the headings stand as written.
    expect(await page.locator('.ol-ink').count()).toBe(0)
    // The photos are painted whole.
    expect(await number(page, '.ol-canvas', '--w')).toBe(1)
    expect(await number(page, '.ol-trail mask path', 'stroke-dashoffset')).toBe(0)
    expect(await page.locator('.ol-guide').count()).toBe(0)
    expect(await number(page, '.ol-dusk', 'opacity')).toBe(1)
    // The cover's bird sits still with its wings out.
    const bird = page.locator('.ol-b1')
    const at = await bird.evaluate((e) => getComputedStyle(e).transform)
    await page.waitForTimeout(600)
    expect(await bird.evaluate((e) => getComputedStyle(e).transform)).toBe(at)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('shrinks very long names until the opening, the cover and the closing hold them, with no sideways scroll', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({}, 'long-names.json')
    await page.waitForSelector('.ol-opening.ol-on')
    const fits = (sel: string) =>
      page
        .locator(sel)
        .evaluate(
          (e) =>
            e.scrollWidth <= e.clientWidth + 1 &&
            [...e.querySelectorAll('span')].every((s) => s.scrollWidth <= e.clientWidth + 1),
        )
    expect(await fits('.ol-onames')).toBe(true)
    // The opening's names keep to the kit's share of the screen (27% of its height).
    expect(
      await page.locator('.ol-onames').evaluate((e) => e.getBoundingClientRect().height),
    ).toBeLessThanOrEqual(844 * 0.27)
    await skipOpening(page)
    expect(await fits('.ol-cover h1')).toBe(true)
    expect(
      await page.locator('.ol-cover h1').evaluate((e) => e.getBoundingClientRect().height),
    ).toBeLessThanOrEqual(210)
    expect(await fits('.ol-closing h2')).toBe(true)
    expect(await sideways(page)).toBe(0)
    await page.context().close()
  }, 60_000)

  it('Malayalam names take the kit’s own serif and size', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' }, 'malayalam.json')
    expect(await page.locator('.ol-cover h1 span.ol-indic').count()).toBeGreaterThanOrEqual(2)
    expect(await sideways(page)).toBe(0)
    await page.context().close()
  }, 60_000)

  it('without JavaScript: no opening, and the names, the functions and the reply form are there', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ javaScriptEnabled: false })
    expect(await page.locator('.ol-opening').isVisible()).toBe(false)
    expect(await page.locator('.ol-cover h1').isVisible()).toBe(true)
    expect(await page.locator('.ol-stop').count()).toBe(5)
    expect(await page.locator('.ol-card').count()).toBe(5)
    // Only the days show on the countdown, and each dress code is turned up.
    expect(await page.locator('.ol-lantern:visible').count()).toBe(1)
    expect(await page.locator('.ol-face.ol-back').first().isVisible()).toBe(true)
    expect(await page.locator('form[data-rsvp] button[type=submit]').isVisible()).toBe(true)
    await page.context().close()
  }, 60_000)
})
