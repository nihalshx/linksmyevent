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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'ink-and-petal')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/ink-and-petal@1.0.0/assets'

/** The same page with only these sections, in this order. */
const ordered = (content: EventContent, types: string[]): EventContent => ({
  ...content,
  sections: types.map((type) => ({ type, enabled: true })) as EventContent['sections'],
})
const switched = (content: EventContent, settings: Partial<EventContent['settings']>): EventContent => ({
  ...content,
  settings: { ...content.settings, ...settings },
})
/** The big pieces of the page, from top to bottom. */
const pieces = (html: string) =>
  [
    ...html.matchAll(
      /<section class="ip-sec ip-(cover|portrait|story|functions|venue|countdown|dress|reply|photos|live|links|faq|closing)\b/g,
    ),
  ].map((m) => m[1])
/** How many strokes a drawing has. */
const strokes = (html: string, cls: string) =>
  html
    .match(new RegExp(`<svg class="ip-lines${cls}" viewBox="[^"]+" aria-hidden="true">(.*?)</svg>`, 's'))?.[1]
    ?.match(/<path /g)?.length ?? 0

describe('Ink and Petal (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, now?: Date) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...(now ? { now } : {}) })
  const html = draw(content)

  it('opens with the owner’s film under the names and the date, written as live words', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain(`poster="${ASSETS}/opening.webp"`)
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain(
      '<div class="ip-ocopy"><p>The wedding of</p><div class="ip-onames"><span>Priya</span><span class="ip-amp">&amp;</span><span>Rahul</span></div><p class="ip-odate">Sunday, 14 February 2027</p></div>',
    )
    expect(html).toContain('<button type="button" class="ip-btn ip-oopen">Open invitation</button>')
    expect(html).toContain('<button type="button" class="ip-oskip" hidden>Skip</button>')
    expect(html).toContain('data-part="envelope"')
    expect(draw({ ...content, occasion: 'engagement' })).toContain('<p>The engagement of</p>')
    expect(draw({ ...content, occasion: 'anniversary' })).toContain('<p>The anniversary of</p>')
    // The couple's preview starts on the cover.
    const preview = renderLocal(bundle, content, { origin: 'http://localhost', preview: 'page' })
    expect(preview).not.toContain('class="ip-opening"')
  })

  it('writes the hosts, the names, the tagline and the date on the cover sheet, round the dancing couple', () => {
    expect(html).toContain(
      '<p class="ip-hosts" data-part="above-names">With the blessings of the Menon and Nair families</p>',
    )
    expect(html).toContain(
      '<h1 class="ip-fit" data-part="names"><span>Priya</span><span class="ip-amp">&amp;</span><span>Rahul</span></h1>',
    )
    expect(html).toContain('<p class="ip-tag" data-part="tagline">Two families, one celebration</p>')
    expect(html).toContain('<p class="ip-date" data-part="date">Sunday, 14 February 2027</p>')
    expect(html).toContain('<i class="ip-wash ip-w1"></i><i class="ip-wash ip-w2"></i><svg class="ip-lines"')
    const one = draw({ ...content, cover: {}, people: { primary: 'Anjali' } })
    expect(one).toContain('<h1 class="ip-fit" data-part="names"><span>Anjali</span></h1>')
    expect(one).not.toContain('class="ip-hosts"')
    expect(one).not.toContain('class="ip-tag"')
  })

  it('carries the kit’s six drawings as strokes, each with its own length, and none of the kit’s people or font files', () => {
    expect(strokes(html, '')).toBe(159) // the dancing couple (the bicycle comes later, with 42)
    expect(strokes(html, ' ip-wide')).toBe(185) // the pavilion
    expect(strokes(html, ' ip-real')).toBe(158) // the bouquet
    expect(strokes(html, ' ip-mid')).toBe(149) // the letter
    expect(html.match(/<path d="[^"]+" stroke-width="[\d.]+" data-l="\d+"\/>/g)).toHaveLength(
      159 + 185 + 42 + 158 + 149 + 320,
    )
    expect(html.match(/<svg class="ip-frame ip-[ab]"/g)).toHaveLength(4)
    const files = Object.keys(bundle.assets)
    for (const name of ['a.jpg', 'b.jpg', 'c.jpg', 'a.webp', 'b.webp', 'c.webp'])
      expect(files).not.toContain(`assets/${name}`)
    expect(files.filter((f) => /\.(woff2?|ttf|js)$/.test(f))).toEqual([])
    expect(files).toContain('assets/opening.mp4')
  })

  it('hangs the cover photo in a drawn frame under the cover, and leaves the frame out when there is none', () => {
    expect(html).toMatch(/<section class="ip-sec ip-portrait"><div class="ip-shot"><img src="[^"]+"/)
    const bare = draw({ ...content, cover: {} })
    expect(bare).not.toContain('class="ip-sec ip-portrait"')
    expect(bare).toContain('class="ip-sec ip-cover"')
  })

  it('sets each function beside its date, on the line the butterfly draws', () => {
    expect(html).toContain('<h2 class="ip-pen">The celebrations</h2>')
    expect(html).toContain(
      '<div class="ip-stop" id="fn_haldi0001"><div class="ip-medal"><span>12<small>Feb</small></span></div><div class="ip-txt"><h3 class="ip-pen">Haldi</h3><p class="ip-in"><b>Fri, 12 Feb</b><br>9:00 am to 12:00 pm</p></div></div>',
    )
    expect(html.match(/<div class="ip-stop"/g)).toHaveLength(5)
    expect(html).toContain('<mask id="ip-draw" maskUnits="userSpaceOnUse">')
    expect(html).toContain('<path class="ip-line" mask="url(#ip-draw)"')
    expect(html).toContain('<div class="ip-guide" aria-hidden="true">')
    expect(draw({ ...content, occasion: 'engagement' })).toContain('<h2 class="ip-pen">The celebration</h2>')
  })

  it('lays one card for each function in the band, with directions and its calendar file', () => {
    const cards = [...html.matchAll(/<article class="ip-card ip-in">.*?<\/article>/gs)].map((m) => m[0])
    expect(cards).toHaveLength(content.functions.length)
    expect(cards[0]).toContain(
      '<h3>Haldi</h3><p>Friday, 12 February 2027<br>9:00 am to 12:00 pm</p><p class="ip-place">Menon House</p><p>14 Temple Road, Tripunithura, Kochi</p>',
    )
    expect(cards[0]).toContain('>Directions</a>')
    expect(cards[0]).toContain('href="/_ics/evt_preview/fn_haldi0001.ics" download')
    expect(cards.filter((c) => c.includes('<em>'))).toHaveLength(
      content.functions.filter((f) => f.notes).length,
    )
    // The live map is the couple's switch; without a map key the card stays as drawn.
    expect(html).not.toContain('<iframe')
    expect(draw(switched(content, { liveMap: true }))).not.toContain('<iframe')
  })

  it('what to wear: one question for each function with a dress code, and the couple’s switch hides the dots', () => {
    const worn = draw({
      ...content,
      functions: content.functions.map((f, i) => ({
        ...f,
        dressCode: i === 0 ? 'Yellows and whites' : undefined,
      })),
    })
    expect(worn).toContain(
      '<button type="button" class="ip-ask ip-in" aria-expanded="false"><strong>Haldi</strong><span class="ip-ans" hidden>Yellows and whites</span></button>',
    )
    expect(worn.match(/class="ip-ask /g)).toHaveLength(1)
    expect(worn).toContain('<div class="ip-dots" aria-hidden="true">')
    const hidden = draw(switched(content, { dressColours: false }))
    expect(hidden).toContain('class="ip-asks"')
    expect(hidden).not.toContain('class="ip-dots"')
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
      'story',
      'functions',
      'venue',
      'countdown',
      'dress',
      'reply',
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
      'story',
      'functions',
      'venue',
      'countdown',
      'dress',
      'reply',
      'photos',
      'closing',
    ])
    // Nothing is left over, and the strip under the page comes last, inside the page.
    expect(mixed).not.toContain('<!--ip:')
    expect(mixed.indexOf('class="ip-slot-foot"')).toBeGreaterThan(mixed.indexOf('class="ip-sec ip-closing"'))
    expect(mixed.indexOf('class="ip-slot-foot"')).toBeLessThan(mixed.indexOf('</main>'))
  })

  it('tells the story under its heading, with the photo in a small tilted frame', () => {
    expect(html).toContain('<h2 class="ip-pen">How it started</h2>')
    expect(html).toMatch(/<div class="ip-shot ip-small"><img src="[^"]+"/)
    const story = draw({ ...content, story: { text: 'We met at a wedding.\nSix years later.' } })
    expect(story).toContain('<h2 class="ip-pen">Our story</h2>')
    expect(story).toContain('<p class="ip-in">We met at a wedding.\nSix years later.</p>')
    expect(story).not.toContain('class="ip-shot ip-small"')
  })

  it('shows the first six photos, one wide then two side by side, and says how many more there are', () => {
    const four = [
      ...html.matchAll(/<button type="button" class="ip-in" aria-label="Open photo: [^"]*"><img /g),
    ]
    expect(four).toHaveLength(content.album.photos.length)
    expect(html).not.toContain('class="ip-plus"')
    const photos = Array.from({ length: 9 }, (_, i) => ({
      ...content.album.photos[i % content.album.photos.length]!,
      id: `med_many${String(i).padStart(4, '0')}`,
    }))
    const many = draw({ ...content, album: { ...content.album, photos } })
    expect(many.match(/class="ip-in" aria-label="Open photo: /g)).toHaveLength(6)
    expect(many).toContain('<span class="ip-plus">+3</span></button>')
    expect(many).toContain('<button type="button" class="ip-btn ip-all">View all 9 photos</button>')
    expect(draw({ ...content, album: { ...content.album, photos: [] } })).not.toContain('id="album"')
  })

  it('keeps the reply form the renderer expects, in the kit’s words, with the wishes in the place the kit keeps for them', () => {
    expect(html).toContain('<form class="ip-form" data-rsvp')
    expect(html).toContain('<h2 class="ip-pen">Will you come?</h2>')
    expect(html).toContain(
      '<fieldset><legend>Haldi, Fri, 12 Feb</legend><div class="ip-pick"><label><input type="radio" name="fn-fn_haldi0001" value="coming" data-fn="fn_haldi0001"><span>Coming</span></label>',
    )
    expect(html).toContain('data-when-coming')
    expect(html).toContain('data-stepper')
    expect(html).toContain('data-turnstile')
    expect(html).toContain('data-rsvp-status')
    expect(html).toContain('<button class="ip-btn ip-send" type="submit">Send reply</button>')
    expect(html).toContain('<div class="ip-done" tabindex="-1" hidden>')
    expect(html).toMatch(
      /<div class="ip-scal ip-b"><\/div><\/section>\s*<div class="ip-slot-wishes"><section id="lme-wishes"/,
    )
    // Wishes without a reply still stand in their place.
    const only = draw(ordered(content, ['cover', 'functions', 'footer']))
    if (only.includes('lme-wishes')) expect(only).toContain('<div class="ip-slot-wishes">')
  })

  it('counts down to the start of the day, and the countdown is gone from then on', () => {
    expect(html).toMatch(
      /class="ip-sec ip-countdown" id="countdown" data-part="countdown" data-ip-day="2027-02-14" data-ip-zone="Asia\/Kolkata"/,
    )
    expect(html).toContain('<h2 class="ip-pen">Until the big day</h2>')
    expect(html).toContain('data-ip-what="Wedding" data-ip-who="Priya &amp; Rahul"')
    expect(draw({ ...content, occasion: 'engagement' })).toContain(
      '<h2 class="ip-pen">Until we get engaged</h2>',
    )
    expect(draw({ ...content, occasion: 'anniversary' })).toContain(
      '<h2 class="ip-pen">Until we celebrate</h2>',
    )
    const before = draw(content, new Date('2027-02-12T06:00:00Z'))
    expect(before).toContain('<div class="ip-cell"><b>1</b><small>days</small></div>')
    expect(draw(content, new Date('2027-02-14T03:00:00Z'))).not.toContain('id="countdown"')
    expect(draw(content, new Date('2027-03-01T06:00:00Z'))).not.toContain('id="countdown"')
  })

  it('uses the kit’s letters for the couple’s two font choices, and both of the kit’s colour sets', () => {
    expect(html).not.toMatch(/<html[^>]*data-ip-fonts/)
    const easy = draw({ ...content, look: { ...content.look, fonts: 'easy' } })
    expect(easy).toContain('data-ip-fonts="elders" style=')
    expect(easy).toContain("--font-display:'Noto Sans'")
    const modern = draw({ ...content, look: { ...content.look, fonts: 'modern' } })
    expect(modern).toContain('data-ip-fonts="modern" style=')
    expect(modern).toContain("--font-body:'Outfit'")
    expect(html).toContain('--accent:#A03348')
    expect(html).toContain('--ip-band:#1F4F3F')
    const ink = renderLocal(bundle, content, { origin: 'http://localhost', palette: 'ink' })
    expect(ink).toContain('--ink:#2B3558')
    expect(ink).toContain('--ip-band:#2B3A6B')
  })

  it('closes with the two birds and the names, then the strip with the badge and the report link', () => {
    expect(html).toContain(
      '<div class="ip-copy"><h2 class="ip-fit"><span>Priya</span><span class="ip-amp">&amp;</span><span>Rahul</span></h2></div>',
    )
    expect(strokes(html.slice(html.indexOf('class="ip-sec ip-closing"')), ' ip-mid')).toBe(320)
    expect(html).toMatch(/<footer class="ip-slot-foot">.*Report this page<\/a><\/p><\/footer>/s)
  })

  it('escapes the couple’s words everywhere, marks included', () => {
    const sly = draw({
      ...content,
      people: { primary: '<!--ip:bye-->', secondary: '<b>x</b>' },
      story: { heading: '<!--ip:cover-->', text: '<script>1</script>' },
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
const locked = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('ip-locked'))
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
/** Past the opening by its own Skip button. The button pulses, so the tap is not held back for stillness. */
async function skipOpening(page: Page) {
  await page.waitForFunction(() => document.documentElement.classList.contains('ip-locked'))
  await page.locator('.ip-oopen').click({ force: true })
  await page.locator('.ip-oskip').click({ force: true })
  await page.waitForSelector('.ip-opening', { state: 'detached', timeout: 10_000 })
}
const toTop = (page: Page, sel: string, less = 0) =>
  page.evaluate(
    ([s, l]) => {
      const el = document.querySelector(s as string)!
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - (l as number) })
    },
    [sel, less],
  )

describe('Ink and Petal in a browser', () => {
  it('waits under the names, plays the film on the tap, then fades to the cover, which draws and writes itself', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('ip-locked'))
    expect(await page.locator('.ip-onames').innerText()).toContain('Priya')
    await expect.poll(() => page.locator('.ip-oopen').evaluate((e) => getComputedStyle(e).opacity)).toBe('1')
    const started = Date.now()
    await page.locator('.ip-oopen').click({ force: true })
    expect(await page.locator('.ip-oskip').isHidden()).toBe(false)
    expect(await page.locator('.ip-oopen').isDisabled()).toBe(true)
    await page.waitForSelector('.ip-opening', { state: 'detached', timeout: 30_000 })
    // The kit plays the 7.3 s film to 0.9 s before its end, then fades over 0.9 s.
    expect(Date.now() - started).toBeGreaterThan(6_500)
    expect(await locked(page)).toBe(false)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    // The names are written word by word (the two names and the sign between them), and the couple are drawn stroke by stroke.
    await page.waitForFunction(
      () => {
        const words = [...document.querySelectorAll('.ip-cover h1 .ip-ink')]
        return words.length === 3 && words.every((w) => w.classList.contains('ip-dry'))
      },
      null,
      { timeout: 15_000 },
    )
    await expect
      .poll(
        () =>
          page.evaluate(() =>
            [...document.querySelectorAll<SVGPathElement>('.ip-art1 .ip-lines path')].every(
              (p) => getComputedStyle(p).opacity === '1' && getComputedStyle(p).strokeDasharray === 'none',
            ),
          ),
        { timeout: 15_000 },
      )
      .toBe(true)
    // Then the watercolour blooms into the drawing.
    await expect
      .poll(() => page.locator('.ip-cover .ip-w1').evaluate((e) => getComputedStyle(e).opacity), {
        timeout: 15_000,
      })
      .toBe('1')
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('Skip ends the film at once', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone()
    await skipOpening(page)
    expect(await locked(page)).toBe(false)
    await page.context().close()
  }, 60_000)

  it('draws one line round every date as the guest scrolls, led by the butterfly', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    const offset = () =>
      page.locator('#ip-draw path').evaluate((e) => parseFloat(getComputedStyle(e).strokeDashoffset))
    const before = await offset()
    expect(before).toBeGreaterThan(500)
    const at = () => page.locator('.ip-guide').evaluate((e) => e.getBoundingClientRect().top + window.scrollY)
    const first = await at()
    await page.evaluate(() => {
      const box = document.querySelector('.ip-trail')!
      window.scrollTo(0, box.getBoundingClientRect().bottom + window.scrollY - 300)
    })
    await expect.poll(offset, { timeout: 10_000 }).toBeLessThan(before * 0.1)
    expect((await at()) - first).toBeGreaterThan(500)
    // The bicycle has ridden on as well.
    await toTop(page, '.ip-countdown', 200)
    await expect
      .poll(
        () => page.locator('.ip-roll').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).m41),
        { timeout: 10_000 },
      )
      .toBeGreaterThan(-100)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('each tap on "What to wear" writes the answer and draws its share of the bouquet; after the last the colour blooms', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    await toTop(page, '.ip-dress', 60)
    const asks = page.locator('.ip-ask')
    const n = await asks.count()
    expect(n).toBeGreaterThan(1)
    const shown = () =>
      page.evaluate(
        () =>
          [...document.querySelectorAll<SVGPathElement>('.ip-posy .ip-real path')].filter(
            (p) => getComputedStyle(p).opacity === '1',
          ).length,
      )
    expect(await shown()).toBe(0)
    expect(await page.locator('.ip-posy .ip-ghost path').count()).toBe(158)
    await asks.first().click()
    expect(await asks.first().getAttribute('aria-expanded')).toBe('true')
    expect(await page.locator('.ip-ans').first().isVisible()).toBe(true)
    await expect.poll(shown, { timeout: 10_000 }).toBe(Math.ceil(158 / n))
    expect(await page.locator('.ip-posy .ip-w3').evaluate((e) => getComputedStyle(e).opacity)).toBe('0')
    for (let i = 1; i < n; i++) await asks.nth(i).click()
    await expect.poll(shown, { timeout: 10_000 }).toBe(158)
    await expect
      .poll(() => page.locator('.ip-posy .ip-w4').evaluate((e) => getComputedStyle(e).opacity), {
        timeout: 10_000,
      })
      .toBe('1')
    // A second tap folds the answer away again.
    await asks.first().click()
    expect(await page.locator('.ip-ans').first().isVisible()).toBe(false)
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
    await toTop(page, '#rsvp')
    await page.locator('#ip-name').fill('Asha')
    const coming = page.locator('.ip-pick input[value="coming"]')
    for (let i = 0; i < (await coming.count()); i++) await coming.nth(i).check({ force: true })
    await page.locator('[data-step="1"]').click()
    expect(await page.locator('.ip-step input').inputValue()).toBe('2')
    await page.getByRole('button', { name: 'Send reply' }).click()
    await page.waitForSelector('.ip-petal', { state: 'attached', timeout: 15_000 })
    expect(await page.locator('.ip-petal').count()).toBe(34)
    await page.waitForSelector('.ip-done:not([hidden])', { timeout: 15_000 })
    expect(await page.locator('.ip-doneHead').textContent()).toBe('See you there!')
    expect(await page.locator('.ip-doneText').textContent()).toBe('Your reply is in, Asha.')
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    // The petals fall away in three seconds; then Linksmyevent's thank-you scene comes, in this design's art.
    await expect.poll(() => page.locator('.ip-petal').count(), { timeout: 10_000 }).toBe(0)
    await page.waitForSelector('.lme-ty .ipy-pair', { timeout: 10_000 })
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('"Can’t come" gets the kit’s other words and no petals', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    await page.route('**/_rsvp', (route) =>
      route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) }),
    )
    await page.locator('#ip-name').fill('Ravi')
    const no = page.locator('.ip-pick input[value="no"]')
    for (let i = 0; i < (await no.count()); i++) await no.nth(i).check({ force: true })
    await page.getByRole('button', { name: 'Send reply' }).click()
    await page.waitForSelector('.ip-done:not([hidden])', { timeout: 15_000 })
    expect(await page.locator('.ip-doneHead').textContent()).toBe('Thank you for telling us')
    expect(await page.locator('.ip-doneText').textContent()).toBe("We'll miss you, Ravi.")
    expect(await page.locator('.ip-petal').count()).toBe(0)
    await page.context().close()
  }, 60_000)

  it('counts down every second, and "Save the date" gives a calendar file for the whole day', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce', acceptDownloads: true })
    expect(await page.locator('.ip-cell:not([hidden])').count()).toBe(4)
    const secs = page.locator('.ip-cell b').nth(3)
    const first = await secs.innerText()
    await expect.poll(() => secs.innerText(), { timeout: 5_000 }).not.toBe(first)
    const [file] = await Promise.all([page.waitForEvent('download'), page.locator('.ip-save').click()])
    expect(file.suggestedFilename()).toBe('invitation.ics')
    const stream = await file.createReadStream()
    let text = ''
    for await (const chunk of stream) text += String(chunk)
    expect(text).toContain('DTSTART;VALUE=DATE:20270214')
    expect(text).toContain('DTEND;VALUE=DATE:20270215')
    expect(text).toContain('SUMMARY:Wedding: Priya & Rahul')
    await page.context().close()
  }, 60_000)

  it('a key press on a photo opens Linksmyevent’s viewer', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    await page.locator('.ip-grid button').first().focus()
    await page.keyboard.press('Enter')
    await page.waitForSelector('.lme-viewer[open]', { timeout: 5_000 })
    await page.context().close()
  }, 60_000)

  it('with less motion: no opening, nothing hidden, every drawing whole and the line already round each date', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.ip-opening').count()).toBe(0)
    expect(await locked(page)).toBe(false)
    for (const sel of [
      '.ip-cover h1',
      '.ip-hosts',
      '.ip-stop .ip-in',
      '.ip-card',
      '.ip-form',
      '.ip-wash',
      '.ip-art1 .ip-lines path',
      '.ip-posy .ip-real path',
      '.ip-medal span',
    ])
      expect(
        await page
          .locator(sel)
          .first()
          .evaluate((e) => getComputedStyle(e).opacity),
      ).toBe('1')
    expect(await page.locator('.ip-ink').count()).toBe(0)
    expect(await page.locator('.ip-guide').count()).toBe(0)
    expect(
      await page.locator('#ip-draw path').evaluate((e) => parseFloat(getComputedStyle(e).strokeDashoffset)),
    ).toBe(0)
    expect(await page.locator('.ip-line').getAttribute('d')).toMatch(/^M[\d.]+,-4 C/)
    // The answers still open on a tap.
    await page.locator('.ip-ask').first().click()
    expect(await page.locator('.ip-ans').first().isVisible()).toBe(true)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('shrinks very long names until the opening, the cover and the closing hold them, with no sideways scroll', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({}, 'long-names.json')
    await page.waitForFunction(() => document.documentElement.classList.contains('ip-locked'))
    const fits = (sel: string) =>
      page
        .locator(sel)
        .evaluate(
          (e) =>
            e.scrollWidth <= e.clientWidth + 1 &&
            [...e.querySelectorAll(':scope > span')].every((s) => s.scrollWidth <= e.clientWidth + 1),
        )
    expect(await fits('.ip-onames')).toBe(true)
    expect(
      await page.locator('.ip-onames').evaluate((e) => (e as HTMLElement).offsetHeight),
    ).toBeLessThanOrEqual(844 * 0.27)
    await skipOpening(page)
    expect(await fits('.ip-cover h1')).toBe(true)
    expect(
      await page.locator('.ip-cover h1').evaluate((e) => (e as HTMLElement).offsetHeight),
    ).toBeLessThanOrEqual(210)
    expect(await fits('.ip-closing h2')).toBe(true)
    expect(await sideways(page)).toBe(0)
    await page.context().close()
  }, 60_000)

  it('without JavaScript: no opening, and the names, the functions, the dress answers and the reply form are there', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ javaScriptEnabled: false })
    expect(await page.locator('.ip-opening').isVisible()).toBe(false)
    expect(await page.locator('.ip-cover h1').isVisible()).toBe(true)
    expect(await page.locator('.ip-stop').count()).toBe(5)
    expect(await page.locator('.ip-ans').first().isVisible()).toBe(true)
    expect(await page.locator('.ip-posy').evaluate((e) => (e as HTMLElement).offsetHeight)).toBeGreaterThan(
      300,
    )
    expect(await page.locator('form[data-rsvp] button[type=submit]').isVisible()).toBe(true)
    await page.context().close()
  }, 60_000)
})
