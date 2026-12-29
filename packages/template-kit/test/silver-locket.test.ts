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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'silver-locket')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/silver-locket@1.0.0/assets'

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
/** The silver charm each function gets, in order. */
const charms = (html: string) =>
  [...html.matchAll(/<div class="sv-charm"><img src="[^"]*\/fn-(\w+)\.webp"/g)].map((m) => m[1])
/** The big pieces of the page, from top to bottom. */
const pieces = (html: string) =>
  [
    ...html.matchAll(
      /<(?:section|div|footer) class="(?:sv-sec )?(?:sv-band )?sv-(stage|invite|countdown|story|functions|venue|dress|reply|photos|live|links|know|wishbox|closing|made)\b/g,
    ),
  ].map((m) => m[1])
const places = (html: string) =>
  [
    ...html.matchAll(
      /<div class="sv-paper">(?:<span class="sv-fly[^>]*>.*?<\/span>)?<div><p class="sv-for">.*?<\/div>\s*<\/div><\/div>/gs,
    ),
  ].map((m) => m[0])
/** What lies in the hearts' own layer: the two hearts and the butterflies that rest on the cover. */
const hearts = (html: string) =>
  html.match(/<div class="sv-hearts">(.*?)<\/div>\s*(?:<img class="sv-shut"|<div class="sv-flock")/s)?.[1] ??
  ''

describe('Silver Locket (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, options: Partial<Parameters<typeof renderLocal>[2]> = {}) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...options })
  const html = draw(content)

  it('opens on the owner’s film: the closed locket, the names and "Open invitation"', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain(`poster="${ASSETS}/film-start.webp"`)
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain(
      `<img class="sv-shut" src="${ASSETS}/film-start.webp" alt="" width="1080" height="1920">`,
    )
    expect(html).toContain(
      '<div class="sv-opening" data-part="envelope"><p class="sv-names sv-openNames sv-two" aria-hidden="true"><span>Priya</span> <span class="sv-amp">&amp;</span> <span>Rahul</span></p><button class="sv-btn sv-open" type="button">Open invitation</button></div>',
    )
    // The closed locket and the film lie on the cover's own plate, over the hearts, as in the kit.
    const stage = html.match(/<section class="sv-stage".*?<\/section>/s)?.[0] ?? ''
    const plate =
      stage.match(/<div class="sv-plate">.*<div class="sv-flock" aria-hidden="true"><\/div>/s)?.[0] ?? ''
    expect(plate).toContain('<img class="sv-shut"')
    expect(plate).toContain('<video class="sv-film"')
    expect(plate.indexOf('class="sv-hearts"')).toBeLessThan(plate.indexOf('class="sv-shut"'))
    expect(stage).toContain('class="sv-opening"')
    expect(html).not.toContain('<!--open-->')
    expect(html).not.toContain('<!--film-->')
    expect(html).toContain(`href="${ASSETS}/film-start.webp" fetchpriority="high"`)
  })

  it('leaves the opening out of the couple’s preview', () => {
    const preview = draw(content, { preview: 'page' })
    expect(preview).not.toContain('<video')
    expect(preview).not.toContain('class="sv-shut"')
    expect(preview).not.toContain('<div class="sv-opening"')
    expect(preview).toContain('<h1 class="sv-names sv-two" data-part="names">')
    expect(preview).toContain(`href="${ASSETS}/cover.webp" fetchpriority="high"`)
    expect(draw(content, { preview: 'opening' })).toContain('<div class="sv-opening" data-part="envelope">')
  })

  it('writes the hosts, the names, the tagline and the date over the open locket', () => {
    expect(html).toContain(
      `<img class="sv-still" src="${ASSETS}/cover.webp" alt="" width="1080" height="1920"`,
    )
    expect(html).toContain(
      '<p class="sv-hosts" data-part="above-names">With the blessings of the Menon and Nair families</p>',
    )
    expect(html).toContain(
      '<h1 class="sv-names sv-two" data-part="names"><span>Priya</span> <span class="sv-amp">&amp;</span> <span>Rahul</span></h1>',
    )
    expect(html).toContain('<p class="sv-tagline">Two families, one celebration</p>')
    expect(html).toContain('<p class="sv-date" data-part="date">Sunday, 14 February 2027</p>')
    const one = draw({ ...content, people: { primary: 'Anjali' }, cover: {} })
    expect(one).toContain('<h1 class="sv-names sv-two" data-part="names"><span>Anjali</span></h1>')
    expect(one).not.toContain('class="sv-hosts"')
    expect(one).not.toContain('class="sv-tagline"')
  })

  it('fills the two hearts: two photos, or one photo and the first letters, or a letter in each', () => {
    // The cover photo, and the first album photo that is not the cover photo.
    const cover = content.cover.photo!
    const both = hearts(html)
    expect(both.match(/<div class="sv-heart"><img /g)).toHaveLength(2)
    expect(both).toContain(`/${cover.id}/`)
    expect(both).toContain(`/${content.album.photos[0]!.id}/`)
    const repeated = hearts(
      draw({ ...content, album: { ...content.album, photos: [cover, ...content.album.photos] } }),
    )
    expect(repeated.match(/<div class="sv-heart"><img /g)).toHaveLength(2)
    expect(repeated.split('<div class="sv-heart">')[2]).toContain(`/${content.album.photos[0]!.id}/`)
    expect(repeated.split('<div class="sv-heart">')[2]).not.toContain(`/${cover.id}/`)
    // Only a cover photo: the photo, and both first letters in the other heart.
    const single = hearts(draw({ ...content, album: { ...content.album, photos: [] } }))
    expect(single.match(/<div class="sv-heart"><img /g)).toHaveLength(1)
    expect(single).toContain(
      '<div class="sv-heart sv-letter" aria-hidden="true"><b><span class="sv-duo"><span class="sv-i">P</span><small>&amp;</small><span class="sv-i">R</span></span></b></div>',
    )
    // No photo: one letter in each heart (album photos alone do not fill them).
    const bare = hearts(draw({ ...content, cover: {} }))
    expect(bare).not.toContain('<img')
    expect(bare).toContain(
      '<div class="sv-heart sv-letter" aria-hidden="true"><b><span class="sv-i">P</span></b></div><div class="sv-heart sv-letter" aria-hidden="true"><b><span class="sv-i">R</span></b></div>',
    )
    // Two butterflies rest on the cover; a third sits in the empty heart when there is one name and no photo.
    expect(both.match(/class="sv-fly /g)).toHaveLength(2)
    expect(bare.match(/class="sv-fly /g)).toHaveLength(2)
    const alone = hearts(draw({ ...content, people: { primary: 'Anjali' }, cover: {} }))
    expect(alone.match(/class="sv-fly /g)).toHaveLength(3)
    expect(alone).toContain('<div class="sv-heart sv-letter" aria-hidden="true"><b></b></div>')
  })

  it('holds the cover photo in the lace oval above the paper card; the card alone when there is none', () => {
    expect(html).toMatch(/<div class="sv-frame"><img class="sv-pic" src="[^"]+" srcset="[^"]+"/)
    expect(html).toContain(
      `<img class="sv-lacework" src="${ASSETS}/oval.webp" alt="" width="900" height="1235">`,
    )
    expect(html).toContain(
      '<div class="sv-paper"><div><p>With love, we invite you to our wedding</p><p class="sv-names sv-inviteNames sv-two"><span>Priya</span>',
    )
    expect(draw({ ...content, occasion: 'engagement' })).toContain(
      'With love, we invite you to our engagement',
    )
    expect(draw({ ...content, occasion: 'anniversary' })).toContain(
      'With love, we invite you to our anniversary',
    )
    const bare = draw({ ...content, cover: {} })
    expect(bare).toContain('<section class="sv-sec sv-invite sv-solo"')
    expect(bare).not.toContain('class="sv-frame"')
    expect(bare).toContain(`src="${ASSETS}/peas.webp"`)
  })

  it('picks each function’s charm from its name, with the kit’s list in the kit’s order; any other name gets the heart', () => {
    expect(charms(html)).toEqual(['haldi', 'mehendi', 'sangeet', 'wedding', 'reception'])
    expect(
      charms(
        draw(
          named(content, [
            'Mehndi night',
            'Nikah',
            'Shaadi',
            'Muhurtham',
            'Ring ceremony',
            'हल्दी',
            'വിവാഹം',
            'Wedding reception',
            'Engagement',
            'Manjal',
            'Mylanchi',
            'सगाई',
            'സൽക്കാരം',
            'Nischayam',
          ]),
        ),
      ),
    ).toEqual([
      'mehendi',
      'wedding',
      'wedding',
      'wedding',
      'other',
      'haldi',
      'wedding',
      // the kit looks for "reception" before "wedding"
      'reception',
      'wedding',
      'haldi',
      'mehendi',
      'wedding',
      'reception',
      'wedding',
    ])
    // The Malayalam sample's own names find their charms too.
    expect(charms(draw(loadSample('malayalam.json')))).toEqual([
      'haldi',
      'mehendi',
      'sangeet',
      'wedding',
      'reception',
    ])
    expect(html).toContain(
      '<div class="sv-t"><h3>Haldi</h3><p><b>Friday, 12 February</b><br>9:00 am to 12:00 pm</p></div>',
    )
    expect(html).toContain('<h2>The celebrations</h2>')
    expect(draw(named(content, ['Mehendi and Mangala Snanam']))).toContain('<h2>The celebration</h2>')
    // One string of pearls: a shadow and three strokes on the same path.
    expect(html).toContain(
      '<div class="sv-neck"><svg aria-hidden="true"><path class="sv-sh"></path><path class="sv-p1"></path><path class="sv-p2"></path><path class="sv-p3"></path></svg>',
    )
  })

  it('writes one paper card for each place, with its functions, directions and a calendar button for each', () => {
    expect(places(html)).toHaveLength(new Set(content.functions.map((f) => f.venueName)).size)
    expect(places(html)[0]).toContain('>Add to calendar</a>')
    // A butterfly rests on the first card only.
    expect(places(html).filter((p) => p.includes('class="sv-fly'))).toHaveLength(1)
    expect(places(html)[0]).toContain('class="sv-fly sv-f1"')
    const shared = draw({
      ...content,
      functions: content.functions.map((f, i) => ({
        ...f,
        venueName: i < 2 ? 'Menon Family Home' : 'The Lake Pavilion',
        notes: i < 2 ? 'Shoes off at the gate, please.' : undefined,
      })),
    })
    const two = places(shared)
    expect(two).toHaveLength(2)
    expect(two[0]).toContain('<p class="sv-for">Haldi, Mehendi</p><h3>Menon Family Home</h3>')
    // The same note written on two functions is said once.
    expect(two[0]!.match(/class="sv-notes"/g)).toHaveLength(1)
    expect(two[0]!.match(/>Get directions<\/a>/g)).toHaveLength(1)
    expect(two[0]).toContain('>Add Haldi to calendar</a>')
    expect(two[0]).toContain('>Add Mehendi to calendar</a>')
    expect(two[1]!.match(/to calendar<\/a>/g)).toHaveLength(3)
    expect(two[0]).toContain('href="/_ics/evt_preview/fn_haldi0001.ics" download')
  })

  it('shows a live map of each place only when the couple switch it on', () => {
    expect(html).not.toContain('<iframe')
    // The map needs Linksmyevent's map key; without one the directions button stands alone.
    const live = draw(switched(content, { liveMap: true }))
    if (live.includes('<iframe'))
      expect(live).toMatch(/<iframe src="https:\/\/www\.google\.com\/maps\/embed[^"]*" title="Map of /)
    expect(bundle.manifest.options).toEqual(['liveMap', 'dressColours'])
  })

  it('what to wear: only functions with a dress code, and the couple’s switch hides the heart dots', () => {
    const worn = draw({
      ...content,
      functions: content.functions.map((f, i) => ({
        ...f,
        dressCode: i === 0 ? 'Yellows and whites' : undefined,
      })),
    })
    const dress = worn.match(/<section class="sv-sec sv-band sv-dress".*?<\/section>/s)?.[0] ?? ''
    expect(dress).toContain('<dt>Haldi</dt><dd>Yellows and whites</dd>')
    expect(dress.match(/<dt>/g)).toHaveLength(1)
    expect(dress).toContain(
      '<div class="sv-hues" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>',
    )
    const hidden = draw(
      switched(
        { ...content, functions: content.functions.map((f) => ({ ...f, dressCode: 'Silks' })) },
        { dressColours: false },
      ),
    )
    expect(hidden).toContain('class="sv-sec sv-band sv-dress"')
    expect(hidden).not.toContain('class="sv-hues"')
    const none = draw({
      ...content,
      functions: content.functions.map((f) => ({ ...f, dressCode: undefined })),
    })
    expect(none).not.toContain('id="dress"')
  })

  it('keeps the kit’s order whatever order the couple chose', () => {
    const kit = pieces(html)
    expect(kit.slice(0, 7)).toEqual(['stage', 'invite', 'countdown', 'story', 'functions', 'venue', 'dress'])
    expect(kit.slice(-2)).toEqual(['closing', 'made'])
    expect(kit.indexOf('reply')).toBeLessThan(kit.indexOf('photos'))
    expect(kit.indexOf('live')).toBeLessThan(kit.indexOf('links'))
    expect(kit.indexOf('links')).toBeLessThan(kit.indexOf('know'))
    const mixed = draw(
      ordered(content, ['footer', 'album', 'rsvp', 'functions', 'story', 'countdown', 'cover']),
    )
    expect(pieces(mixed).filter((p) => p !== 'wishbox')).toEqual([
      'stage',
      'invite',
      'countdown',
      'story',
      'functions',
      'venue',
      'dress',
      'reply',
      'photos',
      'closing',
      'made',
    ])
    // Nothing is left over, and the strip under the closing lies on the same satin, inside the page.
    expect(mixed).not.toContain('<!--sv:')
    expect(mixed.indexOf('class="sv-made"')).toBeLessThan(mixed.indexOf('</main>'))
  })

  it('keeps the story’s own line breaks, and leaves the print out when there is no photo', () => {
    const story = draw({
      ...content,
      story: { heading: 'Our story', text: 'We met at a wedding.\n\nHe offered me jalebi.' },
    })
    expect(story).toContain('<p class="sv-text">We met at a wedding.\n\nHe offered me jalebi.</p>')
    expect(story).not.toContain('class="sv-shot"')
    expect(story).toContain('<h2 class="sv-nopic">Our story</h2>')
    // The print comes before the heading, with a butterfly on its corner.
    expect(html).toMatch(
      /<div class="sv-shot"><img class="sv-pic" src="[^"]+" srcset="[^"]+"[^>]*><span class="sv-fly sv-f2"[^>]*><i><\/i><i><\/i><\/span><\/div><h2>/,
    )
    const { story: _story, ...without } = content
    expect(draw(without)).not.toContain('id="story"')
  })

  it('lays the photos in the kit’s reel, and ships none of the kit’s sample photos', () => {
    const prints = [
      ...html.matchAll(/<button type="button" aria-label="Open photo (\d+)"><img src="[^"]+" srcset=/g),
    ]
    expect(prints).toHaveLength(content.album.photos.length)
    expect(html).toContain('<div class="sv-reel" tabindex="0" aria-label="Photos">')
    for (const name of ['ph1', 'ph2', 'ph3', 'ph4', 'bride', 'groom'])
      expect(Object.keys(bundle.assets)).not.toContain(`assets/${name}.webp`)
  })

  it('keeps the reply form the renderer expects, in the kit’s words, with the wishes before the closing', () => {
    expect(html).toContain('<form class="sv-form" data-rsvp')
    expect(html).toContain('<h2>Will you be there?</h2>')
    expect(html).toContain('name="fn-fn_haldi0001" value="coming" data-fn="fn_haldi0001"')
    expect(html).toContain('data-when-coming')
    expect(html).toContain('data-stepper')
    expect(html).toContain('data-turnstile')
    expect(html).toContain('data-rsvp-status')
    expect(html).toContain('<button class="sv-btn sv-send" type="submit">Send reply</button>')
    expect(html).toContain('<div class="sv-done" tabindex="-1" hidden><h3>Thank you</h3>')
    expect(html).toMatch(/<div class="sv-sec sv-wishbox"><section id="lme-wishes"/)
    const kit = pieces(html)
    expect(kit.indexOf('wishbox')).toBe(kit.indexOf('closing') - 1)
    expect(kit.indexOf('wishbox')).toBeGreaterThan(kit.indexOf('know'))
  })

  it('counts down to the day, and the countdown is gone after it', () => {
    expect(html).toMatch(/class="sv-sec sv-band sv-countdown" id="countdown"[^>]*data-sv-clock="[^"]+"/)
    expect(html).toContain('<h2>Counting down</h2>')
    expect(html).toMatch(
      /<p class="sv-big sv-n">\d+<\/p><p>days to go<\/p><div class="sv-hms" hidden><div><b class="sv-n">00<\/b><span>hours<\/span>/,
    )
    expect(draw(content, { now: new Date('2027-03-01T06:00:00Z') })).not.toContain('id="countdown"')
  })

  it('offers the kit’s two colour sets and its two other letterings', () => {
    expect(bundle.manifest.palettes.map((p) => p.id)).toEqual(['rose', 'silver'])
    expect(html).not.toMatch(/<html[^>]*data-sv-(fonts|colours)/)
    expect(draw(content, { palette: 'silver' })).toMatch(/<html[^>]*data-sv-colours="silver" style=/)
    expect(draw({ ...content, look: { ...content.look, fonts: 'easy' } })).toContain(
      'data-sv-fonts="elders" style=',
    )
    expect(draw({ ...content, look: { ...content.look, fonts: 'modern' } })).toContain(
      'data-sv-fonts="modern" style=',
    )
  })

  it('closes with the names and the locket closed again, and leaves out the kit’s closing line', () => {
    const closing = html.match(/<section class="sv-sec sv-closing".*?<\/section>/s)?.[0] ?? ''
    expect(closing).toContain('<p class="sv-lede sv-love">With love</p>')
    expect(closing).toContain(
      '<p class="sv-names sv-closeNames sv-two"><span>Priya</span> <span class="sv-amp">&amp;</span> <span>Rahul</span></p>',
    )
    expect(closing).toContain(`<div class="sv-keep"><img src="${ASSETS}/film-start.webp"`)
    expect(closing.match(/class="sv-fly /g)).toHaveLength(1)
    expect(closing.match(/class="sv-lede/g)).toHaveLength(1)
  })

  it('escapes the couple’s words everywhere, marks included', () => {
    const sly = draw({
      ...content,
      people: { primary: '<!--sv:bye-->', secondary: '<b>x</b>' },
      story: { heading: '<!--open-->', text: '<script>1</script><!--film-->' },
    })
    expect(sly).not.toContain('<b>x</b>')
    expect(sly).not.toContain('<script>1</script>')
    expect(pieces(sly).filter((p) => p === 'closing')).toHaveLength(1)
    expect(sly.match(/<video/g)).toHaveLength(1)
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
const has = (page: Page, name: string) =>
  page.evaluate((n) => document.documentElement.classList.contains(n), name)
const locked = (page: Page) => has(page, 'sv-locked')
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
/** Past the opening the quick way: the tap, then a second tap that plays the film 2.5 times faster. */
async function open(page: Page) {
  await page.waitForFunction(() => document.documentElement.classList.contains('sv-locked'))
  await page.locator('.sv-open').click()
  await page.waitForTimeout(400)
  await page.locator('.sv-stage').click({ position: { x: 195, y: 300 } })
  await page.waitForFunction(() => document.documentElement.classList.contains('sv-set'), null, {
    timeout: 30_000,
  })
}

describe('Silver Locket in a browser', () => {
  it('waits on the closed locket, plays the film on the tap, writes the names at 5.5 s and fades the film away', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('sv-locked'))
    // The names write in over the closed locket (0.3 to 1.9 s), then the button.
    expect(await page.locator('.sv-openNames').innerText()).toContain('Priya')
    await expect
      .poll(() => page.locator('.sv-open').evaluate((e) => getComputedStyle(e).opacity), { timeout: 5_000 })
      .toBe('1')
    // The cover's words wait under the film, and the floating buttons wait too.
    expect(await page.locator('.sv-cover-in').evaluate((e) => getComputedStyle(e).visibility)).toBe('hidden')
    expect(await page.locator('.sv-film').evaluate((e: HTMLVideoElement) => e.paused)).toBe(true)
    expect(await page.locator('.sv-shut').count()).toBe(1)
    const started = Date.now()
    await page.locator('.sv-open').click()
    await page.waitForSelector('.sv-opening', { state: 'detached', timeout: 5_000 })
    const film = await page
      .locator('.sv-film')
      .evaluate((e: HTMLVideoElement) => ({ paused: e.paused, muted: e.muted, rate: e.playbackRate }))
    expect(film).toEqual({ paused: false, muted: true, rate: 1 })
    expect(await locked(page)).toBe(true)
    // The names are written over the film from 5.5 s, and scrolling unlocks then.
    await page.waitForSelector('.sv-stage.sv-opened', { timeout: 30_000 })
    expect(Date.now() - started).toBeGreaterThan(5_300)
    expect(await locked(page)).toBe(false)
    // At 5.9 s the film fades (0.5 s) onto the same picture, the open locket, and is removed with the closed one.
    await page.waitForSelector('.sv-film', { state: 'detached', timeout: 30_000 })
    expect(Date.now() - started).toBeGreaterThan(5_900)
    expect(await page.locator('.sv-shut').count()).toBe(0)
    await page.waitForFunction(() => document.documentElement.classList.contains('sv-set'))
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    for (const sel of ['.sv-cover-in .sv-names', '.sv-hosts', '.sv-tagline', '.sv-date'])
      await expect
        .poll(() =>
          page.locator(sel).evaluate((e) => {
            const s = getComputedStyle(e)
            return `${s.visibility} ${s.opacity} ${s.clipPath}`
          }),
        )
        .toBe('visible 1 none')
    // The photos have come into the hearts and the two butterflies have landed.
    // (The butterflies keep their own turn; they only stop moving.)
    for (const sel of ['.sv-heart img', '.sv-hearts .sv-fly'])
      await expect
        .poll(() =>
          page
            .locator(sel)
            .first()
            .evaluate((e) => `${getComputedStyle(e).opacity} ${getComputedStyle(e).transform}`),
        )
        .toMatch(/^1 (none|matrix\([^)]*, 0, 0\))$/)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('a second tap plays the film 2.5 times faster', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('sv-locked'))
    const started = Date.now()
    await page.locator('.sv-open').click()
    await page.waitForTimeout(400)
    await page.locator('.sv-stage').click({ position: { x: 195, y: 300 } })
    expect(await page.locator('.sv-film').evaluate((e: HTMLVideoElement) => e.playbackRate)).toBe(2.5)
    await page.waitForSelector('.sv-film', { state: 'detached', timeout: 30_000 })
    expect(Date.now() - started).toBeLessThan(5_000)
    expect(await locked(page)).toBe(false)
    await page.context().close()
  }, 60_000)

  it('a film that cannot play gives way to the kit’s own opening: the locket melts open and butterflies fly up', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({}, SAMPLE, async (p) => {
      await p.route('**/opening.mp4', (route) => route.abort())
    })
    await page.waitForFunction(() => document.documentElement.classList.contains('sv-locked'))
    const started = Date.now()
    await page.locator('.sv-open').click()
    await page.waitForSelector('.sv-film', { state: 'detached', timeout: 10_000 })
    // Twelve lace butterflies rise from the locket while the closed one fades into the open one.
    await expect.poll(() => page.locator('.sv-flock .sv-fly').count(), { timeout: 10_000 }).toBe(12)
    expect(await locked(page)).toBe(true)
    await page.waitForSelector('.sv-shut', { state: 'detached', timeout: 10_000 })
    // The names write in 3.2 s into it.
    await page.waitForSelector('.sv-stage.sv-opened', { timeout: 15_000 })
    expect(Date.now() - started).toBeGreaterThan(3_000)
    expect(await locked(page)).toBe(false)
    await page.waitForFunction(() => document.documentElement.classList.contains('sv-set'))
    expect(await page.locator('.sv-cover-in .sv-names').isVisible()).toBe(true)
    await expect.poll(() => page.locator('.sv-flock .sv-fly').count(), { timeout: 10_000 }).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('the lace butterflies fold their wings slowly, each at its own pace, for as long as the page is open', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone()
    await open(page)
    const wings = await page.evaluate(() =>
      [...document.querySelectorAll('.sv-fly')].map((fly) =>
        [...fly.querySelectorAll('i')].map((wing) => {
          const a = wing.getAnimations()[0]
          const t = a?.effect?.getComputedTiming()
          const frames = (a?.effect as KeyframeEffect | undefined)?.getKeyframes() ?? []
          return {
            ms: t?.duration,
            forever: t?.iterations === Infinity,
            at: frames.map((f) => `${f.offset}:${f.transform}:${f.easing}`).join(' '),
          }
        }),
      ),
    )
    // cover (3.4 s and 4.3 s), story 3.1 s, the first place 2.9 s, closing 3.8 s
    expect(wings.map((w) => w[0]!.ms)).toEqual([3400, 4300, 3100, 2900, 3800])
    for (const [left, right] of wings) {
      expect(left!.forever && right!.forever).toBe(true)
      expect(left!.at).toBe(
        '0:none:ease-in-out 0.28:rotateY(58deg):ease-in-out 0.55:none:ease-in-out 0.72:rotateY(30deg):ease-in-out 1:none:ease-in-out',
      )
      expect(right!.at).toContain('0.28:rotateY(-58deg):ease-in-out')
    }
    await page.context().close()
  }, 60_000)

  it('lays the pearls from charm to charm as the guest scrolls, and each charm drops and swings to rest', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await open(page)
    const paths = page.locator('.sv-neck path')
    expect(await paths.count()).toBe(4)
    const d = await paths.first().getAttribute('d')
    expect(d).toMatch(/^M-14,-?[\d.]+Q[\d.]+,[\d.]+ [\d.]+,[\d.]+C/)
    // one curve out to the edge and one on to the next charm, for each of the five
    expect(d!.match(/C/g)).toHaveLength(10)
    expect(await paths.last().getAttribute('d')).toBe(d)
    const hidden = () =>
      page.locator('.sv-neck svg').evaluate((e) => {
        const m = getComputedStyle(e).clipPath.match(/inset\(\S+ \S+ ([\d.-]+)%/)
        return m ? parseFloat(m[1]!) : -1
      })
    expect(await hidden()).toBeGreaterThan(95)
    await page.evaluate(() => {
      const neck = document.querySelector('.sv-neck')!
      window.scrollTo(0, neck.getBoundingClientRect().bottom + window.scrollY - 200)
    })
    await expect.poll(hidden, { timeout: 10_000 }).toBeLessThan(0)
    await expect
      .poll(
        () =>
          page
            .locator('.sv-charm img')
            .last()
            .evaluate((e) => `${getComputedStyle(e).opacity} ${getComputedStyle(e).transform}`),
        { timeout: 10_000 },
      )
      .toMatch(/^1 (none|matrix\(1, 0, 0, 1, 0, 0\))$/)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('no pearl runs through a function’s words, with five functions, long names and Malayalam', async (ctx) => {
    if (!browser) return ctx.skip()
    for (const [sample, width] of [
      [SAMPLE, 390],
      ['long-names.json', 360],
      ['malayalam.json', 430],
    ] as const) {
      const { page } = await phone({ viewport: { width, height: 844 }, reducedMotion: 'reduce' }, sample)
      const crossed = await page.evaluate(() => {
        const path = document.querySelector<SVGPathElement>('.sv-neck path')!
        const box = document.querySelector('.sv-neck')!.getBoundingClientRect()
        const words = [...document.querySelectorAll('.sv-fn h3, .sv-fn p')].flatMap((e) => {
          const range = document.createRange()
          range.selectNodeContents(e)
          return [...range.getClientRects()]
        })
        let hits = 0
        const len = path.getTotalLength()
        for (let at = 0; at < len; at += 4) {
          const p = path.getPointAtLength(at)
          const x = p.x + box.left
          const y = p.y + box.top
          if (words.some((w) => x > w.left + 2 && x < w.right - 2 && y > w.top + 6 && y < w.bottom - 6))
            hits++
        }
        return hits
      })
      expect(crossed, sample).toBe(0)
      expect(await sideways(page)).toBe(0)
      await page.context().close()
    }
  }, 90_000)

  it('once the reply is saved the kit’s card takes the form’s place', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await open(page)
    await page.route('**/_rsvp', (route) =>
      route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) }),
    )
    await page.evaluate(() => {
      const el = document.querySelector('#rsvp')!
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY })
    })
    await page.locator('#sv-name').fill('Asha')
    const coming = page.locator('.sv-pick input[value="coming"]')
    for (let i = 0; i < (await coming.count()); i++) await coming.nth(i).check({ force: true })
    // The kit's stepper, on the field the reply is read from.
    await page.getByRole('button', { name: 'One more' }).click()
    expect(await page.locator('.sv-step input').inputValue()).toBe('2')
    await page.getByRole('button', { name: 'Send reply' }).click()
    await page.waitForSelector('.sv-done:not([hidden])', { state: 'attached', timeout: 15_000 })
    expect(await page.locator('.sv-done h3').textContent()).toBe('Thank you')
    expect(await page.locator('.sv-doneText').textContent()).toBe('We can’t wait to see you.')
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('counts down every second', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.sv-hms').isVisible()).toBe(true)
    const cells = page.locator('.sv-countdown .sv-n')
    expect(await cells.count()).toBe(4)
    const seconds = cells.last()
    const first = await seconds.innerText()
    await expect.poll(() => seconds.innerText(), { timeout: 5_000 }).not.toBe(first)
    await page.context().close()
  }, 60_000)

  it('with less motion: no opening, nothing hidden, nothing moves', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.sv-opening').count()).toBe(0)
    expect(await page.locator('.sv-film').count()).toBe(0)
    expect(await page.locator('.sv-shut').count()).toBe(0)
    expect(await locked(page)).toBe(false)
    expect(await has(page, 'sv-set')).toBe(false)
    for (const sel of [
      '.sv-cover-in .sv-names',
      '.sv-hosts',
      '.sv-heart img',
      '.sv-frame',
      '.sv-paper',
      '.sv-charm img',
      '.sv-form',
      '.sv-closing .sv-names',
    ])
      expect(
        await page
          .locator(sel)
          .first()
          .evaluate((e) => {
            const s = getComputedStyle(e)
            return `${s.visibility} ${s.opacity} ${s.transform}`
          }),
        sel,
      ).toBe('visible 1 none')
    // The pearls are simply there, and no wing folds.
    expect(await page.locator('.sv-neck path').first().getAttribute('d')).toMatch(/^M/)
    expect(await page.locator('.sv-neck svg').evaluate((e) => getComputedStyle(e).clipPath)).toBe('none')
    expect(
      await page.evaluate(() =>
        [...document.querySelectorAll('.sv-fly i')].reduce((n, e) => n + e.getAnimations().length, 0),
      ),
    ).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('shrinks very long names until the cover and the opening hold them, clear of the pictures, with no sideways scroll', async (ctx) => {
    if (!browser) return ctx.skip()
    for (const width of [360, 430]) {
      const { page } = await phone({ viewport: { width, height: 800 } }, 'long-names.json')
      await page.waitForFunction(() => document.documentElement.classList.contains('sv-locked'))
      const fits = (sel: string) =>
        page.locator(sel).evaluate((e) => {
          const box = e.getBoundingClientRect()
          const words = [...e.querySelectorAll('span')].map((s) => s.getBoundingClientRect())
          return {
            size: parseFloat(getComputedStyle(e).fontSize),
            inside: words.every((w) => w.left >= -1 && w.right <= window.innerWidth + 1),
            wide: e.scrollWidth <= e.clientWidth + 1,
            bottom: box.bottom,
          }
        })
      const plate = await fits('.sv-openNames')
      expect(plate.size).toBeLessThan(86)
      expect(plate.inside && plate.wide).toBe(true)
      // The names end above the sweet pea beside the closed locket (a quarter of the way down the picture).
      const pea = await page.locator('.sv-plate').evaluate((e) => {
        const r = e.getBoundingClientRect()
        return r.top + r.height * 0.25
      })
      expect(plate.bottom).toBeLessThanOrEqual(pea + 8)
      await page.locator('.sv-open').click()
      await page.waitForTimeout(400)
      await page.locator('.sv-stage').click({ position: { x: width / 2, y: 300 } })
      await page.waitForFunction(() => document.documentElement.classList.contains('sv-set'), null, {
        timeout: 30_000,
      })
      const names = await fits('.sv-cover-in .sv-names')
      expect(names.size).toBeLessThan(92)
      expect(names.inside && names.wide).toBe(true)
      // The long line above the names stays clear of the pearls at the top right of the picture.
      const clear = await page.evaluate(() => {
        const plate = document.querySelector('.sv-plate')!.getBoundingClientRect()
        const pearls = plate.left + plate.width * 0.745
        const range = document.createRange()
        range.selectNodeContents(document.querySelector('.sv-hosts')!)
        return [...range.getClientRects()].every(
          (r) => r.right <= pearls || r.top > plate.top + plate.height * 0.29,
        )
      })
      expect(clear).toBe(true)
      // The words end above the locket.
      const date = (await page.locator('.sv-date').boundingBox())!
      const heart = (await page.locator('.sv-heart').first().boundingBox())!
      expect(date.y + date.height).toBeLessThan(heart.y)
      expect(await sideways(page)).toBe(0)
      await page.context().close()
    }
  }, 120_000)

  it('writes the first letters in the hearts whatever the script', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' }, 'no-photos.json')
    expect(await page.locator('.sv-heart .sv-i').allInnerTexts()).toEqual(['P', 'R'])
    const letters = await page.locator('.sv-heart b').evaluateAll((all) =>
      all.map((b) => {
        const heart = b.parentElement!.getBoundingClientRect()
        const r = b.firstElementChild!.getBoundingClientRect()
        return (
          r.left >= heart.left && r.right <= heart.right && r.top >= heart.top && r.bottom <= heart.bottom
        )
      }),
    )
    expect(letters).toEqual([true, true])
    await page.context().close()
  }, 60_000)

  it('without JavaScript: no opening, and the names, the functions and the reply form are there', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ javaScriptEnabled: false })
    expect(await page.locator('.sv-opening').isVisible()).toBe(false)
    expect(await page.locator('.sv-film').isVisible()).toBe(false)
    expect(await page.locator('.sv-shut').isVisible()).toBe(false)
    expect(await page.locator('.sv-cover-in .sv-names').isVisible()).toBe(true)
    expect(await page.locator('.sv-fn').count()).toBe(5)
    expect(await page.locator('.sv-big').isVisible()).toBe(true)
    expect(await page.locator('.sv-hms').isVisible()).toBe(false)
    expect(await page.locator('form[data-rsvp] button[type=submit]').isVisible()).toBe(true)
    expect(await sideways(page)).toBe(0)
    await page.context().close()
  }, 60_000)
})
