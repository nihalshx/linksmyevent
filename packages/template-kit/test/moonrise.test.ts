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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'moonrise')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/moonrise@1.0.0/assets'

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

/** The star figure of each function, in order: its first line tells the five apart. */
const figures = (html: string) =>
  [...html.matchAll(/<svg class="mr-fig"[^>]*><line x1="(\d+)" y1="(\d+)"/g)].map((m) => `${m[1]},${m[2]}`)
/** The big pieces of the page, from top to bottom. */
const pieces = (html: string) =>
  [
    ...html.matchAll(
      /<(?:section|div|footer) class="(?:mr-sec )?mr-(cover|portrait|countdown|story|functions|passage|venue|dress|reply|wishbox|photos|live|links|faq|closing|slot-foot)\b/g,
    ),
  ].map((m) => m[1])
/** A heading as the kit writes it: each word in its own span. */
const lit = (t: string) =>
  `<h2 class="mr-lit" aria-label="${t}">${t
    .split(' ')
    .map((w) => `<span class="mr-w">${w}</span>`)
    .join(' ')}</h2>`

describe('Moonrise (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, options: Partial<Parameters<typeof renderLocal>[2]> = {}) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...options })
  const html = draw(content)

  it('opens with the owner’s film behind the names and the date in live letters, one button and Skip', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain(`poster="${ASSETS}/opening.webp"`)
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain(
      '<div class="mr-ocopy"><p>The wedding of</p><div class="mr-onames mr-fit2"><span>Priya</span> <span class="mr-amp">&amp;</span> <span>Rahul</span></div><p class="mr-odate">Sunday, 14 February 2027</p></div>',
    )
    expect(html).toContain('<button type="button" class="mr-btn mr-oopen">Open invitation</button>')
    expect(html).toContain('<button type="button" class="mr-oskip" hidden>Skip</button>')
    expect(html).toContain('data-part="envelope"')
    expect(draw({ ...content, occasion: 'engagement' })).toContain('<p>The engagement of</p>')
    expect(draw({ ...content, occasion: 'anniversary' })).toContain('<p>The anniversary of</p>')
    // The couple's preview rests on the page: no opening.
    const preview = draw(content, { preview: 'page' })
    expect(preview).not.toContain('class="mr-opening"')
    expect(preview).toContain('class="mr-sec mr-cover"')
  })

  it('writes the hosts, the names, the tagline and the date in the sky over the palace on the lake', () => {
    expect(html).toContain(
      '<p class="mr-hosts mr-rise" data-part="above-names">With the blessings of the Menon and Nair families</p>',
    )
    expect(html).toContain(
      '<h1 class="mr-fit" data-part="names"><span>Priya</span> <span class="mr-amp">&amp;</span> <span>Rahul</span></h1>',
    )
    expect(html).toContain('<p class="mr-rise">Two families, one celebration</p>')
    expect(html).toContain('<p class="mr-date mr-rise" data-part="date">Sunday, 14 February 2027</p>')
    const cover = html.match(/<section class="mr-sec mr-cover".*?<\/section>/s)?.[0] ?? ''
    expect(cover).toContain(`<img class="mr-branch" src="${ASSETS}/branch.webp"`)
    expect(cover).toContain(`<img class="mr-palace" src="${ASSETS}/palace.webp"`)
    expect(cover).toContain('<canvas class="mr-water" aria-hidden="true"></canvas>')
    expect(cover).toContain(`<img class="mr-pond" src="${ASSETS}/pond.webp"`)
    expect(cover).toContain('<i class="mr-moon0"></i>')
    expect(cover.match(/<div class="mr-swan mr-s[12]" aria-hidden="true">/g)).toHaveLength(2)
    // One sky for the whole page, behind everything.
    expect(html.match(/<canvas class="mr-sky" aria-hidden="true"><\/canvas>/g)).toHaveLength(1)
    const one = draw({ ...content, people: { primary: 'Anjali' }, cover: {} })
    expect(one).toContain('<h1 class="mr-fit" data-part="names"><span>Anjali</span></h1>')
    expect(one).not.toContain('class="mr-hosts')
    expect(one).not.toContain('<p class="mr-rise">')
  })

  it('sets the cover photo in a gold arch under the cover, and leaves that part out when there is none', () => {
    expect(html).toMatch(
      /<section class="mr-sec mr-portrait"><div class="mr-arch"><div class="mr-pane"><img src="[^"]+"/,
    )
    expect(html).toContain('<svg viewBox="0 0 300 402" aria-hidden="true"><path d="M10 398V170')
    const bare = draw({ ...content, cover: {} })
    expect(bare).not.toContain('class="mr-sec mr-portrait"')
    // None of the kit's sample photos of people is shipped, and no font or animation file.
    for (const name of Object.keys(bundle.assets)) expect(name).toMatch(/^assets\/[\w-]+\.(webp|mp4)$/)
    for (const name of ['a', 'b', 'c', 'd'])
      expect(Object.keys(bundle.assets)).not.toContain(`assets/${name}.webp`)
  })

  it('gives each function one of the kit’s five star figures in turn, its day and its hours', () => {
    // lotus, bird, arch, lamp, crown
    expect(figures(html)).toEqual(['75,110', '8,26', '26,108', '10,64', '14,100'])
    expect(html).toContain('<h3>Haldi</h3><p><b>Fri, 12 Feb</b><br>9:00 am to 12:00 pm</p>')
    // A function with no end shows only when it starts.
    expect(html).toContain('<h3>Mehendi</h3><p><b>Fri, 12 Feb</b><br>4:00 pm</p>')
    expect(html).toContain(lit('The celebrations'))
    expect(draw({ ...content, occasion: 'engagement' })).toContain(lit('The celebration'))
    expect(figures(draw(named(content, ['Wedding'])))).toEqual(['75,110'])
    const eight = figures(draw(named(content, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'])))
    expect(eight).toHaveLength(8)
    expect(eight[5]).toBe(eight[0])
    // The dotted route and the comet that flies it.
    expect(html).toContain('<mask id="mr-draw" maskUnits="userSpaceOnUse">')
    expect(html).toContain('<div class="mr-comet" aria-hidden="true"></div>')
  })

  it('the lake after the celebrations: the moon’s place, the boat with its reflection and nine lamps', () => {
    const lake = html.match(/<div class="mr-passage" aria-hidden="true">.*?<\/div>\s*<\/div>/s)?.[0] ?? ''
    expect(lake).toContain('<i class="mr-moon1"></i><i class="mr-path"></i>')
    expect(lake.match(new RegExp(`src="${ASSETS}/boat.webp"`, 'g'))).toHaveLength(2)
    const lamps = [...html.matchAll(/<i class="mr-diya" style="left:([\d.]+)%;bottom:(\d+)px"><\/i>/g)]
    expect(lamps).toHaveLength(9)
    // The kit's own places: 4 + i × 11.5 % across, 12 + (i × 37) mod 60 px up.
    expect(lamps.map((m) => Number(m[1]))).toEqual([4, 15.5, 27, 38.5, 50, 61.5, 73, 84.5, 96])
    expect(lamps.map((m) => Number(m[2]))).toEqual([12, 49, 26, 63, 40, 17, 54, 31, 68])
  })

  it('“Where to find us”: an arched card for each function with its place, directions and the calendar', () => {
    const cards = [...html.matchAll(/<article class="mr-card mr-in">.*?<\/article>/gs)].map((m) => m[0])
    expect(cards).toHaveLength(content.functions.length)
    expect(cards[0]).toContain(
      '<h3>Haldi</h3><p>Friday, 12 February 2027<br>9:00 am to 12:00 pm</p><p class="mr-place">Menon House</p>',
    )
    expect(cards[0]).toContain('>Directions</a>')
    expect(cards[0]).toContain('href="/_ics/evt_preview/fn_haldi0001.ics" download')
    expect(cards[0]).toContain('>Add to calendar</a>')
    expect(cards[2]).toContain('<p><em>Dinner will be served from 8 pm.</em></p>')
    expect(html).toContain(lit('Where to find us'))
    // The couple's switch (a live Google map on each card) draws nothing without a map key: the card stays whole.
    expect(html).not.toContain('<iframe')
    const mapped = draw(switched(content, { liveMap: true }))
    expect(mapped).not.toContain('<iframe src=""')
    expect(mapped.match(/>Directions<\/a>/g)).toHaveLength(content.functions.length)
  })

  it('what to wear: a lotus of twelve petals only for functions with a dress code, and the couple’s switch hides the colour dots', () => {
    const blooms = [...html.matchAll(/<button type="button" class="mr-bloom mr-in".*?<\/button>/gs)].map(
      (m) => m[0],
    )
    expect(blooms).toHaveLength(content.functions.filter((f) => f.dressCode).length)
    expect(blooms[0]).toContain('aria-expanded="false"')
    expect(blooms[0]!.match(new RegExp(`<img src="${ASSETS}/petal.webp"`, 'g'))).toHaveLength(12)
    expect(blooms[0]).toContain('class="mr-l0" data-a="-74" data-s="0.9"')
    expect(blooms[0]).toContain('class="mr-l2" data-a="0" data-s="0.74"')
    expect(blooms[0]).toContain('<strong>Haldi</strong><span class="mr-ans">Yellow</span>')
    expect(html).toContain('<div class="mr-pool">')
    expect(html).toContain('<div class="mr-dots" aria-hidden="true">')
    const solo = draw({
      ...content,
      functions: content.functions.map((f, i) => ({ ...f, dressCode: i === 0 ? 'Yellows' : undefined })),
    })
    expect(solo).toContain('<div class="mr-pool mr-solo">')
    const hidden = draw(switched(content, { dressColours: false }))
    expect(hidden).toContain('class="mr-pool"')
    expect(hidden).not.toContain('class="mr-dots"')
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
      'passage',
      'venue',
      'dress',
      'reply',
      'wishbox',
      'photos',
      'live',
      'links',
      'faq',
      'closing',
      'slot-foot',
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
      'passage',
      'venue',
      'dress',
      'reply',
      'wishbox',
      'photos',
      'closing',
      'slot-foot',
    ])
    // Nothing is left over, and Linksmyevent's own thank-you card is still there, once.
    expect(mixed).not.toContain('<!--mr:')
    expect(mixed.match(/<dialog class="lme-ty-card"/g)).toHaveLength(1)
    expect(html.lastIndexOf('<dialog class="lme-ty-card"')).toBeGreaterThan(html.indexOf('</main>'))
    // The closing: the names, the sun, the palace with its reflection and the two swans that meet.
    const closing = html.match(/<section class="mr-sec mr-closing".*?<\/section>/s)?.[0] ?? ''
    expect(closing).toContain(
      '<h2 class="mr-fit"><span>Priya</span> <span class="mr-amp">&amp;</span> <span>Rahul</span></h2>',
    )
    expect(closing).toContain('<i class="mr-sun"></i>')
    expect(closing).toContain('<div class="mr-swan mr-e1" aria-hidden="true"><div><div>')
    expect(closing).toContain('<div class="mr-swan mr-e2" aria-hidden="true"><div><div class="mr-fl">')
    // The strip with "Report this page" stands under the lake, the place the kit keeps for it.
    const foot = html.match(/<footer class="mr-slot-foot">.*?<\/footer>/s)?.[0] ?? ''
    expect(foot).toContain('Report this page')
    expect(html.indexOf('<footer class="mr-slot-foot">')).toBeLessThan(html.indexOf('</main>'))
  })

  it('tells the story in one piece that keeps the couple’s own line breaks, with the photo in a smaller arch', () => {
    expect(html).toContain(lit('How it started'))
    expect(html).toMatch(/<div class="mr-arch mr-small"><div class="mr-pane"><img src="[^"]+"/)
    const story = draw({
      ...content,
      story: { text: 'We met at a wedding.\n\nHe offered me jalebi.' },
    })
    expect(story).toContain(lit('Our story'))
    expect(story).toContain('<p class="mr-in mr-tale">We met at a wedding.\n\nHe offered me jalebi.</p>')
    expect(story).not.toContain('mr-arch mr-small')
    // No words and no photo: no story.
    expect(draw({ ...content, story: { text: '' } })).not.toContain('id="story"')
  })

  it('shows the first six photos, one wide and then two side by side; the rest open in the viewer', () => {
    const shown = (h: string) => [
      ...h.matchAll(/<button type="button" class="mr-in" aria-label="Open photo: /g),
    ]
    expect(shown(html)).toHaveLength(content.album.photos.length)
    expect(html).not.toContain('class="mr-plus"')
    expect(html).not.toContain('mr-btn mr-viewall')
    const nine = draw(album(content, 9))
    expect(shown(nine)).toHaveLength(6)
    expect(nine).toContain('<span class="mr-plus">+3</span>')
    expect(nine).toContain('<button type="button" class="mr-btn mr-viewall">View all 9 photos</button>')
    expect(draw(album(content, 0))).not.toContain('id="album"')
  })

  it('keeps the reply form the renderer expects, in the kit’s words and arched panel, with the wishes after it', () => {
    expect(html).toContain('<div class="mr-panel"><form class="mr-form" data-rsvp')
    expect(html).toContain(lit('Will you be there?'))
    expect(html).toContain('<p class="mr-in">Say yes, and send a lantern up for us</p>')
    expect(html).toContain('<legend>Haldi, Fri, 12 Feb</legend>')
    expect(html).toContain('name="fn-fn_haldi0001" value="coming" data-fn="fn_haldi0001"')
    expect(html).toContain("<span>Can't come</span>")
    expect(html).toContain('data-when-coming')
    expect(html).toContain('data-stepper')
    expect(html).toContain('data-turnstile')
    expect(html).toContain('data-rsvp-status')
    expect(html).toContain('<button class="mr-btn mr-send" type="submit">Send reply</button>')
    expect(html).toContain('<div class="mr-done" tabindex="-1" hidden>')
    expect(html).toContain('<div class="mr-sec mr-wishbox"><section id="lme-wishes"')
    // Wishes without a reply still stand in the same place.
    const only = draw(ordered(content, ['cover', 'functions', 'album', 'footer']))
    if (only.includes('lme-wishes'))
      expect(pieces(only)).toEqual([
        'cover',
        'portrait',
        'functions',
        'passage',
        'venue',
        'dress',
        'wishbox',
        'photos',
        'closing',
        'slot-foot',
      ])
  })

  it('counts down under the moon’s place, with “Save the date”, and the countdown is gone after the day', () => {
    expect(html).toMatch(/class="mr-sec mr-countdown" id="countdown"[^>]*data-mr-clock="[^"]+"/)
    expect(html).toContain(lit('Until the big day'))
    expect(html).toContain('<div class="mr-moonslot" aria-hidden="true"></div>')
    expect(html.match(/<div class="mr-cell">/g)).toHaveLength(4)
    for (const u of ['days', 'hours', 'mins', 'secs']) expect(html).toContain(`<small>${u}</small>`)
    expect(html).toContain('<p class="mr-in mr-small">The moon fills as the day comes closer</p>')
    // "Save the date" keeps the first function of the day itself.
    expect(html).toContain(
      '<a class="mr-btn" href="/_ics/evt_preview/fn_wedding001.ics" download>Save the date</a>',
    )
    expect(draw({ ...content, occasion: 'engagement' })).toContain(lit('Until we get engaged'))
    expect(draw({ ...content, occasion: 'anniversary' })).toContain(lit('Until we celebrate'))
    expect(draw(content, { now: new Date('2027-03-01T06:00:00Z') })).not.toContain('id="countdown"')
  })

  it('uses the kit’s letters for the couple’s two font choices, and the kit’s two colour sets', () => {
    expect(html).toMatch(/<html[^>]*data-mr-palette="moonrise">/)
    expect(html).not.toMatch(/<html[^>]*data-mr-fonts/)
    expect(draw({ ...content, look: { ...content.look, fonts: 'easy' } })).toMatch(
      /<html[^>]*data-mr-fonts="elders">/,
    )
    expect(draw({ ...content, look: { ...content.look, fonts: 'modern' } })).toMatch(
      /<html[^>]*data-mr-fonts="modern">/,
    )
    expect(draw(content, { palette: 'emerald' })).toMatch(/<html[^>]*data-mr-palette="emerald"/)
    expect(bundle.manifest.palettes.map((p) => p.id)).toEqual(['moonrise', 'emerald'])
  })

  it('escapes the couple’s words everywhere, marks included', () => {
    const sly = draw({
      ...content,
      people: { primary: '<!--mr:bye-->', secondary: '<b>x</b>' },
      story: { heading: '<!--mr:end-->', text: '<script>1</script>' },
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
  palette?: string,
): Promise<{ page: Page; errors: string[] }> {
  const context = await browser!.newContext({ viewport: { width: 390, height: 844 }, ...options })
  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  // A page the samples do not hold: the same preview server, with this content drawn in its place.
  if (change || palette)
    await page.route('**/render?*', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: renderLocal(buildBundle(dir), (change ?? ((c) => c))(loadSample(sample)), {
          origin: 'http://localhost',
          ...(palette ? { palette } : {}),
        }),
      }),
    )
  await page.goto(base + sample, { waitUntil: 'load' })
  return { page, errors }
}
const locked = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('mr-locked'))
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
/** The button breathes while it waits, so the tap is sent straight to it. */
const tapOpen = async (page: Page) => {
  await page.waitForSelector('.mr-opening.mr-on')
  await page.locator('.mr-oopen').dispatchEvent('click')
}
const skipOpening = async (page: Page) => {
  await tapOpen(page)
  await page.locator('.mr-oskip').dispatchEvent('click')
  await page.waitForSelector('.mr-opening', { state: 'detached', timeout: 10_000 })
}
const number = (page: Page, sel: string, prop: string) =>
  page
    .locator(sel)
    .first()
    .evaluate((e, p) => parseFloat(getComputedStyle(e).getPropertyValue(p)), prop)
/** The colour of the sky at its very top, where no star, cloud or lantern is drawn over it: [r, g, b]. */
const skyTop = (page: Page) =>
  page.locator('.mr-sky').evaluate((c: HTMLCanvasElement) => {
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, 1).data
    // The middle value of the row, so one star on the first line cannot change it.
    const mid = (k: number) => {
      const v: number[] = []
      for (let i = k; i < d.length; i += 4) v.push(d[i]!)
      return v.sort((a, b) => a - b)[v.length >> 1]!
    }
    return [mid(0), mid(1), mid(2)]
  })
/** How many pixels of a canvas are painted at all. */
const painted = (page: Page, sel: string) =>
  page.locator(sel).evaluate((c: HTMLCanvasElement) => {
    if (!c.width || !c.height) return 0
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
    let n = 0
    for (let i = 3; i < d.length; i += 4) if (d[i]! > 40) n++
    return n
  })
const near = (a: number[], b: number[], by = 6) => a.every((v, i) => Math.abs(v - b[i]!) <= by)
const toClosing = (page: Page) =>
  page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))

describe('Moonrise in a browser', () => {
  it('waits behind the names, plays the whole film on the tap, then melts into the cover and the names glow in', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('mr-locked'))
    expect(await page.locator('.mr-onames').innerText()).toContain('Priya')
    expect(await page.locator('.mr-odate').innerText()).toBe('Sunday, 14 February 2027')
    // The names keep inside the screen.
    expect(
      await page
        .locator('.mr-onames')
        .evaluate((e) => [...e.querySelectorAll('span')].every((s) => s.scrollWidth <= e.clientWidth + 1)),
    ).toBe(true)
    // The page cannot scroll while the opening is up.
    await page.mouse.wheel(0, 600)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    const started = Date.now()
    await tapOpen(page)
    expect(await page.locator('.mr-oopen').isDisabled()).toBe(true)
    expect(await page.locator('.mr-oskip').getAttribute('hidden')).toBeNull()
    const film = page.locator('.mr-film')
    expect(await film.evaluate((v: HTMLVideoElement) => v.muted)).toBe(true)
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
    await page.waitForSelector('.mr-opening', { state: 'detached', timeout: 30_000 })
    // The kit plays the film to 0.9 s before its end (6.4 s), then melts into the cover over 0.9 s. A browser
    // that cannot play the film goes to the page instead.
    if (plays) expect(Date.now() - started).toBeGreaterThan(5_800)
    expect(await locked(page)).toBe(false)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    // The names glow into view, one after the other, and the lines under them follow.
    await expect.poll(() => number(page, '.mr-cover h1 > span', 'opacity'), { timeout: 10_000 }).toBe(1)
    await expect.poll(() => number(page, '.mr-cover .mr-date', 'opacity'), { timeout: 10_000 }).toBe(1)
    // The palace is lit and its reflection ripples on the water.
    await expect.poll(() => number(page, '.mr-cover .mr-palace', 'opacity'), { timeout: 10_000 }).toBe(1)
    expect(await painted(page, '.mr-cover .mr-water')).toBeGreaterThan(5_000)
    const one = await page.locator('.mr-cover .mr-water').evaluate((c: HTMLCanvasElement) => c.toDataURL())
    await page.waitForTimeout(400)
    expect(
      await page.locator('.mr-cover .mr-water').evaluate((c: HTMLCanvasElement) => c.toDataURL()),
    ).not.toBe(one)
    // The two swans glide in to their places (7 and 8.5 s).
    await expect
      .poll(
        () =>
          page
            .locator('.mr-s2')
            .evaluate((e) => Math.abs(new DOMMatrixReadOnly(getComputedStyle(e).transform).e)),
        { timeout: 15_000 },
      )
      .toBeLessThan(1)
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

  it('as the guest scrolls: the sky turns from sunset to night, the comet draws the route, and dawn breaks on the last screen', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    // The cover sits just after sunset (the kit's 0.42 between its sunset and night colours).
    await expect.poll(async () => near(await skyTop(page), [33, 27, 72]), { timeout: 10_000 }).toBe(true)
    const before = await number(page, '.mr-trail mask path', 'stroke-dashoffset')
    expect(before).toBeGreaterThan(500)
    await page.evaluate(() => {
      const list = document.querySelector('.mr-trail')!
      window.scrollTo(0, list.getBoundingClientRect().bottom + window.scrollY - 300)
    })
    // Night: the kit's #0D0F2E at the top of the sky.
    await expect.poll(async () => near(await skyTop(page), [13, 15, 46]), { timeout: 10_000 }).toBe(true)
    await expect
      .poll(() => number(page, '.mr-trail mask path', 'stroke-dashoffset'), { timeout: 10_000 })
      .toBeLessThan(before * 0.2)
    // The comet leads the line: it has left the top of the route.
    expect(
      await page.locator('.mr-comet').evaluate((e) => new DOMMatrixReadOnly(getComputedStyle(e).transform).f),
    ).toBeGreaterThan(300)
    // Each star figure has come out and its lines are joined.
    await expect
      .poll(
        () =>
          page
            .locator('.mr-stop')
            .last()
            .locator('.mr-fig line')
            .last()
            .evaluate((e) => parseFloat(getComputedStyle(e).strokeDashoffset)),
        { timeout: 10_000 },
      )
      .toBe(0)
    // Each heading lights up word by word as it arrives, and is left clean.
    await expect
      .poll(
        () =>
          page.locator('.mr-functions h2 .mr-w').evaluateAll((w) => w.every((e) => !e.getAttribute('style'))),
        { timeout: 10_000 },
      )
      .toBe(true)
    // The gold arch has drawn itself around the cover photo.
    await expect
      .poll(() => number(page, '.mr-portrait .mr-arch svg path', 'stroke-dashoffset'), { timeout: 10_000 })
      .toBe(0)
    await expect.poll(() => number(page, '.mr-portrait .mr-pane', 'opacity'), { timeout: 10_000 }).toBe(1)
    await toClosing(page)
    // Dawn: the kit's #8FA9D6 at the top of the sky, the sun up and the names shown in the dawn's dark colour.
    await expect.poll(async () => near(await skyTop(page), [143, 169, 214]), { timeout: 15_000 }).toBe(true)
    await expect.poll(() => number(page, '.mr-sun', 'opacity'), { timeout: 10_000 }).toBeGreaterThan(0.98)
    await expect.poll(() => number(page, '.mr-closing h2 > span', 'opacity'), { timeout: 10_000 }).toBe(1)
    expect(await page.locator('.mr-closing h2').evaluate((e) => getComputedStyle(e).color)).toBe(
      'rgb(74, 33, 80)',
    )
    expect(await painted(page, '.mr-closing .mr-water')).toBeGreaterThan(5_000)
    // The two swans meet.
    await expect
      .poll(
        () =>
          page
            .locator('.mr-e1')
            .evaluate((e) => Math.abs(new DOMMatrixReadOnly(getComputedStyle(e).transform).e)),
        { timeout: 15_000 },
      )
      .toBeLessThan(1)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('the Emerald colour set paints its own sky', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' }, SAMPLE, undefined, 'emerald')
    await page.evaluate(() => window.scrollTo(0, 2000))
    // Night in Emerald: the kit's #061A26.
    await expect.poll(async () => near(await skyTop(page), [6, 26, 38]), { timeout: 10_000 }).toBe(true)
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(6, 26, 38)')
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('once the reply is saved the kit’s words take the form’s place and a yes sends up one large lantern', async (ctx) => {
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
    await page.locator('#mr-name').fill('Asha')
    const coming = page.locator('.mr-pick input[value="coming"]')
    for (let i = 0; i < (await coming.count()); i++) await coming.nth(i).check({ force: true })
    await page.locator('[data-step="1"]').click()
    expect(await page.locator('.mr-step input').inputValue()).toBe('2')
    await page.getByRole('button', { name: 'Send reply' }).click()
    await page.waitForSelector('.mr-done:not([hidden])', { timeout: 15_000 })
    // One large lantern, with no name on it.
    expect(await page.locator('.mr-mine').count()).toBe(1)
    expect(await page.locator('.mr-mine img').getAttribute('src')).toBe(`${ASSETS}/lantern.webp`)
    expect(await page.locator('.mr-mine').innerText()).toBe('')
    expect(await page.locator('.mr-doneHead').textContent()).toBe('See you there!')
    expect(await page.locator('.mr-doneText').textContent()).toBe('Your reply is in, Asha.')
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    // The guest stays with the reply, though the long form above the page's rest is gone.
    expect(
      await page.evaluate(() => Math.abs(document.querySelector('#rsvp')!.getBoundingClientRect().top)),
    ).toBeLessThan(3)
    // The lantern rises: it is higher three seconds later.
    const y = () =>
      page.locator('.mr-mine').evaluate((e) => new DOMMatrixReadOnly(getComputedStyle(e).transform).f)
    const low = await y()
    await page.waitForTimeout(3000)
    expect(await y()).toBeLessThan(low - 20)
    // Then Linksmyevent's thank-you scene, in this design's art; the lantern is swept away after its 7 s.
    const back = page.locator('.lme-ty-back').first()
    await back.waitFor({ state: 'visible', timeout: 12_000 })
    await page.waitForSelector('.mr-mine', { state: 'detached', timeout: 10_000 })
    await back.click()
    // "Change my reply" brings the form back.
    await page.locator('.mr-again').click()
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(true)
    expect(await page.locator('.mr-done').isVisible()).toBe(false)
    // A "no" is thanked in the kit's other words, with no lantern.
    const no = page.locator('.mr-pick input[value="no"]')
    for (let i = 0; i < (await no.count()); i++) await no.nth(i).check({ force: true })
    await page.locator('form[data-rsvp] button[type=submit]').click()
    await page.waitForSelector('.mr-done:not([hidden])', { timeout: 15_000 })
    expect(await page.locator('.mr-doneHead').textContent()).toBe('Thank you for telling us')
    expect(await page.locator('.mr-doneText').textContent()).toBe("We'll miss you, Asha.")
    expect(await page.locator('.mr-mine').count()).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('a tapped lotus opens its twelve petals and shows the dress code, and closes again', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await skipOpening(page)
    await page.evaluate(() => {
      const el = document.querySelector('.mr-dress')!
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY })
    })
    const bloom = page.locator('.mr-bloom').first()
    const turn = () =>
      bloom
        .locator('img')
        .first()
        .evaluate((e) => {
          const m = new DOMMatrixReadOnly(getComputedStyle(e).transform)
          return Math.round((Math.atan2(m.b, m.a) * 180) / Math.PI)
        })
    // Closed, the outer petal leans a tenth of its way (-74° × 0.1).
    expect(await turn()).toBe(-7)
    await bloom.click()
    expect(await bloom.getAttribute('aria-expanded')).toBe('true')
    await expect.poll(turn, { timeout: 5_000 }).toBe(-74)
    await expect.poll(() => number(page, '.mr-bloom .mr-ans', 'opacity'), { timeout: 5_000 }).toBe(1)
    await bloom.click()
    expect(await bloom.getAttribute('aria-expanded')).toBe('false')
    await expect.poll(turn, { timeout: 5_000 }).toBe(-7)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('counts down every second, and the moon over it is drawn on the sky', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    const secs = page.locator('[data-u="secs"]')
    const first = await secs.innerText()
    expect(first).toMatch(/^\d\d$/)
    await expect.poll(() => secs.innerText(), { timeout: 5_000 }).not.toBe(first)
    expect(Number(await page.locator('[data-u="days"]').innerText())).toBeGreaterThanOrEqual(0)
    // The moon: the sky is much brighter at the lit edge of the moon's place than beside it.
    await page.evaluate(() => {
      const el = document.querySelector('.mr-moonslot')!
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 300 })
    })
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const c = document.querySelector<HTMLCanvasElement>('.mr-sky')!
            const b = document.querySelector('.mr-moonslot')!.getBoundingClientRect()
            const k = c.width / c.clientWidth
            const g = c.getContext('2d')!
            const at = (x: number, y: number) => {
              const d = g.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data
              return d[0]! + d[1]! + d[2]!
            }
            const y = b.top + b.height / 2
            return at(b.right - 4, y) - at(b.right + 90, y)
          }),
        { timeout: 10_000 },
      )
      .toBeGreaterThan(200)
    await page.context().close()
  }, 60_000)

  it('more than six photos: the sixth and “View all photos” open Linksmyevent’s viewer on every photo', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' }, SAMPLE, (c) => album(c, 9))
    expect(await page.locator('.mr-grid button').count()).toBe(6)
    expect(await page.locator('.mr-plus').innerText()).toBe('+3')
    await page.locator('.mr-viewall').click()
    await page.waitForSelector('.lme-viewer[open]')
    expect(await page.locator('.lme-viewer .lme-count').innerText()).toContain('9')
    await page.keyboard.press('Escape')
    await page.waitForSelector('.lme-viewer', { state: 'detached' })
    // A key press on a photo's button opens it too.
    await page.locator('.mr-grid button').nth(1).focus()
    await page.keyboard.press('Enter')
    await page.waitForSelector('.lme-viewer[open]')
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('with less motion: no opening, nothing hidden or moving, the route is drawn, and dawn waits until the words above are gone', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' })
    await page.waitForSelector('.mr-opening', { state: 'detached' })
    expect(await locked(page)).toBe(false)
    for (const sel of [
      '.mr-cover h1 > span',
      '.mr-hosts',
      '.mr-cover .mr-palace',
      '.mr-pane',
      '.mr-cell',
      '.mr-lit .mr-w',
      '.mr-stop .mr-txt',
      '.mr-st > g',
      '.mr-card',
      '.mr-bloom',
      '.mr-form',
      '.mr-grid button',
      '.mr-closing h2 > span',
    ]) {
      const first = page.locator(sel).first()
      expect(await first.evaluate((e) => getComputedStyle(e).opacity), sel).toBe('1')
      expect(await first.evaluate((e) => getComputedStyle(e).filter), sel).toBe('none')
    }
    expect(await number(page, '.mr-trail mask path', 'stroke-dashoffset')).toBe(0)
    expect(await page.locator('.mr-comet').count()).toBe(0)
    // The sky is still: the cover's dusk, the same a moment later.
    expect(near(await skyTop(page), [33, 27, 72])).toBe(true)
    const still = await page.locator('.mr-sky').evaluate((c: HTMLCanvasElement) => c.toDataURL())
    const swan = await page.locator('.mr-s1').evaluate((e) => getComputedStyle(e).transform)
    await page.waitForTimeout(600)
    expect(await page.locator('.mr-sky').evaluate((c: HTMLCanvasElement) => c.toDataURL())).toBe(still)
    expect(await page.locator('.mr-s1').evaluate((e) => getComputedStyle(e).transform)).toBe(swan)
    // The reflection is drawn once, without ripples.
    expect(await painted(page, '.mr-cover .mr-water')).toBeGreaterThan(5_000)
    // A tapped lotus is open at once.
    const bloom = page.locator('.mr-bloom').first()
    await bloom.click()
    expect(await bloom.getAttribute('aria-expanded')).toBe('true')
    // The closing half way up the screen: still night, and its names in the night's light colour.
    await page.evaluate(() => {
      const el = document.querySelector('.mr-closing')!
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 420)
    })
    await expect.poll(async () => near(await skyTop(page), [13, 15, 46]), { timeout: 10_000 }).toBe(true)
    expect(await page.locator('.mr-closing h2').evaluate((e) => getComputedStyle(e).color)).toBe(
      'rgb(255, 226, 180)',
    )
    // At the end: dawn, and the names in the dawn's dark colour.
    await toClosing(page)
    await expect.poll(async () => near(await skyTop(page), [143, 169, 214]), { timeout: 10_000 }).toBe(true)
    expect(await page.locator('.mr-closing h2').evaluate((e) => getComputedStyle(e).color)).toBe(
      'rgb(74, 33, 80)',
    )
    expect(await number(page, '.mr-sun', 'opacity')).toBe(1)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('shrinks very long names until the opening, the cover and the closing hold them, with no sideways scroll and no palace behind the words', async (ctx) => {
    if (!browser) return ctx.skip()
    for (const width of [360, 430]) {
      const { page } = await phone({ viewport: { width, height: 844 } }, 'long-names.json')
      await page.waitForSelector('.mr-opening.mr-on')
      const fits = (sel: string) =>
        page
          .locator(sel)
          .evaluate(
            (e) =>
              e.scrollWidth <= e.clientWidth + 1 &&
              [...e.querySelectorAll('span')].every((s) => s.scrollWidth <= e.clientWidth + 1),
          )
      expect(await fits('.mr-onames')).toBe(true)
      // The opening's names keep to the kit's share of the screen (27% of its height).
      expect(
        await page.locator('.mr-onames').evaluate((e) => e.getBoundingClientRect().height),
      ).toBeLessThanOrEqual(844 * 0.27)
      await skipOpening(page)
      // Once the names have glowed in (they come in a little large) they hold inside the cover.
      await expect.poll(() => fits('.mr-cover h1'), { timeout: 10_000 }).toBe(true)
      expect(
        await page.locator('.mr-cover h1').evaluate((e) => e.getBoundingClientRect().height),
      ).toBeLessThanOrEqual(210)
      // The words end above the palace's roofs (the building stands in the lowest 262 px of the cover).
      expect(
        await page.evaluate(() => {
          const cover = document.querySelector('.mr-cover')!.getBoundingClientRect()
          const words = document.querySelector('.mr-cover .mr-copy')!.getBoundingClientRect()
          return cover.bottom - words.bottom
        }),
        `at ${width}`,
      ).toBeGreaterThanOrEqual(261)
      expect(await fits('.mr-closing h2')).toBe(true)
      expect(await sideways(page), `at ${width}`).toBe(0)
      await page.context().close()
    }
  }, 90_000)

  it('Malayalam names take the kit’s own serif and size', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' }, 'malayalam.json')
    expect(await page.locator('.mr-cover h1 span.mr-indic').count()).toBeGreaterThanOrEqual(2)
    expect(await sideways(page)).toBe(0)
    await page.context().close()
  }, 60_000)

  it('without JavaScript: no opening, and the names, the functions, the dress codes and the reply form are there', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ javaScriptEnabled: false })
    expect(await page.locator('.mr-opening').isVisible()).toBe(false)
    expect(await page.locator('.mr-cover h1').isVisible()).toBe(true)
    expect(await page.locator('.mr-stop').count()).toBe(5)
    expect(await page.locator('.mr-card').count()).toBe(5)
    // Only the days show on the countdown, and each dress code is shown.
    expect(await page.locator('.mr-cell:visible').count()).toBe(1)
    expect(await number(page, '.mr-ans', 'opacity')).toBe(1)
    // The closing stands on a still dawn, so its dark names can be read.
    expect(await page.locator('.mr-closing').evaluate((e) => getComputedStyle(e).backgroundImage)).toContain(
      'linear-gradient',
    )
    expect(await page.locator('form[data-rsvp] button[type=submit]').isVisible()).toBe(true)
    await page.context().close()
  }, 60_000)
})
