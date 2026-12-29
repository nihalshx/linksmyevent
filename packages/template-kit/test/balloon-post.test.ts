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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'balloon-post')
const SAMPLE = 'birthday.json'
const ASSETS = '/_t/balloon-post@1.0.0/assets'

type Fn = EventContent['functions'][number]
const birthday = loadSample(SAMPLE)
const wedding = loadSample('wedding-5-functions.json')
const fn = (n: number, name: string, from: string, to: string | undefined, more: Partial<Fn> = {}): Fn => ({
  ...birthday.functions[0]!,
  id: `fn_party000${n}`,
  name,
  startsAt: `2027-03-20T${from}:00+05:30`,
  endsAt: to ? `2027-03-20T${to}:00+05:30` : undefined,
  venueName: 'Kite Hill Park',
  address: 'North gate, by the big oak',
  dressCode: undefined,
  ...more,
})
/** A whole birthday page, as the kit's own sample is: three events, a story, two photos and every card. */
const party: EventContent = {
  ...birthday,
  story: { heading: 'Five already', text: 'He counts clouds and collects buttons.' },
  functions: [
    fn(1, 'Puppet show', '15:00', '16:30', { notes: 'The front row is for the smallest.' }),
    fn(2, 'Cake and candles', '16:30', '17:30', { dressCode: 'Anything with stripes' }),
    fn(3, 'Lemonade on the lawn', '17:30', undefined),
  ],
  album: { ...birthday.album, photos: wedding.album.photos.slice(0, 2) },
  livestream: { url: 'https://example.com/live', label: 'Grandparents far away can watch.' },
  links: [
    { id: 'lnk_songs001', kind: 'other', label: 'Songs for the party', url: 'https://example.com/songs' },
  ],
  faq: [
    { q: 'Can parents stay?', a: 'Please do. There is coffee.' },
    { q: 'What if it rains?', a: 'Then we play in the tent.' },
  ],
  sections: (
    [
      'cover',
      'countdown',
      'functions',
      'story',
      'album',
      'rsvp',
      'livestream',
      'links',
      'faq',
      'footer',
    ] as const
  ).map((type) => ({ type, enabled: true })),
}
/** Five events (the kit was drawn with three). */
const five: EventContent = {
  ...party,
  functions: [
    ...party.functions,
    fn(4, 'Magic and games', '18:30', '19:00'),
    fn(5, 'Goodnight story', '19:00', '19:30'),
  ],
}
const longNames: EventContent = {
  ...five,
  people: {
    primary: 'Venkatanarasimharajuvaripeta Anantapadmanabhan',
    hosts: 'Hosted with love by Smt. Lakshmikutty Amma and Shri Padmanabhan Thampi of Thiruvananthapuram',
  },
  cover: { ...five.cover, tagline: 'Supercalifragilisticexpialidocious celebrations' },
  functions: five.functions.map((f, i) =>
    i ? f : { ...f, name: 'Thiruvananthapurathekkulla extraordinarily long puppet show' },
  ),
}
const malayalam: EventContent = {
  ...five,
  people: { primary: 'ആരവ്', hosts: 'അമ്മയും അച്ഛനും നിങ്ങളെ ക്ഷണിക്കുന്നു' },
  city: 'കൊച്ചി',
  cover: { ...five.cover, tagline: 'ഞങ്ങളുടെ കുഞ്ഞിന് അഞ്ച് വയസ്സ്' },
  functions: five.functions.map((f, i) => ({
    ...f,
    name: ['പാവകളി', 'കേക്ക് മുറിക്കൽ', 'സദ്യ', 'മാജിക് ഷോ', 'കഥ പറയൽ'][i]!,
  })),
}
const noPhotos: EventContent = {
  ...five,
  cover: { tagline: five.cover.tagline },
  album: { ...five.album, photos: [] },
}

/** The same page with only these sections, in this order. */
const ordered = (content: EventContent, types: string[]): EventContent => ({
  ...content,
  sections: types.map((type) => ({ type, enabled: true })) as EventContent['sections'],
})
/** The big pieces of the page, from top to bottom. */
const pieces = (html: string) =>
  [
    ...html.matchAll(
      /<(?:section|div|footer) class="bp-(cover|sky|stops|stop|balloon|reply|live|links|know|wishbox|closing|made)"/g,
    ),
  ].map((m) => m[1])
/** The picture on each event's cloud, in order. */
const isles = (html: string) =>
  [...html.matchAll(/class="bp-prop bp-isle"><img src="[^"]*\/(\w+)\.webp"/g)].map((m) => m[1])

describe('Balloon Post (markup)', () => {
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, now?: Date) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...(now ? { now } : {}) })
  const html = draw(birthday)
  const whole = draw(party)

  it('is a birthday design, the first one', () => {
    expect(bundle.manifest.occasions).toEqual(['birthday'])
    expect(bundle.manifest.tier).toBe('premium')
  })

  it('opens with the owner’s film behind a soft ring, with no instruction words', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain(`poster="${ASSETS}/opening-first.webp"`)
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain('<span class="bp-tip" aria-hidden="true"><i></i></span>')
    // The tap target has a name for people who cannot see the ring.
    expect(html).toContain('<button type="button" aria-label="Open the invitation"></button>')
    expect(html).toContain('data-part="envelope"')
  })

  it('writes the hosts, the one name, the date and the city on the cover, over the film’s last picture', () => {
    expect(html).toContain(`<div class="bp-card"><img src="${ASSETS}/hero.webp"`)
    expect(html).toContain('<p class="bp-hosts bp-w0" data-part="above-names">Hosted by Neha and Vikram</p>')
    expect(html).toContain(
      '<h1 data-part="names"><span class="bp-n bp-w0 bp-big" data-bp-s>Aarav</span></h1>',
    )
    expect(html).toContain('<p class="bp-when bp-w0" data-part="date">20 March 2027<br>Bengaluru</p>')
    const bare = draw({ ...birthday, city: undefined, people: { primary: 'Mia' } })
    expect(bare).toContain('<p class="bp-when bp-w0" data-part="date">20 March 2027</p>')
    expect(bare).not.toContain('class="bp-hosts')
    // Twins, or a page with two names: both stand on the cover and at the end.
    const two = draw({ ...birthday, people: { primary: 'Mia', secondary: 'Noah' } })
    expect(two).toContain(
      '<span class="bp-n bp-w0 bp-big" data-bp-s>Mia</span><span class="bp-amp bp-w0">&amp;</span><span class="bp-n bp-w0 bp-big" data-bp-s>Noah</span>',
    )
    expect(two).toContain('<span data-bp-s>Mia</span> <i>&amp;</i> <span data-bp-s>Noah</span>')
  })

  it('shows the cover photo as an instant print with the tagline under it, as the first stop', () => {
    const first = html.match(/<section class="bp-stop" data-part="welcome">.*?<\/section>/s)?.[0] ?? ''
    expect(first).toMatch(/<div class="bp-frame bp-w"><img src="[^"]+" srcset="[^"]+"/)
    expect(first).toContain('alt="Aarav with a toy rocket"')
    expect(first).toContain('<p class="bp-tagline bp-write" data-bp-s>Blast off to space with us</p>')
    const words = draw({ ...birthday, cover: { tagline: 'Hello' } })
    expect(words).not.toContain('class="bp-frame bp-w"')
    expect(words).toContain('>Hello</p>')
    expect(draw({ ...birthday, cover: {} })).not.toContain('data-part="welcome"')
  })

  it('counts down on a row of four kites, and the countdown is gone after the day', () => {
    expect(html).toContain('<h2 class="bp-write">Days to go</h2>')
    expect(html).toMatch(/<div class="bp-count bp-w" role="timer" data-bp-clock="[^"]+">/)
    for (const k of ['days', 'hours', 'min', 'sec']) expect(html).toContain(`data-k="${k}"`)
    expect(html.match(/<div class="bp-c\d"/g)).toHaveLength(4)
    expect(draw(birthday, new Date('2027-04-01T06:00:00Z'))).not.toContain('id="countdown"')
  })

  it('stands every event on its own cloud, with the picture that suits its name', () => {
    expect(isles(html)).toEqual(['cake'])
    expect(isles(whole)).toEqual(['puppets', 'cake', 'table'])
    // A name the kit's lists do not know takes the next picture that is free, then they go round.
    expect(isles(draw(five))).toEqual(['puppets', 'cake', 'table', 'puppets', 'cake'])
    expect(isles(draw(malayalam))).toEqual(['puppets', 'cake', 'table', 'table', 'cake'])
    expect(html).toContain(
      '<h3 class="bp-write" data-bp-s>Birthday party</h3><div class="bp-w"><p class="bp-day">Saturday, 20 March</p><p>4:00 pm to 7:00 pm</p><address><b>Funcity Play Area</b><br>Phoenix Marketcity, Whitefield Main Road, Bengaluru</address>',
    )
    expect(html).toContain('<p class="bp-note"><b>Dress code</b><br>Space costumes welcome</p>')
    expect(html).toContain('href="/_ics/evt_preview/fn_party0001.ics" download')
    expect(html).toContain('aria-label="Directions to Birthday party">Directions</a>')
    expect(whole).toContain('<p class="bp-note">The front row is for the smallest.</p>')
    // An event with no end time runs "onwards", as in the kit.
    expect(whole).toContain('<p>5:30 pm onwards</p>')
  })

  it('calls the events "The party", and has the kit’s words for other occasions', () => {
    expect(html).toContain('<h2 class="bp-write bp-title">The party</h2>')
    expect(html.match(/class="bp-write bp-title"/g)).toHaveLength(1)
    expect(draw({ ...birthday, occasion: 'baby_shower' })).toContain('bp-title">The shower</h2>')
    expect(draw({ ...birthday, occasion: 'wedding' })).toContain('bp-title">The celebrations</h2>')
  })

  it('lists the kit’s live map switch; without a Maps key the event keeps its Directions link only', () => {
    expect(bundle.manifest.options).toEqual(['liveMap'])
    expect(html).not.toContain('<iframe')
    const on = draw({ ...party, settings: { ...party.settings, liveMap: true } })
    expect(on).not.toContain('<iframe')
    expect(on.match(/>Directions<\/a>/g)).toHaveLength(3)
  })

  it('keeps the kit’s order whatever order the family chose', () => {
    const kit = [
      'cover',
      'sky',
      'stops',
      ...['welcome', 'countdown', 'fn', 'fn', 'fn', 'story', 'photos'].map(() => 'stop'),
      'balloon',
      'reply',
      'live',
      'links',
      'know',
      'wishbox',
      'closing',
      'made',
    ]
    expect(pieces(whole)).toEqual(kit)
    const mixed = draw(
      ordered(party, [
        'footer',
        'faq',
        'album',
        'rsvp',
        'links',
        'functions',
        'livestream',
        'story',
        'countdown',
        'cover',
      ]),
    )
    expect(pieces(mixed)).toEqual(kit)
    const stops = [...mixed.matchAll(/<section class="bp-stop"(?: id="(\w+)")?/g)].map((m) => m[1] ?? '')
    expect(stops).toEqual(['', 'countdown', 'functions', '', '', 'story', 'album'])
    // Nothing is left over, and the strip under the page is the last thing in it.
    expect(mixed).not.toContain('<!--bp:')
    expect(mixed).toMatch(/<footer class="bp-made">.*?<\/footer>\s*<\/main>/s)
    // A missing part closes up without a gap.
    expect(pieces(draw(ordered(party, ['cover', 'functions', 'footer'])))).toEqual([
      'cover',
      'sky',
      'stops',
      'stop',
      'stop',
      'stop',
      'stop',
      'balloon',
      'wishbox',
      'closing',
      'made',
    ])
  })

  it('fills the sky with the kit’s fifteen clouds, every other one turned round', () => {
    expect(html.match(/<span class="bp-puff/g)).toHaveLength(15)
    expect(html.match(/<span class="bp-puff bp-flip"/g)).toHaveLength(7)
    expect(html).toContain(
      '<span class="bp-puff" data-s="0.06" style="top:3%;left:-22.44cqw;width:34cqw;opacity:0.7" aria-hidden="true">',
    )
    expect(html).toContain(
      '<span class="bp-puff bp-flip" data-s="0.11" style="top:9.3%;right:-43.86cqw;width:71cqw;opacity:0.95" aria-hidden="true">',
    )
    expect(html).toContain(
      `<div class="bp-balloon" data-part="balloon" aria-hidden="true"><img src="${ASSETS}/balloon.webp"`,
    )
  })

  it('gives watch live, links and good to know a card each, and the wishes a card under them', () => {
    expect(whole).toContain('<section class="bp-live" id="livestream"><div class="bp-sheet">')
    expect(whole).toContain('<a class="bp-btn bp-w bp-stream"')
    expect(whole).toContain('<section class="bp-links" id="links"><div class="bp-sheet">')
    expect(whole).toContain(
      '<section class="bp-know" id="faq" data-part="good-to-know"><div class="bp-sheet">',
    )
    expect(whole).toContain(
      '<details><summary>Can parents stay?</summary><p>Please do. There is coffee.</p></details>',
    )
    expect(whole).toMatch(/<div class="bp-wishbox"><div class="bp-sheet"><section id="lme-wishes"/)
    expect(html).not.toContain('class="bp-live"')
    expect(html).not.toContain('class="bp-know"')
  })

  it('shows every photo as an instant print in a row; none of the kit’s sample photos is shipped', () => {
    const prints = whole.match(/<section class="bp-stop" id="album".*?<\/section>/s)?.[0] ?? ''
    expect(prints).toContain('<h2 class="bp-write">Photos</h2>')
    expect(prints).toContain('<div class="bp-album bp-w" tabindex="0" role="group" aria-label="Photos">')
    expect(prints.match(/<figure class="bp-frame">/g)).toHaveLength(2)
    expect(html).not.toContain('id="album"')
    for (const name of ['photo-1', 'photo-2'])
      expect(Object.keys(bundle.assets)).not.toContain(`assets/${name}.webp`)
  })

  it('keeps the reply form the renderer expects, as an airmail letter with the balloon on its stamp', () => {
    expect(html).toContain('<div class="bp-sheet bp-letter">')
    expect(html).toContain(`<span class="bp-stamp" aria-hidden="true"><img src="${ASSETS}/balloon.webp"`)
    expect(html).toContain('<form class="bp-form" data-rsvp')
    expect(html).toContain('<h2 class="bp-write">Will you come?</h2>')
    expect(html).toContain('<p>Please tell us by 15 March.</p>')
    expect(html).toContain('name="fn-fn_party0001" value="coming" data-fn="fn_party0001"')
    expect(html).toContain('data-when-coming')
    expect(html).toContain('data-stepper')
    expect(html).toContain('data-turnstile')
    expect(html).toContain('data-rsvp-status')
    expect(html).toContain('<button class="bp-btn bp-full bp-send" type="submit">Send reply</button>')
    expect(html).toContain(`<div class="bp-thanks" hidden><img class="bp-thx" src="${ASSETS}/balloon.webp"`)
    expect(html).toContain('<b>Thank you</b><span class="bp-who"></span>, we have your reply.</p>')
    // A birthday child does not read the replies: the family does.
    expect(html).toContain('Your reply is shared only with Aarav’s family.')
    expect(draw({ ...wedding, occasion: 'wedding' })).toContain(
      'Your reply is shared only with Priya and Rahul.',
    )
  })

  it('ends with night over the cloud town and the name, and leaves out the kit’s closing line', () => {
    const end = html.match(/<section class="bp-closing".*?<\/section>/s)?.[0] ?? ''
    expect(end).toContain(`<img class="bp-pict" src="${ASSETS}/hero.webp"`)
    expect(end).toContain('<p class="bp-names bp-write"><span data-bp-s>Aarav</span></p>')
    expect(end.match(/<p/g)).toHaveLength(1)
  })

  it('uses the kit’s letters for the family’s two font choices', () => {
    expect(html).not.toMatch(/<html[^>]*data-bp-fonts/)
    expect(draw({ ...birthday, look: { ...birthday.look, fonts: 'easy' } })).toMatch(
      /<html[^>]*data-bp-fonts="elders"/,
    )
    expect(draw({ ...birthday, look: { ...birthday.look, fonts: 'modern' } })).toMatch(
      /<html[^>]*data-bp-fonts="modern"/,
    )
  })

  it('leaves the opening out of the family’s preview', () => {
    const preview = renderLocal(bundle, birthday, { origin: 'http://localhost', preview: 'page' })
    expect(preview).not.toContain('class="bp-opening"')
    expect(preview).toContain('class="bp-cover"')
  })

  it('escapes the family’s words everywhere, marks included', () => {
    const sly = draw({
      ...party,
      people: { primary: '<!--bp:fin-->', hosts: '<b>x</b>' },
      story: { heading: '<!--bp:end-->', text: '<script>1</script>' },
    })
    expect(sly).not.toContain('<b>x</b>')
    expect(sly).not.toContain('<script>1</script>')
    expect(pieces(sly).filter((p) => p === 'closing')).toHaveLength(1)
  })
})

// ---------------------------------------------------------------- in a browser
let browser: Browser | null = null
let server: Server | undefined
let origin = ''

beforeAll(async () => {
  browser = await launchBrowser()
  if (!browser) return
  const preview = await startPreview(dir, 0, { quiet: true })
  server = preview.server
  origin = `http://localhost:${preview.port}`
}, 60_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
})

/** A phone on the page. A sample file is drawn by the preview; other content is drawn here and served in its place. */
async function phone(
  options: BrowserContextOptions = {},
  content: EventContent | string = SAMPLE,
): Promise<{ page: Page; errors: string[] }> {
  const context = await browser!.newContext({ viewport: { width: 390, height: 844 }, ...options })
  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  if (typeof content !== 'string')
    await page.route('**/render?*', (route) =>
      route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: renderLocal(buildBundle(dir), content, { origin }),
      }),
    )
  await page.goto(`${origin}/render?sample=${typeof content === 'string' ? content : SAMPLE}`, {
    waitUntil: 'load',
  })
  return { page, errors }
}
const locked = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('bp-locked'))
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const opacity = (page: Page, sel: string) =>
  page
    .locator(sel)
    .first()
    .evaluate((e) => getComputedStyle(e).opacity)
/** Past the film: the kit has no Skip, so the tests jump the film to its handover. */
async function past(page: Page) {
  await page.waitForFunction(() => document.documentElement.classList.contains('bp-locked'))
  await page.locator('.bp-opening button').click()
  await page.locator('.bp-film').evaluate((v: HTMLVideoElement) => {
    v.currentTime = 6.6
  })
  await page.waitForSelector('.bp-opening', { state: 'detached', timeout: 30_000 })
}
const toPart = (page: Page, sel: string) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)!
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 120 })
  }, sel)
/** Where the balloon is: across the sky (0 left edge, 1 right edge) and down it, in px. */
const balloonAt = (page: Page) =>
  page.evaluate(() => {
    const m = new DOMMatrix(getComputedStyle(document.querySelector('.bp-balloon')!).transform)
    return { x: m.m41 / document.querySelector('.bp-sky')!.clientWidth, y: m.m42 }
  })

describe('Balloon Post in a browser', () => {
  it('waits on the teddy in the basket, plays the film on the tap, hands over at 6.5 s and brings the words', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('bp-locked'))
    // The ring is there, it pulses, and it says nothing.
    expect(await page.locator('.bp-tip').isVisible()).toBe(true)
    expect(await page.locator('.bp-opening').innerText()).toBe('')
    expect(await page.locator('.bp-tip i').evaluate((e) => e.getAnimations().length)).toBe(1)
    expect(await page.getByRole('button', { name: 'Open the invitation' }).count()).toBe(1)
    // The cover's words wait behind the film.
    expect(await opacity(page, '.bp-cover h1 .bp-n')).toBe('0')
    const started = Date.now()
    await page.locator('.bp-opening button').click()
    await expect.poll(() => opacity(page, '.bp-tip'), { timeout: 3_000 }).toBe('0')
    const film = page.locator('.bp-film')
    const plays = await film.evaluate(
      (v: HTMLVideoElement) =>
        new Promise<boolean>((done) => {
          const t = Date.now()
          const look = () =>
            v.currentTime > 0.3 ? done(true) : Date.now() - t > 3000 ? done(false) : setTimeout(look, 100)
          look()
        }),
    )
    await page.waitForSelector('.bp-opening', { state: 'detached', timeout: 30_000 })
    // The kit plays 6.5 s of film, then fades over 1.1 s. (A browser that cannot play the film gives way after 4 s.)
    expect(Date.now() - started).toBeGreaterThan(plays ? 7_400 : 4_900)
    expect(await locked(page)).toBe(false)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    await expect.poll(() => opacity(page, '.bp-cover h1 .bp-n'), { timeout: 10_000 }).toBe('1')
    await expect.poll(() => opacity(page, '.bp-when'), { timeout: 10_000 }).toBe('1')
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('a film that cannot load gives way to the page', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await context.newPage()
    await page.route('**/opening.mp4', (route) => route.abort())
    await page.goto(`${origin}/render?sample=${SAMPLE}`, { waitUntil: 'load' })
    await page.waitForFunction(() => document.documentElement.classList.contains('bp-locked'))
    const started = Date.now()
    await page.locator('.bp-opening button').click()
    await page.waitForSelector('.bp-opening', { state: 'detached', timeout: 10_000 })
    // No film: at most the 4 s wait, then the 1.1 s fade.
    expect(Date.now() - started).toBeLessThan(7_000)
    expect(await locked(page)).toBe(false)
    await expect.poll(() => opacity(page, '.bp-cover h1 .bp-n'), { timeout: 10_000 }).toBe('1')
    await context.close()
  }, 60_000)

  it('a link that ends in #rsvp goes to the reply after the film', async (ctx) => {
    if (!browser) return ctx.skip()
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await context.newPage()
    await page.goto(`${origin}/render?sample=${SAMPLE}#rsvp`, { waitUntil: 'load' })
    await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 3_000 }).toBe(0)
    await past(page)
    await expect
      .poll(() => page.locator('#rsvp').evaluate((e) => Math.abs(e.getBoundingClientRect().top)), {
        timeout: 5_000,
      })
      .toBeLessThan(4)
    await context.close()
  }, 60_000)

  it('the balloon travels down with the scroll and changes sides between stops', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({}, party)
    await past(page)
    const stops = await page.locator('.bp-stop').count()
    expect(stops).toBe(7)
    const seen: { x: number; y: number }[] = []
    // Half way between each stop and the next, once the balloon has come to rest there.
    for (let i = 0; i < stops - 1; i++) {
      await page.evaluate((k) => {
        const all = [...document.querySelectorAll('.bp-stop')]
        const top = (e: Element) => e.getBoundingClientRect().top + scrollY
        scrollTo(0, (top(all[k]!) + top(all[k + 1]!)) / 2 - innerHeight * 0.6)
      }, i)
      await page.waitForTimeout(400)
      let last = await balloonAt(page)
      await expect
        .poll(
          async () => {
            const now = await balloonAt(page)
            const still = Math.abs(now.x - last.x) < 0.004 && Math.abs(now.y - last.y) < 2
            last = now
            return still
          },
          { timeout: 8_000, interval: 250 },
        )
        .toBe(true)
      seen.push(last)
    }
    // Down the sky all the way.
    for (let i = 1; i < seen.length; i++) expect(seen[i]!.y).toBeGreaterThan(seen[i - 1]!.y)
    // It has been at both edges of the sky (the kit's −11 and 84 percent), half out of the picture.
    expect(Math.min(...seen.map((s) => s.x))).toBeLessThan(0.1)
    expect(Math.max(...seen.map((s) => s.x))).toBeGreaterThan(0.6)
    // And it never stays on one side for two stops running.
    const sides = seen.map((s) => s.x > 0.365)
    expect(sides.some((s, i) => i > 0 && s !== sides[i - 1])).toBe(true)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 120_000)

  it('clouds drift at different speeds, the kites and the floating clouds rock, and paper confetti is in the air', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({}, party)
    await past(page)
    await toPart(page, '.bp-count')
    const drift = () =>
      page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.bp-puff')].slice(0, 4).map((p) => {
          const y = new DOMMatrix(getComputedStyle(p).transform).m42
          // how far the cloud has moved for each px it is from the middle of the screen
          const from =
            document.querySelector<HTMLElement>('.bp-sky')!.offsetTop +
            p.offsetTop -
            scrollY -
            innerHeight / 2
          return Math.round((-y / from) * 100) / 100
        }),
      )
    await expect.poll(drift, { timeout: 5_000 }).toEqual([0.06, 0.11, 0.16, 0.21])
    const running = (sel: string) =>
      page.evaluate(
        (s) =>
          [...document.querySelectorAll(s)].filter((e) =>
            e.getAnimations().some((a) => a.playState === 'running'),
          ).length,
        sel,
      )
    expect(await running('.bp-count div')).toBe(4)
    expect(await running('.bp-isle')).toBe(3)
    // The confetti is one canvas over the page that takes no taps; the stars are one inside the night.
    const air = page.locator('canvas.bp-air')
    expect(await air.count()).toBe(1)
    expect(await air.evaluate((c: HTMLCanvasElement) => c.width)).toBeGreaterThan(300)
    expect(await air.evaluate((c) => getComputedStyle(c).pointerEvents)).toBe('none')
    const painted = () =>
      air.evaluate((c: HTMLCanvasElement) => {
        const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
        let n = 0
        for (let i = 3; i < d.length; i += 4) if (d[i]) n++
        return n
      })
    await expect.poll(painted, { timeout: 5_000 }).toBeGreaterThan(50)
    expect(await page.locator('.bp-closing canvas.bp-fx').count()).toBe(1)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('no picture lies over an event’s words, from 360 to 430 px wide, with five events', async (ctx) => {
    if (!browser) return ctx.skip()
    for (const [name, content] of [
      ['five events', five],
      ['long names', longNames],
      ['Malayalam', malayalam],
    ] as const)
      for (const width of [360, 390, 430]) {
        const { page } = await phone({ viewport: { width, height: 844 }, reducedMotion: 'reduce' }, content)
        await page.evaluate(() => document.fonts.ready)
        // For each event: how many points of its lines of text have a painted part of its picture over them.
        const under = await page.evaluate(async () => {
          const out: number[] = []
          for (const stop of document.querySelectorAll('.bp-stop:has(.bp-fn)')) {
            const img = stop.querySelector<HTMLImageElement>('.bp-isle img')!
            img.loading = 'eager'
            await img.decode().catch(() => {})
            const cv = document.createElement('canvas')
            cv.width = img.naturalWidth
            cv.height = img.naturalHeight
            const g = cv.getContext('2d')!
            g.drawImage(img, 0, 0)
            const d = g.getImageData(0, 0, cv.width, cv.height).data
            const q = img.getBoundingClientRect()
            let hit = 0
            const walk = document.createTreeWalker(stop.querySelector('.bp-fn')!, NodeFilter.SHOW_TEXT)
            for (let t = walk.nextNode(); t; t = walk.nextNode()) {
              const range = document.createRange()
              range.selectNodeContents(t)
              for (const k of range.getClientRects())
                for (let x = k.left; x <= k.right; x += 3)
                  for (let y = k.top + 2; y <= k.bottom - 2; y += 3) {
                    const u = (x - q.left) / q.width
                    const v = (y - q.top) / q.height
                    if (u < 0 || u >= 1 || v < 0 || v >= 1) continue
                    // The words stand in front of their cloud; a point counts only if the picture is on top there.
                    if (d[(Math.floor(v * cv.height) * cv.width + Math.floor(u * cv.width)) * 4 + 3]! > 40) {
                      const top = document.elementFromPoint(x, y)
                      if (top === img || top?.contains(img)) hit++
                    }
                  }
            }
            out.push(hit)
          }
          return out
        })
        expect(under, `${name} at ${width}px`).toEqual([0, 0, 0, 0, 0])
        // The photo prints and the stamp keep clear of the words beside them too.
        const clear = await page.evaluate(() => {
          const box = (s: string) => document.querySelector(s)?.getBoundingClientRect()
          const frame = box('[data-part=welcome] .bp-frame')
          const tag = box('.bp-tagline')
          const stamp = box('.bp-stamp')!
          const ask = document.querySelector('.bp-ask h2')!
          const range = document.createRange()
          range.selectNodeContents(ask)
          const meets = [...range.getClientRects()].some(
            (k) =>
              k.right > stamp.left && k.left < stamp.right && k.top < stamp.bottom && k.bottom > stamp.top,
          )
          return { print: !frame || !tag || frame.bottom <= tag.top + 2, stamp: !meets }
        })
        expect(clear, `${name} at ${width}px`).toEqual({ print: true, stamp: true })
        expect(await sideways(page)).toBe(0)
        await page.context().close()
      }
  }, 180_000)

  it('once the reply is saved the letter stays, its words change to the thank-you and the balloon rocks beside them', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await past(page)
    await page.route('**/_rsvp', (route) =>
      route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) }),
    )
    await toPart(page, '#rsvp')
    expect(await page.locator('.bp-stamp').isVisible()).toBe(true)
    await page.locator('#bp-name').fill('Asha')
    const coming = page.locator('.bp-pick input[value="coming"]')
    for (let i = 0; i < (await coming.count()); i++) await coming.nth(i).check({ force: true })
    await page.getByRole('button', { name: 'Send reply' }).click()
    await page.waitForSelector('.bp-thanks:not([hidden])', { timeout: 15_000 })
    expect(await page.locator('.bp-done').innerText()).toMatch(/Thank you\s*Asha, we have your reply\./)
    expect(await page.locator('.bp-thx').isVisible()).toBe(true)
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    // The letter itself is still there, in its airmail edge; the stamp has gone with the form.
    expect(await page.locator('.bp-letter').isVisible()).toBe(true)
    expect(await page.locator('.bp-stamp').isVisible()).toBe(false)
    // The balloon rocks, gently and for as long as the thank-you shows (the kit's 2.2 s swing).
    const rock = await page.locator('.bp-thx').evaluate((e) =>
      e.getAnimations().map((a) => ({
        state: a.playState,
        ms: a.effect?.getComputedTiming().duration,
        n: a.effect?.getComputedTiming().iterations,
      })),
    )
    expect(rock).toEqual([{ state: 'running', ms: 2200, n: Infinity }])
    await expect.poll(() => opacity(page, '.bp-letter'), { timeout: 5_000 }).toBe('1')
    // "Change my reply" brings the form back.
    const back = page.locator('.lme-ty-back')
    await back.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {})
    if (await back.isVisible()) await back.click()
    await page.locator('.bp-again').click()
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(true)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('counts down every second on the kites', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.bp-count .bp-c3').isVisible()).toBe(true)
    const sec = page.locator('.bp-count [data-k=sec]')
    const first = await sec.innerText()
    await expect.poll(() => sec.innerText(), { timeout: 5_000 }).not.toBe(first)
    await page.context().close()
  }, 60_000)

  it('the photos slide sideways as instant prints, and a tap opens one large', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' }, party)
    await toPart(page, '#album')
    const row = page.locator('.bp-album')
    expect(await row.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true)
    // A print keeps the kit's shape: three wide, four high, on a white card.
    const shape = await page
      .locator('.bp-album .bp-frame img')
      .first()
      .evaluate((e) => e.clientWidth / e.clientHeight)
    expect(shape).toBeCloseTo(0.75, 1)
    await page.locator('#album img[srcset]').first().click()
    await page.waitForSelector('.lme-viewer figure img', { timeout: 5_000 })
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('"Bigger text" makes the letters larger without zooming the page', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    const size = () =>
      page.locator('.bp-fn .bp-day').evaluate((e) => parseFloat(getComputedStyle(e).fontSize))
    const before = await size()
    await page.evaluate(() => (document.documentElement.dataset.easy = 'true'))
    expect(await size()).toBeCloseTo(before * 1.25, 1)
    expect(await page.evaluate(() => getComputedStyle(document.body).zoom)).toBe('1')
    expect(await sideways(page)).toBe(0)
    await page.context().close()
  }, 60_000)

  it('with less motion: no opening, no balloon in the air, nothing hidden and nothing moving', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' }, party)
    expect(await page.locator('.bp-opening').count()).toBe(0)
    expect(await locked(page)).toBe(false)
    for (const sel of [
      '.bp-cover h1 .bp-n',
      '.bp-hosts',
      '.bp-tagline',
      '.bp-fn h3',
      '.bp-fn .bp-w',
      '.bp-storytext',
      '.bp-form',
      '.bp-names',
    ])
      expect(await opacity(page, sel)).toBe('1')
    expect(await page.locator('.bp-balloon').isVisible()).toBe(false)
    expect(await page.locator('canvas').count()).toBe(0)
    await page.evaluate(() => scrollTo(0, 1500))
    await page.waitForTimeout(300)
    expect(
      await page
        .locator('.bp-puff')
        .first()
        .evaluate((e) => getComputedStyle(e).transform),
    ).toBe('none')
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('shrinks a very long name until the cover holds it, with no sideways scroll', async (ctx) => {
    if (!browser) return ctx.skip()
    for (const width of [360, 390]) {
      const { page } = await phone({ viewport: { width, height: 844 }, reducedMotion: 'reduce' }, longNames)
      await page.evaluate(() => document.fonts.ready)
      for (const n of await page.locator('.bp-cover h1 .bp-n').all())
        expect(await n.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
      // The words stay in the sky, above the cloud town.
      const words = (await page.locator('.bp-words').boundingBox())!
      expect(words.y + words.height).toBeLessThanOrEqual(844 * 0.42)
      for (const h of await page.locator('.bp-fn h3, .bp-names, .bp-tagline').all())
        expect(await h.evaluate((e) => e.scrollWidth <= e.clientWidth + 2)).toBe(true)
      expect(await sideways(page)).toBe(0)
      await page.context().close()
    }
  }, 60_000)

  it('draws a page with two names, Malayalam, or no photos without breaking', async (ctx) => {
    if (!browser) return ctx.skip()
    for (const content of [
      'wedding-5-functions.json',
      'long-names.json',
      'malayalam.json',
      noPhotos,
      malayalam,
    ]) {
      const { page, errors } = await phone({ reducedMotion: 'reduce' }, content)
      await page.evaluate(() => document.fonts.ready)
      expect(await page.locator('.bp-cover h1 .bp-n').first().isVisible()).toBe(true)
      for (const n of await page.locator('.bp-cover h1 .bp-n').all())
        expect(await n.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
      expect(await page.locator('form[data-rsvp] button[type=submit]').count()).toBe(1)
      expect(await sideways(page)).toBe(0)
      expect(errors).toEqual([])
      await page.context().close()
    }
    // No photos: no print on the first stop and no photos stop; the tagline is still there.
    const { page } = await phone({ reducedMotion: 'reduce' }, noPhotos)
    expect(await page.locator('.bp-frame').count()).toBe(0)
    expect(await page.locator('.bp-tagline').isVisible()).toBe(true)
    await page.context().close()
  }, 120_000)

  it('without JavaScript: no opening, and the name, the date, the party and the reply form are there', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ javaScriptEnabled: false })
    expect(await page.locator('.bp-opening').isVisible()).toBe(false)
    expect(await page.locator('.bp-balloon').isVisible()).toBe(false)
    expect(await page.locator('.bp-cover h1').isVisible()).toBe(true)
    expect(await page.locator('.bp-when').isVisible()).toBe(true)
    expect(await page.locator('.bp-count [data-k=days]').isVisible()).toBe(true)
    expect(await page.locator('.bp-fn').count()).toBe(1)
    expect(await page.locator('form[data-rsvp] button[type=submit]').isVisible()).toBe(true)
    expect(await sideways(page)).toBe(0)
    await page.context().close()
  }, 60_000)
})
