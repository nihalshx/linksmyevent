import { join } from 'node:path'
import type { Server } from 'node:http'
import type { Browser, BrowserContextOptions, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { EventContent } from '@linksmyevent/content'
import { renderEventPage, renderSaveTheDate } from '@linksmyevent/renderer'
import { buildBundle } from '../src/bundle'
import { launchBrowser } from '../src/check/browser'
import { renderLocal } from '../src/local-render'
import { startPreview } from '../src/preview'
import { loadSample } from '../src/samples'

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'jacaranda-house')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/jacaranda-house@1.0.1/assets'
const NOW = new Date('2026-12-25T06:00:00Z')
const LONG = 'Sreepadmanabhaswamikshetramkalyanamandapam'

/** The page as the page server draws it: with a Google Maps key and a song (the local preview has neither). */
function served(content: EventContent, now = NOW) {
  return renderEventPage({
    bundle: buildBundle(dir),
    content: {
      ...content,
      look: { ...content.look, templateId: 'jacaranda-house', introAnimation: 'none' },
    },
    runtime: {
      eventId: 'evt_preview',
      pageUrl: 'http://localhost/',
      rsvpUrl: '/_rsvp',
      showBadge: true,
      now,
      assetBase: '/_t/jacaranda-house@1.0.1',
      runtimeBase: '/_lme',
      icsBase: '/_ics/evt_preview',
      reportUrl: 'https://linksmyevent.com/report',
      mediaUrl: (ref, w) => `/_m/evt_preview/${ref.id}/${w}.webp`,
      mapsEmbedKey: 'test-key',
      songUrl: '/_a/evt_preview/song.mp3',
    },
  })
}
const switched = (content: EventContent, settings: Partial<EventContent['settings']>): EventContent => ({
  ...content,
  settings: { ...content.settings, ...settings },
})
/** The same page with these functions' names or start times. */
const withFunctions = (content: EventContent, list: Partial<EventContent['functions'][number]>[]) => ({
  ...content,
  functions: list.map((part, i) => ({ ...content.functions[0]!, id: `fn_test${i}`, ...part })),
})
const without = (content: EventContent, ...types: string[]): EventContent => ({
  ...content,
  sections: content.sections.map((s) => (types.includes(s.type) ? { ...s, enabled: false } : s)),
})
const objects = (html: string) =>
  [...html.matchAll(/class="jh-prop" src="[^"]*\/(\w+)\.webp"/g)].map((m) => m[1])
const lights = (html: string) => [...html.matchAll(/data-light="(\w+)"/g)].map((m) => m[1])
/** The page's big parts, from top to bottom. */
const parts = (html: string) =>
  [...html.matchAll(/class="jh-(cover|paper|line|days|closing|made)"/g)].map((m) => m[1])

// The kit's own list and rule, copied from its page, to compare with what the template picks.
const KIND: [RegExp, string][] = [
  [/breakfast|brunch|lunch|picnic|sadhya|haldi|हल्दी|സദ്യ|ഹൽദി/i, 'basket'],
  [/danc|music|sang[ei]+t|party|garba|dj|संगीत|സംഗീത|சங்கீத/i, 'gramophone'],
  [/drink|cocktail|toast|welcome|aperitif|स्वागत|സ്വാഗത/i, 'tray'],
  [
    /ceremony|wedding|marriage|vow|church|nikk?ah|engag|ring|phera|vivah|kalyan|muhu?rt|विवाह|शादी|सगाई|വിവാഹ|കല്യാണ|നിശ്ചയ|திருமண|நிச்சய/i,
    'garlands',
  ],
  [/recept|dinner|supper|feast|night|anniv|रिसेप्शन|भोज|റിസപ്ഷൻ|வரவேற்பு/i, 'lantern'],
  [/tea|me+he?n?di|puja|pooja|bless|मेह|മെഹ|மெஹ/i, 'teapot'],
]
function kitPick(names: string[]) {
  const all = ['teapot', 'garlands', 'tray', 'lantern', 'basket', 'gramophone']
  const hit = names.map((name) => KIND.find(([r]) => r.test(name))?.[1])
  const free = all.filter((a) => !hit.includes(a))
  let n = 0
  return hit.map((h) => h || free[n++] || all[n++ % all.length])
}

describe('Jacaranda House (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, now?: Date) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...(now ? { now } : {}) })
  const html = draw(content)

  it('opens with the owner’s film behind the waiting train, playing only the seconds the kit names', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain('data-cut="0.6 9.4"')
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(film).toContain('preload="auto"')
    expect(html).toContain(`<img class="jh-still" src="${ASSETS}/opening.webp"`)
    expect(html).toContain('<p class="jh-tip">Tap to let the train leave</p>')
    expect(html).toContain('aria-label="Open the invitation"')
    expect(html).toContain('data-part="envelope"')
  })

  it('writes the hosts, the names, the date and the city on the picture of the house', () => {
    expect(html).toContain(
      '<p class="jh-hosts jh-w0" data-part="above-names">With the blessings of the Menon and Nair families</p>',
    )
    expect(html).toContain(
      '<span class="jh-n jh-w0 jh-big">Priya</span><span class="jh-amp jh-w0">&amp;</span><span class="jh-n jh-w0 jh-big">Rahul</span>',
    )
    expect(html).toContain('<p class="jh-when jh-w0" data-part="date">14 February 2027<br>Kochi</p>')
    expect(draw(loadSample('birthday.json'))).toMatch(
      /<h1[^>]*><span class="jh-n jh-w0 jh-big">Aarav<\/span><\/h1>/,
    )
  })

  it('keeps the tagline and the cover photo under the cover, with or without a story', () => {
    for (const page of [
      html,
      draw(without(content, 'story')),
      draw(without(content, 'story', 'countdown')),
    ]) {
      const hello = page.match(/<section class="jh-hello".*?<\/section>/s)?.[0] ?? ''
      expect(hello).toContain('<p class="jh-tagline jh-write">Two families, one celebration</p>')
      expect(hello).toContain(`/${content.cover.photo!.id}/`)
      expect(page.indexOf('class="jh-hello"')).toBeLessThan(page.indexOf('class="jh-line"'))
    }
  })

  it('puts each celebration on its ticket with its details', () => {
    expect(html).toContain('<h2 class="jh-write">The celebrations</h2>')
    expect([...html.matchAll(/<article class="jh-fn" id="([^"]+)"/g)].map((m) => m[1])).toEqual(
      content.functions.map((fn) => fn.id),
    )
    expect(html).toContain('<h3 class="jh-write">Haldi</h3>')
    expect(html).toContain('<p class="jh-day">Friday, 12 February</p><p>9:00 am to 12:00 pm</p>')
    // No end time: "onwards", as the kit writes it.
    expect(html).toContain('<p>4:00 pm onwards</p>')
    expect(html).toContain('<b>Menon House</b><br>14 Temple Road, Tripunithura, Kochi')
    expect(html).toContain('<p class="jh-note">Dinner will be served from 8 pm.</p>')
    expect(html).toContain('<p class="jh-note"><b>Dress code</b><br>Yellow</p>')
    expect(html.match(/>Directions<\/a>/g) ?? []).toHaveLength(content.functions.length)
    expect(html).toContain('href="/_ics/evt_preview/fn_haldi0001.ics" download')
    expect(html.match(/>Add to calendar<\/a>/g) ?? []).toHaveLength(content.functions.length)
  })

  it('names the occasion over the celebrations', () => {
    expect(draw(loadSample('engagement.json'))).toContain('<h2 class="jh-write">The engagement</h2>')
    expect(draw(loadSample('anniversary.json'))).toContain('<h2 class="jh-write">The anniversary</h2>')
  })

  it('lights the house for the hour each function starts, at the kit’s own turning points', () => {
    const at = ['00:00', '05:29', '05:30', '12:00', '12:30', '15:59', '16:00', '17:59', '18:00', '19:14', '19:15', '23:30'] // prettier-ignore
    const page = draw(
      withFunctions(
        content,
        at.map((t) => ({ startsAt: `2027-02-14T${t}:00+05:30` })),
      ),
    )
    expect(lights(page)).toEqual(
      ['night', 'night', 'day', 'day', 'day', 'day', 'gold', 'gold', 'dusk', 'dusk', 'night', 'night'], // prettier-ignore
    )
  })

  it('reads that hour by the clock at the venue, not in India or on the guest’s phone', () => {
    // 11:30 in the morning UTC is 5 pm in Kochi, 11:30 am in London, 6:30 am in New York and 10:30 pm in Sydney.
    const one = withFunctions(content, [{ startsAt: '2027-02-14T11:30:00Z' }])
    const light = (timeZone: string) => lights(draw({ ...one, timeZone }))[0]
    expect(light('Asia/Kolkata')).toBe('gold')
    expect(light('Europe/London')).toBe('day')
    expect(light('America/New_York')).toBe('day')
    expect(light('Asia/Dubai')).toBe('day')
    expect(light('Asia/Tokyo')).toBe('night')
    expect(light('Australia/Sydney')).toBe('night')
    expect(draw({ ...one, timeZone: 'Asia/Tokyo' })).toContain('<p>8:30 pm ')
  })

  it('picks the object from the function’s name, in English, Hindi, Malayalam and Tamil', () => {
    expect(objects(html)).toEqual(['basket', 'teapot', 'gramophone', 'garlands', 'lantern'])
    const pick = (names: string[]) =>
      objects(
        draw(
          withFunctions(
            content,
            names.map((name) => ({ name })),
          ),
        ),
      )
    expect(pick(['हल्दी', 'मेहंदी', 'संगीत', 'विवाह', 'रिसेप्शन', 'स्वागत'])).toEqual([
      'basket',
      'teapot',
      'gramophone',
      'garlands',
      'lantern',
      'tray',
    ])
    expect(pick(['ഹൽദി', 'മെഹന്തി', 'സംഗീതം', 'കല്യാണം', 'റിസപ്ഷൻ', 'സ്വാഗതം'])).toEqual([
      'basket',
      'teapot',
      'gramophone',
      'garlands',
      'lantern',
      'tray',
    ])
    expect(pick(['மெஹந்தி', 'சங்கீதம்', 'திருமணம்', 'வரவேற்பு'])).toEqual([
      'teapot',
      'gramophone',
      'garlands',
      'lantern',
    ])
  })

  it('knows “mehandi” and “mehandhi” too, as the same object as mehndi', () => {
    // Beside a name nobody knows, which takes the next free object: never the teapot, because that one is taken.
    for (const name of ['Mehndi', 'Mehandi', 'MEHANDHI', 'Mehandi evening'])
      expect(objects(draw(withFunctions(content, [{ name: 'Baraat' }, { name }]))), name).toEqual([
        'garlands',
        'teapot',
      ])
  })

  it('gives every other name the next free object, and goes round again exactly as the kit counts', () => {
    const names = ['Garden breakfast', 'WEDDING', 'Drinks', 'DJ night', 'High tea', 'Nikkah', 'Muhurtham', 'Baraat', 'Vidaai', 'Grihapravesh', 'Tilak', 'Arrival', 'Farewell', 'Sangiit', 'Mehndi', 'Supper'] // prettier-ignore
    // A fixed run of different lists, from one function to twelve.
    let seed = 7
    const next = (n: number) => (seed = (seed * 48271) % 2147483647) % n
    const lists = Array.from({ length: 40 }, (_, i) =>
      Array.from({ length: 1 + (i % 12) }, () => names[next(names.length)]!),
    )
    lists.push(Array.from({ length: 12 }, (_, i) => `Baraat ${i}`))
    for (const list of lists)
      expect(
        objects(
          draw(
            withFunctions(
              content,
              list.map((name) => ({ name })),
            ),
          ),
        ),
        list.join(),
      ).toEqual(kitPick(list))
  })

  it('keeps the kit’s order of the page, and the train always just above the house', () => {
    expect(parts(html)).toEqual(['cover', 'paper', 'line', 'days', 'paper', 'closing', 'made'])
    const kit = {
      ...content,
      sections: ['cover', 'countdown', 'functions', 'story', 'album', 'rsvp', 'livestream', 'links', 'faq', 'footer'].map((type) => ({ type, enabled: true })), // prettier-ignore
    } as EventContent
    const page = draw(kit)
    const order = ['id="cover"', 'class="jh-hello"', 'id="countdown"', 'class="jh-line"', 'id="functions"', 'id="story"', 'id="album"', 'id="rsvp"', 'id="livestream"', 'id="links"', 'id="faq"', 'id="footer"'] // prettier-ignore
    const at = order.map((s) => page.indexOf(s))
    expect(at.every((n) => n > 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
  })

  it('keeps the couple’s own order, and leaves no empty paper and no open box whatever is switched off', () => {
    const order = content.sections.filter((s) => s.enabled).map((s) => html.indexOf(`id="${s.type}"`))
    expect(order.every((n) => n > 0)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    const bare = { ...content, cover: {} } as EventContent
    const rest = ['countdown', 'story', 'album', 'livestream', 'links', 'faq', 'rsvp']
    for (const off of [
      ...rest.map((r) => [r]),
      ['story', 'countdown'],
      rest,
      [...rest, 'functions'],
      ['functions'],
    ])
      for (const c of [content, bare]) {
        const page = draw(without(c, ...off))
        expect(page, off.join()).not.toContain('<!--jh:')
        expect(page, off.join()).not.toMatch(/<div class="jh-paper"><\/div>/)
        expect(page.match(/<div\b/g)).toHaveLength(page.match(/<\/div>/g)!.length)
        expect(page.match(/<section\b/g)).toHaveLength(page.match(/<\/section>/g)!.length)
        expect(page.match(/class="jh-line"/g)).toHaveLength(1)
        for (const s of c.sections)
          expect(page.includes(`id="${s.type}"`), `${off.join()}: ${s.type}`).toBe(
            s.enabled && !off.includes(s.type),
          )
      }
    const nothing = switched(without(bare, ...rest, 'functions'), { wishes: false })
    expect(parts(draw(nothing))).toEqual(['cover', 'line', 'closing', 'made'])
  })

  it('draws no empty frames without photos', () => {
    const none = draw(loadSample('no-photos.json'))
    expect(none).toContain('id="story"')
    expect(none).not.toContain('class="jh-shot')
    expect(none).not.toContain('/_m/')
    expect(none).not.toContain('id="album"')
  })

  it('shows the story photo and the photos to swipe sideways', () => {
    expect(bundle.manifest.photoSpots).toMatchObject({ cover: true, story: true, gallery: 8 })
    const story = html.match(/<section class="jh-story".*?<\/section>/s)?.[0] ?? ''
    expect(story).toContain('<h2 class="jh-write">How it started</h2>')
    expect(story).toContain(`/${content.story!.photo!.id}/`)
    expect(html).toContain('<div class="jh-album jh-w" tabindex="0" role="group"')
    expect(html.match(/<figure><img/g) ?? []).toHaveLength(content.album.photos.length)
  })

  it('keeps the reply form the renderer expects, in the kit’s words', () => {
    expect(html).toContain('<h2 class="jh-write">Will you come?</h2>')
    expect(html).toContain('Please tell us by 31 January.')
    expect(html).toMatch(/<form[^>]*data-rsvp/)
    for (const fn of content.functions) expect(html).toContain(`name="fn-${fn.id}"`)
    expect(html.match(/<span>Coming<\/span>/g) ?? []).toHaveLength(content.functions.length)
    expect(html).toContain('How many people, with you')
    expect(html).toContain('<input type="radio" name="food" value="Jain"><span>Jain</span>')
    expect(html).toContain('A note for us')
    expect(html).toContain('href="https://linksmyevent.com/privacy"')
    expect(html).toContain('type="submit">Send reply</button>')
    expect(html).toMatch(/<p class="jh-done"[^>]* hidden>/)
  })

  it('counts the days on the station board, and takes the board away after the day', () => {
    const before = draw(content, new Date('2027-02-01T06:00:00Z'))
    expect(before).toContain('<h2 class="jh-write">Days to go</h2>')
    expect(before).toContain('data-jh-clock="2027-02-14T05:00:00.000Z"')
    expect(before).toContain('<b data-k="days">13</b><span>days</span>')
    expect(draw(content, new Date('2027-02-20T06:00:00Z'))).not.toContain('id="countdown"')
  })

  it('puts “Leave a wish” last on the paper, before the closing night, and nowhere without it', () => {
    for (const c of [
      content,
      without(content, 'rsvp', 'album', 'story', 'livestream', 'links', 'faq', 'countdown'),
    ]) {
      const wished = draw(switched(c, { wishes: true }))
      expect(wished.match(/id="lme-wishes"/g)).toHaveLength(1)
      const at = ['id="functions"', 'id="lme-wishes"', 'id="footer"'].map((s) => wished.indexOf(s))
      expect(at[0]).toBeLessThan(at[1]!)
      expect(at[1]).toBeLessThan(at[2]!)
      expect(wished.slice(at[1], at[2])).not.toContain('class="jh-reply"')
      expect(parts(wished).slice(-3)).toEqual(['paper', 'closing', 'made'])
    }
    expect(draw(switched(content, { wishes: false }))).not.toContain('id="lme-wishes"')
  })

  it('closes with the names over the house at night, the badge and the report link', () => {
    const end = html.slice(html.indexOf('id="footer"'))
    expect(end).toContain('<span>Priya</span> <i>&amp;</i> <span>Rahul</span>')
    expect(end).toContain('Made with Linksmyevent')
    expect(end).toContain('Report this page')
    expect(html).toContain('<h2 class="jh-write">Watch live</h2>')
    expect(html).toContain('>Watch the wedding live</a>')
    expect(html).toContain('<h2 class="jh-write">Links</h2>')
    expect(html).toContain('<details><summary>Is there parking?</summary>')
  })

  it('offers the live map switch and the kit’s own two easier letters', () => {
    expect(bundle.manifest.options).toEqual(['liveMap'])
    const [easy, modern] = bundle.manifest.fontChoices ?? []
    expect([easy?.id, modern?.id]).toEqual(['easy', 'modern'])
    // Hindi and Malayalam have their own letters in both.
    for (const choice of [easy, modern])
      for (const font of Object.values(choice!.vars)) {
        expect(font).toContain("'Mukta'")
        expect(font).toContain("'Noto Serif Malayalam'")
      }
  })

  it('live map: none when it is off, one under every venue when it is on, and Directions stays', () => {
    expect(served(content)).not.toContain('<iframe')
    expect(served(switched(content, { liveMap: false }))).toBe(served(content))
    const on = served(switched(content, { liveMap: true }))
    const maps = on.match(/<iframe[^>]*>/g) ?? []
    expect(maps).toHaveLength(content.functions.length)
    for (const map of maps) {
      expect(map).toContain('src="https://www.google.com/maps/embed/v1/place?key=test-key&amp;q=')
      expect(map).toContain('loading="lazy"')
      expect(map).toMatch(/title="Map: [^"]+"/)
    }
    expect(on.match(/>Directions<\/a>/g) ?? []).toHaveLength(content.functions.length)
  })

  it('ships none of the kit’s sample photos', () => {
    expect(Object.keys(bundle.assets).filter((a) => /photo/.test(a))).toEqual([])
  })
})

// ---- in a real browser (skipped when no Chromium is installed) ----

let browser: Browser | null = null
let server: Server | undefined
let base = ''

beforeAll(async () => {
  browser = await launchBrowser()
  if (!browser) return
  const preview = await startPreview(dir, 0, { quiet: true })
  server = preview.server
  base = `http://localhost:${preview.port}/render?sample=${SAMPLE}`
}, 60_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
})

async function phone(options: BrowserContextOptions = {}, hash = '', html?: string): Promise<Page> {
  const context = await browser!.newContext({ viewport: { width: 390, height: 844 }, ...options })
  const page = await context.newPage()
  if (html) {
    // A page of our own in place of the preview's (its files still come from the preview).
    await page.route('**/render?**', (route) => route.fulfill({ contentType: 'text/html', body: html }))
    await page.route('https://www.google.com/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '' }),
    )
  }
  await page.goto(base + hash, { waitUntil: 'load' })
  return page
}

const still = { reducedMotion: 'reduce' } as const
const visibility = (page: Page, selector = 'main.page') =>
  page.locator(selector).evaluate((el) => getComputedStyle(el).visibility)
const locked = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('jh-locked'))
const opacity = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => Number(getComputedStyle(el).opacity))
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

/** Tap the train and wait for the opening film to finish (about nine seconds, as in the owner's kit). */
async function openInvitation(page: Page) {
  await page.getByRole('button', { name: 'Open the invitation' }).click()
  await page.waitForSelector('#jh-opening.is-gone', { state: 'attached', timeout: 40_000 })
}

/** Bring a part of the page onto the screen, the way a guest scrolls to it. */
async function scrollTo(page: Page, selector: string, offset = 0) {
  await page.evaluate(
    ([s, o]) => {
      const el = document.querySelector(s as string)!
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + (o as number) })
    },
    [selector, offset] as const,
  )
}

/** Every piece of the couple's text that runs off the screen or is cut by its own box. */
const lost = (page: Page) =>
  page.evaluate(() => {
    const texts = document.createTreeWalker(document.querySelector('main.page')!, NodeFilter.SHOW_TEXT)
    const out: string[] = []
    while (texts.nextNode()) {
      const node = texts.currentNode
      if (!node.textContent!.trim() || node.parentElement!.closest('.jh-album')) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const r of range.getClientRects())
        if (r.width && (r.left < 0 || r.right > window.innerWidth)) out.push(node.textContent!.trim())
    }
    for (const el of document.querySelectorAll(
      'h1 .jh-n, h2, h3, .jh-tagline, .jh-names, legend, summary, .jh-pick span',
    ))
      if (el.scrollWidth > el.clientWidth + 1) out.push(el.textContent!)
    return out
  })

describe('Jacaranda House in a browser', () => {
  it('hides the page behind the train until the tap, paints it behind the film, then writes the names', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    expect(await visibility(page)).toBe('hidden')
    expect(await locked(page)).toBe(true)
    const started = Date.now()
    await page.getByRole('button', { name: 'Open the invitation' }).click()
    // The page is drawn while the film still covers it, so the fade starts on time.
    await page.waitForSelector('#jh-opening.is-opening', { state: 'attached', timeout: 20_000 })
    expect(await visibility(page)).toBe('visible')
    expect(await locked(page)).toBe(true)
    await page.waitForSelector('#jh-opening.is-gone', { state: 'attached', timeout: 40_000 })
    // The kit plays 0.6 s to 9.4 s, then fades over 0.9 s.
    expect(Date.now() - started).toBeGreaterThan(8_800)
    expect(await locked(page)).toBe(false)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    for (const name of ['.jh-words h1 .jh-n:first-child', '.jh-words h1 .jh-n:last-child', '.jh-when'])
      await expect.poll(() => opacity(page, name), { timeout: 10_000 }).toBe(1)
    await page.context().close()
  }, 60_000)

  it('keeps “Play our song” and “Bigger text” away while sealed, and starts the song on the opening tap', async (ctx) => {
    if (!browser) return ctx.skip()
    const sample = switched(loadSample(SAMPLE), { easyMode: true })
    const html = served({
      ...sample,
      music: { on: true, song: { kind: 'own', id: 'sng_testsong1', title: 'Our song' } },
    } as EventContent)
    const page = await phone({}, '', html)
    await page.evaluate(() => {
      const w = window as unknown as { played: number }
      w.played = 0
      document.querySelector('[data-lme-song-audio]')!.addEventListener('play', () => w.played++)
    })
    for (const button of ['.lme-song', '.lme-easy']) expect(await visibility(page, button)).toBe('hidden')
    // Nothing behind the picture can be reached with the keyboard.
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    expect(
      await page.evaluate(() => {
        const el = document.activeElement
        return !el || el === document.body || !!el.closest('#jh-opening')
      }),
    ).toBe(true)
    await page.getByRole('button', { name: 'Open the invitation' }).click()
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { played: number }).played), { timeout: 5_000 })
      .toBe(1)
    await page.waitForSelector('#jh-opening.is-gone', { state: 'attached', timeout: 40_000 })
    for (const button of ['.lme-song', '.lme-easy'])
      await expect.poll(() => visibility(page, button), { timeout: 5_000 }).toBe('visible')
    await page.context().close()
  }, 60_000)

  it('holds the house still while the tickets pass, and turns its light with each one', async (ctx) => {
    if (!browser) return ctx.skip()
    const sample = loadSample(SAMPLE)
    const hours = ['09:00', '16:30', '18:30', '20:00']
    const html = served(
      withFunctions(
        sample,
        hours.map((h) => ({ startsAt: `2027-02-14T${h}:00+05:30` })),
      ),
    )
    // A guest abroad: the light is still the venue's.
    const page = await phone({ timezoneId: 'America/Los_Angeles' }, '', html)
    await openInvitation(page)
    const shown = () =>
      page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.jh-scene > img')]
          .filter((el) => el.style.zIndex === '2')
          .map((el) => `${el.dataset.l} ${Math.round(Number(el.style.opacity) * 100)}`)
          .join(),
      )
    const seen = ['day 100', 'gold 100', 'dusk 100', 'night 100']
    for (const [i, light] of seen.entries()) {
      await scrollTo(page, `#fn_test${i} .jh-ticket`, -140)
      await expect.poll(shown, { timeout: 5_000 }).toBe(light)
      const pin = await page.locator('.jh-pin').evaluate((el) => el.getBoundingClientRect().top)
      expect(Math.abs(pin)).toBeLessThan(1)
    }
    // Fireflies at night, no petals; the other way round in the morning.
    const air = () => opacity(page, '.jh-scene > .jh-air')
    await expect.poll(air, { timeout: 5_000 }).toBe(1)
    await scrollTo(page, '#fn_test0 .jh-ticket', -140)
    await expect.poll(air, { timeout: 5_000 }).toBe(0)
    expect(await page.locator('.jh-scene .jh-bloom').count()).toBe(7)
    expect(await page.locator('.jh-scene .jh-smoke').count()).toBe(4)
    expect(await page.locator('.jh-scene .jh-fly').count()).toBe(24)
    await page.context().close()
  }, 60_000)

  it('runs the little train behind the hedge as the page is scrolled, and brings words in on the way', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    expect(await opacity(page, '.jh-know .jh-faq')).toBe(0)
    const x = () =>
      page.locator('.jh-train').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).e)
    await scrollTo(page, '.jh-line', -800)
    await expect.poll(x, { timeout: 5_000 }).toBeGreaterThan(250)
    await scrollTo(page, '.jh-line', -100)
    await expect.poll(x, { timeout: 5_000 }).toBeLessThan(-200)
    await scrollTo(page, '.jh-know .jh-faq', -200)
    await expect.poll(() => opacity(page, '.jh-know .jh-faq'), { timeout: 10_000 }).toBe(1)
    await page.context().close()
  }, 60_000)

  it('counts down every second, takes the board away 12 hours after the start, and leaves no empty paper', async (ctx) => {
    if (!browser) return ctx.skip()
    const day = Date.now() + 40 * 86_400_000
    const sample = { ...loadSample(SAMPLE), cover: {} } as EventContent
    const soon = {
      ...without(sample, 'story'),
      mainDate: new Date(day).toISOString().slice(0, 10),
    } as EventContent
    const html = served(soon, new Date())
    const page = await phone(still, '', html)
    const sec = page.locator('.jh-count b[data-k="sec"]')
    const before = await sec.textContent()
    await expect.poll(() => sec.textContent(), { timeout: 5_000 }).not.toBe(before)
    expect(await page.locator('.jh-count b[data-k="hours"]').textContent()).toMatch(/^(0|[1-9]\d?)$/)
    await page.context().close()
    const over = html.replace(
      /data-jh-clock="[^"]*"/,
      `data-jh-clock="${new Date(Date.now() - 433e5).toISOString()}"`,
    )
    const later = await phone(still, '', over)
    await expect.poll(() => later.locator('#countdown').count(), { timeout: 5_000 }).toBe(0)
    expect(
      await later.evaluate(
        () => [...document.querySelectorAll('.jh-paper')].filter((p) => !p.childElementCount).length,
      ),
    ).toBe(0)
    await later.context().close()
  }, 40_000)

  it('folds the letter and posts it only when the reply is really saved, then says thank you', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    let answer = 500
    await page.route('**/_rsvp', (route) =>
      route.fulfill({
        status: answer,
        contentType: 'application/json',
        body: answer === 200 ? '{"ok":true}' : '{"error":{"code":"server","message":"Please try again."}}',
      }),
    )
    await scrollTo(page, '#rsvp')
    await page.locator('#jh-name').fill('Anu <b>Thomas</b>')
    const coming = page.locator('.jh-pick input[value="coming"]')
    for (let i = 0, n = await coming.count(); i < n; i++) await coming.nth(i).check()
    await page.getByRole('button', { name: 'One more' }).click()
    expect(await page.locator('input[name="guestCount"]').inputValue()).toBe('2')
    await page.getByRole('button', { name: 'Send reply' }).click()
    // Not saved: the letter stays open, with the reason on it.
    await page.waitForSelector('[data-rsvp-status][data-state="error"]', { timeout: 10_000 })
    expect(await page.locator('.jh-envelope').count()).toBe(1)
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(true)
    answer = 200
    await page.locator('form[data-rsvp] button[type="submit"]').click()
    // The envelope appears, and is gone into the letter box before the thanks are shown.
    await expect.poll(() => opacity(page, '.jh-envelope'), { timeout: 10_000 }).toBeGreaterThan(0)
    await page.waitForSelector('.jh-done:not([hidden])', { timeout: 15_000 })
    expect(await page.locator('.jh-envelope').count()).toBe(0)
    expect(await page.locator('.jh-done').textContent()).toBe(
      'Thank youAnu <b>Thomas</b>, we have your reply.',
    )
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    await expect.poll(() => opacity(page, '.jh-letter'), { timeout: 5_000 }).toBe(1)
    await page.context().close()
  }, 60_000)

  it('starts at the top again after a reload, so the film always ends on the cover', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone()
    await openInvitation(page)
    await scrollTo(page, '#rsvp')
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(1_000)
    await page.reload({ waitUntil: 'load' })
    expect(await locked(page)).toBe(true)
    expect(await page.evaluate(() => [history.scrollRestoration, window.scrollY])).toEqual(['manual', 0])
    await openInvitation(page)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    await page.context().close()
  }, 60_000)

  it('goes to the reply after the opening when the link ends in #rsvp', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({}, '#rsvp')
    await openInvitation(page)
    await expect
      .poll(() => page.locator('#rsvp').evaluate((el) => Math.abs(el.getBoundingClientRect().top)), {
        timeout: 5_000,
      })
      .toBeLessThan(4)
    await page.context().close()
  }, 60_000)

  it('fades straight to the page when the film cannot play', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await context.newPage()
    await page.route('**/opening.mp4', (route) => route.abort())
    await page.goto(base, { waitUntil: 'load' })
    expect(await visibility(page)).toBe('hidden')
    await openInvitation(page)
    expect(await visibility(page)).toBe('visible')
    await context.close()
  }, 60_000)

  it('opens on the website’s sample page too, which is boxed in as a stranger', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await context.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    // As the page server sends it: the page in a sandbox, its files readable by any address.
    await page.route('**/render?**', async (route) => {
      const response = await route.fetch({ maxRetries: 3 })
      const headers = {
        ...response.headers(),
        'content-security-policy': 'sandbox allow-scripts allow-forms',
      }
      await route.fulfill({ response, headers })
    })
    await page.route(/\/(_t|_lme)\//, async (route) => {
      const response = await route.fetch({ maxRetries: 3 })
      await route.fulfill({
        response,
        headers: { ...response.headers(), 'access-control-allow-origin': '*' },
      })
    })
    await page.goto(base, { waitUntil: 'load' })
    expect(await page.evaluate(() => self.origin)).toBe('null')
    await openInvitation(page)
    await expect.poll(() => opacity(page, '.jh-words h1 .jh-n'), { timeout: 10_000 }).toBe(1)
    expect(errors).toEqual([])
    await context.close()
  }, 60_000)

  it('breaks very long words, and holds a long tagline and long questions, with the biggest letters at 360 px', async (ctx) => {
    if (!browser) return ctx.skip()
    const sample = loadSample(SAMPLE)
    const fn = sample.functions[0]!
    const html = served({
      ...sample,
      cover: {
        ...sample.cover,
        tagline:
          'Two cups of filter coffee, one very big family, and a promise to be home before the rice is cold, every single day of our lives together, always, in Madurai',
      },
      functions: [
        { ...fn, name: LONG, venueName: LONG, notes: LONG, dressCode: LONG },
        ...sample.functions.slice(1),
      ],
      rsvp: { ...sample.rsvp, askFood: true, foodOptions: [LONG.slice(0, 30), 'Jain'] },
      links: [{ ...sample.links[0]!, label: LONG.slice(0, 40) }],
      faq: [{ q: `Where should we park if we come by car with grandparents to ${LONG}?`, a: LONG }],
      look: { ...sample.look, fonts: 'easy' },
    } as EventContent)
    const page = await phone({ ...still, viewport: { width: 360, height: 740 } }, '', html)
    await page.evaluate(() => {
      document.documentElement.setAttribute('data-easy', 'true')
      document.querySelectorAll('details').forEach((d) => (d.open = true))
    })
    await expect.poll(() => lost(page), { timeout: 8_000 }).toEqual([])
    // The kit's biggest letters (easy for elders and "Bigger text"), not a zoomed page.
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('22px')
    expect(await sideways(page)).toBeLessThanOrEqual(0)
    // Nothing lies on top of what follows it.
    expect(
      await page.evaluate(() => {
        const over: string[] = []
        for (const box of document.querySelectorAll(
          '.jh-paper, .jh-form, .jh-ticket > div, .jh-know, .jh-hello',
        )) {
          const kids = [...box.children].filter((k) => k.getClientRects().length)
          kids.slice(1).forEach((k, i) => {
            if (k.getBoundingClientRect().top < kids[i]!.getBoundingClientRect().bottom - 1)
              over.push(k.className)
          })
        }
        return over
      }),
    ).toEqual([])
    // Ordinary headings are never broken inside a word.
    const lines = (selector: string) =>
      page.locator(selector).evaluate((el) => {
        const range = document.createRange()
        range.selectNodeContents(el)
        return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size
      })
    expect(await lines('.jh-first h2')).toBe(1)
    await page.context().close()
  }, 40_000)

  it('keeps photos in shape and long names on the screen on the save-the-date page', async (ctx) => {
    if (!browser) return ctx.skip()
    const sample = loadSample(SAMPLE)
    const html = renderSaveTheDate({
      bundle: buildBundle(dir),
      content: {
        ...sample,
        people: { primary: LONG, secondary: 'പത്മനാഭസ്വാമികൃഷ്ണകുമാരി' },
        saveTheDate: { on: true, scratch: true, photoStrip: true, countdown: true },
        look: { ...sample.look, templateId: 'jacaranda-house', introAnimation: 'none' },
      } as EventContent,
      runtime: {
        eventId: 'evt_preview',
        pageUrl: 'http://localhost/',
        rsvpUrl: '/_rsvp',
        showBadge: true,
        now: NOW,
        assetBase: '/_t/jacaranda-house@1.0.1',
        runtimeBase: '/_lme',
        icsBase: '/_ics/evt_preview',
        reportUrl: 'https://linksmyevent.com/report',
        mediaUrl: (ref, w) => `/_m/evt_preview/${ref.id}/${w}.webp`,
      },
    })
    const page = await phone({ ...still, viewport: { width: 360, height: 740 } }, '', html)
    const shape = await page
      .locator('.lme-strip img')
      .first()
      .evaluate((el) => el.clientWidth / el.clientHeight)
    expect(shape).toBeCloseTo(4 / 3, 1)
    expect(await sideways(page)).toBeLessThanOrEqual(0)
    await page.context().close()
  }, 40_000)

  it('sets both font choices in the kit’s sizes, and Hindi and Malayalam names in their own', async (ctx) => {
    if (!browser) return ctx.skip()
    const css = (page: Page, selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate(
          (el) => [parseFloat(getComputedStyle(el).fontSize), getComputedStyle(el).fontFamily] as const,
        )
    const sample = loadSample(SAMPLE)
    for (const [fonts, letters, root] of [
      ['easy', 'Mukta', 18],
      ['modern', 'Jost', 16],
    ] as const) {
      const page = await phone(
        still,
        '',
        served({ ...sample, look: { ...sample.look, fonts } } as EventContent),
      )
      await expect.poll(async () => (await css(page, 'html'))[0], { timeout: 5_000 }).toBe(root)
      const [size, family] = await css(page, '.jh-reply h2')
      // 12.5cqw of 390 px, a step down for the wider letters.
      expect(size).toBeCloseTo(390 * 0.125 * 0.84, 0)
      expect(family).toMatch(new RegExp(`^"?${letters}`))
      await page.context().close()
    }
    const page = await phone(still, '', served(loadSample('malayalam.json')))
    const wrapped = page.locator('.jh-fn h3 .jh-indic').first()
    await wrapped.waitFor({ state: 'attached' })
    const [small, big] = [await css(page, '.jh-fn h3 .jh-indic'), await css(page, '.jh-fn h3')]
    expect(small[0] / big[0]).toBeCloseTo(0.72, 2)
    expect(big[1]).toContain('Noto Serif Malayalam')
    await page.context().close()
  }, 40_000)

  it('keeps every word of the cover on a low, wide screen, and leaves the kit’s place alone elsewhere', async (ctx) => {
    if (!browser) return ctx.skip()
    const html = served(loadSample(SAMPLE))
    for (const [width, height, moved] of [
      [1366, 650, true],
      [414, 620, true],
      [393, 852, false],
      [1280, 800, false],
    ] as const) {
      const page = await phone({ ...still, viewport: { width, height } }, '', html)
      const at = await page.evaluate(() => {
        const box = (s: string) => document.querySelector(s)!.getBoundingClientRect()
        const [cover, card, words, lawn] = ['.jh-cover', '.jh-card', '.jh-words', '.jh-lawn'].map(box)
        return {
          top: words!.top - cover!.top,
          bottom: cover!.bottom - lawn!.bottom,
          kit: card!.height * 0.05 - (card!.height - cover!.height) / 2,
        }
      })
      expect(at.top, `${width} x ${height}`).toBeGreaterThanOrEqual(11)
      expect(at.bottom, `${width} x ${height}`).toBeGreaterThanOrEqual(11)
      // The kit's own 5% wherever that place is on the screen.
      if (!moved) expect(at.top).toBeCloseTo(at.kit, 0)
      if (!moved) expect(at.bottom).toBeCloseTo(at.kit, 0)
      await page.context().close()
    }
  }, 40_000)

  it('keeps the date and the city clear of “Play our song” and “Bigger text”', async (ctx) => {
    if (!browser) return ctx.skip()
    const sample = switched(loadSample(SAMPLE), { easyMode: true })
    const html = served({
      ...sample,
      city: 'Coonoor, the Nilgiris',
      music: { on: true, song: { kind: 'own', id: 'sng_testsong1', title: 'Our song' } },
    } as EventContent)
    for (const [width, height] of [
      [393, 852],
      [360, 640],
      [375, 553],
    ] as const) {
      const page = await phone({ ...still, viewport: { width, height } }, '', html)
      await page.locator('.lme-song').waitFor({ state: 'visible' })
      const gap = () =>
        page.evaluate(() => {
          const top = (s: string) => document.querySelector(s)!.getBoundingClientRect().top
          const lawn = document.querySelector('.jh-lawn')!.getBoundingClientRect().bottom
          return Math.min(top('.lme-song'), top('.lme-easy')) - lawn
        })
      await expect.poll(gap, { timeout: 5_000, message: `${width} x ${height}` }).toBeGreaterThan(0)
      await page.context().close()
    }
  }, 40_000)

  it('shrinks very long names until the sky above the tree holds them', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone(still, '', served(loadSample('long-names.json')))
    const fits = () =>
      page.evaluate(() => {
        const box = document.querySelector<HTMLElement>('.jh-words')!
        const card = document.querySelector<HTMLElement>('.jh-card')!
        const names = [...document.querySelectorAll<HTMLElement>('.jh-words .jh-n')]
        return (
          box.offsetHeight <= card.clientHeight * 0.265 + 1 &&
          names.every((n) => n.scrollWidth <= n.clientWidth + 1)
        )
      })
    await expect.poll(fits, { timeout: 8_000 }).toBe(true)
    expect(await lost(page)).toEqual([])
    expect(await sideways(page)).toBeLessThanOrEqual(0)
    await page.context().close()
  }, 40_000)

  it('leaves the same space between what is left when sections are switched off', async (ctx) => {
    if (!browser) return ctx.skip()
    const sample = switched(loadSample(SAMPLE), { wishes: true })
    for (const off of [
      [],
      ['countdown'],
      ['story', 'album'],
      ['countdown', 'story', 'album', 'livestream', 'links', 'faq'],
    ]) {
      const page = await phone(still, '', served(without(sample, ...off)))
      const gaps = await page.evaluate(() =>
        [...document.querySelectorAll('.jh-paper')].flatMap((paper) => {
          const kids = [...paper.children].map((k) => k.getBoundingClientRect())
          return kids.slice(1).map((k, i) => Math.round(k.top - kids[i]!.bottom))
        }),
      )
      // 25cqw of 390 px, everywhere.
      expect(new Set(gaps.map((g) => Math.abs(g - 97.5) <= 1)), off.join()).toEqual(new Set([true]))
      await page.context().close()
    }
  }, 60_000)

  it('skips the opening with reduced motion: each ticket has the house in its own light, and nothing moves', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone(still)
    expect(await page.locator('#jh-opening').isVisible()).toBe(false)
    expect(await visibility(page)).toBe('visible')
    expect(
      await page.evaluate(
        () =>
          [...document.querySelectorAll('.jh-w, .jh-w0, .jh-write')].filter(
            (el) => getComputedStyle(el).opacity === '0',
          ).length,
      ),
    ).toBe(0)
    expect(await page.locator('.jh-fly, .jh-bloom, .jh-smoke, .jh-puff').count()).toBe(0)
    expect(
      await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length),
    ).toBe(0)
    expect(await page.locator('.jh-lay').isVisible()).toBe(false)
    const views = page.locator('.jh-fn .jh-view')
    expect(await views.first().isVisible()).toBe(true)
    expect(
      await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.jh-fn')].every((fn) =>
          fn.querySelector('.jh-view')!.getAttribute('src')!.endsWith(`/${fn.dataset.light}.webp`),
        ),
      ),
    ).toBe(true)
    expect(await sideways(page)).toBeLessThanOrEqual(0)
    await page.context().close()
  }, 40_000)

  it('live map on: the map stands inside the ticket and nothing scrolls sideways', async (ctx) => {
    if (!browser) return ctx.skip()
    const html = served(switched(loadSample(SAMPLE), { liveMap: true }))
    const page = await phone({ ...still, viewport: { width: 393, height: 852 } }, '', html)
    await scrollTo(page, '.jh-ticket iframe')
    const box = (await page.locator('.jh-ticket iframe').first().boundingBox())!
    const ticket = (await page.locator('.jh-ticket').first().boundingBox())!
    expect(box.x).toBeGreaterThan(ticket.x)
    expect(box.x + box.width).toBeLessThan(ticket.x + ticket.width)
    expect(Math.round(box.height)).toBe(220)
    expect(await sideways(page)).toBeLessThanOrEqual(0)
    await page.context().close()
  }, 40_000)

  it('ends in the dark strip and keeps “Report this page” clear of the “Bigger text” button', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone(still, '', served(switched(loadSample(SAMPLE), { easyMode: true })))
    await page.locator('.lme-easy').click()
    const gap = () =>
      page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight)
        const box = (s: string) => document.querySelector(s)!.getBoundingClientRect()
        return {
          clear: box('.lme-easy').top - box('.jh-made p').bottom,
          strip: document.documentElement.scrollHeight - window.scrollY - box('main.page').bottom,
        }
      })
    await expect.poll(async () => (await gap()).clear, { timeout: 5_000 }).toBeGreaterThanOrEqual(0)
    expect(Math.abs((await gap()).strip)).toBeLessThanOrEqual(1)
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('20px')
    await page.context().close()
  }, 40_000)

  it('shows the names, the house, the tickets and the reply form without JavaScript', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await phone({ javaScriptEnabled: false })
    expect(await page.locator('#jh-opening').isVisible()).toBe(false)
    expect(await visibility(page)).toBe('visible')
    for (const part of ['.jh-words .jh-n', '.jh-card > img', '.jh-ticket h3', '#jh-name']) {
      const el = page.locator(part).first()
      await el.scrollIntoViewIfNeeded()
      expect(await el.isVisible(), part).toBe(true)
      expect(await opacity(page, part), part).toBe(1)
    }
    await page.context().close()
  }, 40_000)
})
