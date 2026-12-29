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

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'the-ring-box')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/the-ring-box@1.0.0/assets'

/** The same page with only these sections, in this order. */
const ordered = (content: EventContent, types: string[]): EventContent => ({
  ...content,
  sections: types.map((type) => ({ type, enabled: true })) as EventContent['sections'],
})
/** The big pieces of the page, from top to bottom. */
const pieces = (html: string) =>
  [
    ...html.matchAll(
      /<(?:section|div) class="rx-(cover|date|letter-sec|locket|days|ringc|prints|end|reply|live|links|know|fin)"/g,
    ),
  ].map((m) => m[1])
/** The flower beside each function, in order. */
const stems = (html: string) =>
  [
    ...html.matchAll(/class="rx-cutout rx-grow rx-s\d" aria-hidden="true"><img src="[^"]*\/(\w+)\.webp"/g),
  ].map((m) => m[1])

describe('The Ring Box (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, now?: Date) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...(now ? { now } : {}) })
  const html = draw(content)

  it('opens with the owner’s film behind "Open the box"', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain(`poster="${ASSETS}/opening.webp"`)
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain('<p class="rx-tip">Open the box</p>')
    expect(html).toContain('<button type="button" aria-label="Open the invitation"></button>')
    expect(html).toContain('data-part="envelope"')
  })

  it('writes the hosts, the names, the date and the city on the cover, over the film’s last picture', () => {
    expect(html).toContain(`<div class="rx-card"><img src="${ASSETS}/hero.webp"`)
    expect(html).toContain(
      '<p class="rx-hosts rx-w0" data-part="above-names">With the blessings of the Menon and Nair families</p>',
    )
    expect(html).toContain(
      '<h1 data-part="names"><span class="rx-n rx-w0 rx-big" data-rx-s>Priya</span><span class="rx-amp rx-w0">&amp;</span><span class="rx-n rx-w0 rx-big" data-rx-s>Rahul</span></h1>',
    )
    expect(html).toContain('<p class="rx-when rx-w0" data-part="date">14 February 2027<br>Kochi</p>')
    const one = draw({ ...content, city: undefined, people: { primary: 'Anjali' } })
    expect(one).toContain(
      '<h1 data-part="names"><span class="rx-n rx-w0 rx-big" data-rx-s>Anjali</span></h1>',
    )
    expect(one).toContain('<p class="rx-when rx-w0" data-part="date">14 February 2027</p>')
    expect(one).not.toContain('class="rx-hosts')
  })

  it('lays the date on porcelain under the gold leaf heart, with a button for guests who cannot rub', () => {
    expect(html).toContain('<h2 class="rx-write">Save the date</h2>')
    expect(html).toContain(`<div class="rx-heart" data-rx-gold="${ASSETS}/heart-1.webp">`)
    expect(html).toContain('<div class="rx-in4"><i>Sunday</i><em>February</em><b>14</b><i>2027</i></div>')
    expect(html).toContain(
      '<canvas aria-hidden="true"></canvas><button type="button">Rub the gold, or tap here</button>',
    )
    expect(html).toContain('<clipPath id="rx-hrt"')
  })

  it('puts the cover photo and one more photo in the locket, with the tagline under it', () => {
    const locket = html.match(/<section class="rx-locket".*?<\/section>/s)?.[0] ?? ''
    const photos = [...locket.matchAll(/<span class="rx-ph"><img src="([^"]+)"/g)].map((m) => m[1])
    expect(photos).toHaveLength(2)
    // The back half holds an album photo, the front the cover photo: two different pictures.
    expect(photos[0]).not.toBe(photos[1])
    expect(locket).toContain('<span class="rx-ini">P R</span>')
    expect(locket).toContain('aria-label="Open the locket" aria-expanded="false"')
    expect(locket).toContain('<p class="rx-tagline rx-write" data-rx-s>Two families, one celebration</p>')
    // No cover photo: the first two album photos. No photo at all: the garland and the tagline only.
    const album = draw({ ...content, cover: { tagline: 'Hello' } })
    expect(album.match(/<span class="rx-ph">/g)).toHaveLength(2)
    const bare = draw({ ...content, cover: { tagline: 'Hello' }, album: { ...content.album, photos: [] } })
    expect(bare).toContain('class="rx-gar0"')
    expect(bare).not.toContain('class="rx-lk"')
    expect(bare).toContain('>Hello</p>')
    const none = draw({ ...content, cover: {}, album: { ...content.album, photos: [] } })
    expect(none).not.toContain('class="rx-locket"')
    // With the album switched off its photos stay out of the locket.
    const off = draw(ordered(content, ['cover', 'functions', 'footer']))
    const two = [...off.matchAll(/<span class="rx-ph"><img src="([^"]+)"/g)].map((m) => m[1])
    expect(two[0]).toBe(two[1])
  })

  it('stands every function beside its own flower, in the kit’s three rows', () => {
    expect(stems(html)).toEqual(['peony', 'ranunculus', 'sweetpea', 'peony', 'ranunculus'])
    const sides = [...html.matchAll(/<div class="rx-ev( rx-r)?(?: rx-tight)?">/g)].map((m) => Boolean(m[1]))
    // The kit's three rows repeat: flower right, flower left, flower right.
    expect(sides).toEqual([false, true, false, false, true])
    // From the fourth function on, the words beside a peony keep clear of its leaves.
    expect(html.match(/class="rx-ev rx-tight"/g)).toHaveLength(1)
    expect(html).toContain(
      '<h3 class="rx-write" data-rx-s>Haldi</h3><div class="rx-w"><p class="rx-day">Friday, 12 February</p><p>9:00 am to 12:00 pm</p><address><b>Menon House</b>',
    )
    expect(html).toContain('<p class="rx-note"><b>Dress code</b><br>Yellow</p>')
    expect(html).toContain('href="/_ics/evt_preview/fn_haldi0001.ics" download')
    expect(html).toContain('aria-label="Directions to Haldi">Directions</a>')
    // A function with no end time runs "onwards", as in the kit.
    expect(html).toContain('<p>7:00 pm onwards</p>')
  })

  it('names the functions for each occasion, with the engagement first', () => {
    expect(bundle.manifest.occasions).toEqual(['engagement', 'wedding', 'anniversary'])
    expect(html).toContain('<h2 class="rx-write">The celebrations</h2>')
    expect(draw({ ...content, occasion: 'engagement' })).toContain('<h2 class="rx-write">The engagement</h2>')
    expect(draw({ ...content, occasion: 'anniversary' })).toContain(
      '<h2 class="rx-write">The anniversary</h2>',
    )
  })

  it('lists the kit’s live map switch; without a Maps key the function keeps its Directions link only', () => {
    expect(bundle.manifest.options).toEqual(['liveMap'])
    expect(html).not.toContain('<iframe')
    // The local preview has no Maps key, so no map can be drawn live.
    const on = draw({ ...content, settings: { ...content.settings, liveMap: true } })
    expect(on).not.toContain('<iframe')
    expect(on.match(/>Directions<\/a>/g)).toHaveLength(content.functions.length)
  })

  it('keeps the kit’s order whatever order the couple chose', () => {
    expect(pieces(html)).toEqual([
      'cover',
      'date',
      'letter-sec',
      'locket',
      'days',
      'ringc',
      'prints',
      'end',
      'reply',
      'live',
      'links',
      'know',
      'fin',
    ])
    const mixed = draw(
      ordered(content, ['footer', 'album', 'rsvp', 'functions', 'story', 'countdown', 'cover']),
    )
    expect(pieces(mixed)).toEqual([
      'cover',
      'date',
      'letter-sec',
      'locket',
      'days',
      'ringc',
      'prints',
      'end',
      'reply',
      'fin',
    ])
    // Nothing is left over, and the strip under the page is the last thing on the paper.
    expect(mixed).not.toContain('<!--rx:')
    expect(mixed).toMatch(/<footer class="rx-made">.*?<\/footer>\s*<\/main>/s)
  })

  it('gathers watch live, links and good to know on one card, and the wishes under it', () => {
    expect(html).toMatch(/<div class="rx-sheet rx-onecard">\s*<section class="rx-live" id="livestream">/)
    expect(html).toContain('<a class="rx-btn rx-w rx-stream"')
    expect(html).toMatch(/<div class="rx-sheet rx-onecard rx-wishbox"><section id="lme-wishes"/)
    // A missing part closes up without a gap.
    const bare = draw(ordered(content, ['cover', 'functions', 'rsvp', 'footer']))
    expect(bare).not.toContain('class="rx-sheet rx-onecard">')
  })

  it('shows every photo as a pile of prints with buttons; one photo needs none', () => {
    const prints = html.match(/<section class="rx-prints".*?<\/section>/s)?.[0] ?? ''
    expect(prints.match(/<figure>/g)).toHaveLength(content.album.photos.length)
    expect(prints).toContain('role="group" aria-label="Photos, use the arrow keys"')
    expect(prints).toContain('data-go="-1" aria-label="Previous photo"')
    expect(prints).toContain('data-go="1" aria-label="Next photo"')
    const one = draw({ ...content, album: { ...content.album, photos: content.album.photos.slice(0, 1) } })
    expect(one).not.toContain('class="rx-turn"')
    // None of the kit's sample photos of people is shipped.
    for (const name of ['photo-1', 'photo-2'])
      expect(Object.keys(bundle.assets)).not.toContain(`assets/${name}.webp`)
  })

  it('keeps the reply form the renderer expects, in the kit’s words, with the thank-you and the ring behind it', () => {
    expect(html).toContain('<form class="rx-form" data-rsvp')
    expect(html).toContain('<h2 class="rx-write">Will you come?</h2>')
    expect(html).toContain('<p>Please tell us by 31 January.</p>')
    expect(html).toContain('name="fn-fn_haldi0001" value="coming" data-fn="fn_haldi0001"')
    expect(html).toContain('data-when-coming')
    expect(html).toContain('data-stepper')
    expect(html).toContain('data-turnstile')
    expect(html).toContain('data-rsvp-status')
    expect(html).toContain('<button class="rx-btn rx-full rx-send" type="submit">Send reply</button>')
    expect(html).toContain(`<div class="rx-thanks" hidden><img class="rx-thx" src="${ASSETS}/ring.webp"`)
    expect(html).toContain('<b>Thank you</b><span class="rx-who"></span>, we have your reply.</p>')
  })

  it('counts down to the day in the band of diamonds, and the countdown is gone after it', () => {
    expect(html).toMatch(/<div class="rx-count rx-w" role="timer" data-rx-clock="[^"]+">/)
    expect(html).toContain('<h2 class="rx-write">Counting the days</h2>')
    expect(html).toContain(`<img src="${ASSETS}/band.webp"`)
    expect(draw(content, new Date('2027-03-01T06:00:00Z'))).not.toContain('id="countdown"')
  })

  it('uses the kit’s letters for the couple’s two font choices', () => {
    expect(html).not.toMatch(/<html[^>]*data-rx-fonts/)
    expect(draw({ ...content, look: { ...content.look, fonts: 'easy' } })).toContain(
      'data-rx-fonts="elders" style=',
    )
    expect(draw({ ...content, look: { ...content.look, fonts: 'modern' } })).toContain(
      'data-rx-fonts="modern" style=',
    )
  })

  it('escapes the couple’s words everywhere, marks included', () => {
    const sly = draw({
      ...content,
      people: { primary: '<!--rx:fin-->', secondary: '<b>x</b>' },
      story: { heading: '<!--rx:end-->', text: '<script>1</script>' },
    })
    expect(sly).not.toContain('<b>x</b>')
    expect(sly).not.toContain('<script>1</script>')
    expect(pieces(sly).filter((p) => p === 'fin')).toHaveLength(1)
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
const locked = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('rx-locked'))
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const opacity = (page: Page, sel: string) =>
  page
    .locator(sel)
    .first()
    .evaluate((e) => getComputedStyle(e).opacity)
/** Past the film: the kit has no Skip, so the tests jump the film to its handover. */
async function past(page: Page) {
  await page.waitForFunction(() => document.documentElement.classList.contains('rx-locked'))
  await page.locator('.rx-opening button').click()
  await page.locator('.rx-film').evaluate((v: HTMLVideoElement) => {
    v.currentTime = 6.2
  })
  await page.waitForSelector('.rx-opening', { state: 'detached', timeout: 30_000 })
}
const toPart = (page: Page, sel: string) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)!
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 120 })
  }, sel)

describe('The Ring Box in a browser', () => {
  it('waits on the closed box, plays the film on the tap, hands over at 6.1 s and writes the names', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('rx-locked'))
    expect(await page.locator('.rx-tip').isVisible()).toBe(true)
    // The cover's words wait behind the film.
    expect(await opacity(page, '.rx-cover h1 .rx-n')).toBe('0')
    const started = Date.now()
    await page.locator('.rx-opening button').click()
    const film = page.locator('.rx-film')
    const plays = await film.evaluate(
      (v: HTMLVideoElement) =>
        new Promise<boolean>((done) => {
          const t = Date.now()
          const look = () =>
            v.currentTime > 0.3 ? done(true) : Date.now() - t > 3000 ? done(false) : setTimeout(look, 100)
          look()
        }),
    )
    await page.waitForSelector('.rx-opening', { state: 'detached', timeout: 30_000 })
    // The kit plays 6.1 s of film, then fades over 1.1 s. (A browser that cannot play the film gives way after 4 s.)
    expect(Date.now() - started).toBeGreaterThan(plays ? 7_000 : 4_900)
    expect(await locked(page)).toBe(false)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    await expect.poll(() => opacity(page, '.rx-cover h1 .rx-n'), { timeout: 10_000 }).toBe('1')
    await expect.poll(() => opacity(page, '.rx-when'), { timeout: 10_000 }).toBe('1')
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('the gold leaf gives way to the date when it is rubbed, and at once from the button', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await past(page)
    await toPart(page, '.rx-heart')
    const canvas = page.locator('.rx-heart canvas')
    await expect.poll(() => canvas.evaluate((c: HTMLCanvasElement) => c.width)).toBeGreaterThan(200)
    const box = (await canvas.boundingBox())!
    // Rub in rows across the heart.
    for (let row = 0.12; row < 0.8; row += 0.11) {
      await page.mouse.move(box.x + box.width * 0.08, box.y + box.height * row)
      await page.mouse.down()
      await page.mouse.move(box.x + box.width * 0.92, box.y + box.height * row, { steps: 12 })
      await page.mouse.up()
      if (await page.locator('.rx-heart.rx-open').count()) break
    }
    await page.waitForSelector('.rx-heart.rx-open', { timeout: 5_000 })
    await page.waitForSelector('.rx-heart canvas', { state: 'detached', timeout: 5_000 })
    expect(await page.locator('.rx-heart button').count()).toBe(0)
    expect(await page.locator('.rx-in4 b').innerText()).toBe('14')
    expect(errors).toEqual([])
    await page.context().close()
    // The button does the same in one tap.
    const again = await phone()
    await past(again.page)
    await toPart(again.page, '.rx-heart')
    await again.page.getByRole('button', { name: 'Rub the gold, or tap here' }).click()
    await again.page.waitForSelector('.rx-heart canvas', { state: 'detached', timeout: 5_000 })
    await again.page.context().close()
  }, 120_000)

  it('the locket opens by itself, and closes and opens with a tap', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await past(page)
    const lk = page.locator('.rx-lk')
    expect(await lk.getAttribute('aria-expanded')).toBe('false')
    await toPart(page, '.rx-gar0')
    await expect.poll(() => lk.getAttribute('aria-expanded'), { timeout: 8_000 }).toBe('true')
    expect(await lk.getAttribute('aria-label')).toBe('Close the locket')
    await lk.click({ force: true })
    expect(await lk.getAttribute('aria-expanded')).toBe('false')
    await lk.click({ force: true })
    expect(await lk.getAttribute('aria-expanded')).toBe('true')
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('each stem grows from its foot as it comes on screen', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await past(page)
    const stem = page.locator('.rx-ev .rx-cutout img').first()
    // Hidden until its turn.
    expect(await stem.evaluate((e) => getComputedStyle(e).opacity)).toBe('0')
    await toPart(page, '.rx-ev')
    await expect
      .poll(() => stem.evaluate((e) => getComputedStyle(e).clipPath), { timeout: 5_000 })
      .toMatch(/^inset\(/)
    // Grown: the cut is gone and the stem moves a little in the air.
    await expect
      .poll(
        () =>
          stem.evaluate(
            (e) =>
              getComputedStyle(e).clipPath === 'none' &&
              e.getAnimations().some((a) => a.playState === 'running'),
          ),
        { timeout: 10_000 },
      )
      .toBe(true)
    expect(await stem.evaluate((e) => getComputedStyle(e).opacity)).toBe('1')
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('no flower lies over a function’s words, from 360 to 430 px wide', async (ctx) => {
    if (!browser) return ctx.skip()
    for (const sample of [SAMPLE, 'long-names.json', 'malayalam.json'])
      for (const width of [360, 390, 430]) {
        const { page } = await phone({ viewport: { width, height: 844 }, reducedMotion: 'reduce' }, sample)
        // For each function: how many points of its lines of text have a painted part of the flower under them.
        const under = await page.evaluate(async () => {
          const out: number[] = []
          for (const ev of document.querySelectorAll('.rx-ev')) {
            const img = ev.querySelector<HTMLImageElement>('.rx-cutout img')!
            img.loading = 'eager'
            await img.decode().catch(() => {})
            const cv = document.createElement('canvas')
            cv.width = img.naturalWidth
            cv.height = img.naturalHeight
            const g = cv.getContext('2d')!
            g.drawImage(img, 0, 0)
            const d = g.getImageData(0, 0, cv.width, cv.height).data
            const q = img.getBoundingClientRect()
            const flip = ev.classList.contains('rx-r')
            let hit = 0
            const walk = document.createTreeWalker(ev.querySelector('.rx-fn')!, NodeFilter.SHOW_TEXT)
            for (let t = walk.nextNode(); t; t = walk.nextNode()) {
              const range = document.createRange()
              range.selectNodeContents(t)
              for (const k of range.getClientRects())
                for (let x = k.left; x <= k.right; x += 3)
                  for (let y = k.top + 2; y <= k.bottom - 2; y += 3) {
                    let u = (x - q.left) / q.width
                    const v = (y - q.top) / q.height
                    if (flip) u = 1 - u
                    if (u < 0 || u >= 1 || v < 0 || v >= 1) continue
                    if (d[(Math.floor(v * cv.height) * cv.width + Math.floor(u * cv.width)) * 4 + 3]! > 40)
                      hit++
                  }
            }
            out.push(hit)
          }
          return out
        })
        expect(under.length).toBeGreaterThan(3)
        // The first three rows are the kit's own. Every later row is clear, and so is the whole default sample.
        expect(sample === SAMPLE ? under : under.slice(3), `${sample} at ${width}px`).toEqual(
          (sample === SAMPLE ? under : under.slice(3)).map(() => 0),
        )
        await page.context().close()
      }
  }, 120_000)

  it('the prints turn with a swipe, the buttons and the arrow keys', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' })
    const top = () =>
      page.evaluate(() => {
        const figs = [...document.querySelectorAll<HTMLElement>('.rx-pile figure')]
        const first = figs.reduce((a, b) => (+a.style.zIndex > +b.style.zIndex ? a : b))
        return figs.indexOf(first)
      })
    expect(await top()).toBe(0)
    await toPart(page, '.rx-pile')
    await page.getByRole('button', { name: 'Next photo' }).click()
    expect(await top()).toBe(1)
    await page.locator('.rx-pile').focus()
    await page.keyboard.press('ArrowRight')
    expect(await top()).toBe(2)
    const box = (await page.locator('.rx-pile').boundingBox())!
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.4)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.4, { steps: 6 })
    await page.mouse.up()
    expect(await top()).toBe(3)
    // Only the top print can be reached.
    expect(await page.locator('.rx-pile figure:not([inert])').count()).toBe(1)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('once the reply is saved the card stays and its words change to the thank-you with the ring', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await past(page)
    await page.route('**/_rsvp', (route) =>
      route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) }),
    )
    await toPart(page, '#rsvp')
    await page.locator('#rx-name').fill('Asha')
    const coming = page.locator('.rx-pick input[value="coming"]')
    for (let i = 0; i < (await coming.count()); i++) await coming.nth(i).check({ force: true })
    await page.getByRole('button', { name: 'Send reply' }).click()
    await page.waitForSelector('.rx-thanks:not([hidden])', { timeout: 15_000 })
    expect(await page.locator('.rx-done').innerText()).toMatch(/Thank you\s*Asha, we have your reply\./)
    expect(await page.locator('.rx-thx').isVisible()).toBe(true)
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    // The card itself is still there, in its gold arch.
    expect(await page.locator('.rx-letter').isVisible()).toBe(true)
    await expect.poll(() => opacity(page, '.rx-thx'), { timeout: 10_000 }).toBe('1')
    // "Change my reply" brings the form back.
    const back = page.locator('.lme-ty-back')
    await back.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {})
    if (await back.isVisible()) await back.click()
    await page.locator('.rx-again').click()
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(true)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('counts down every second inside the band of diamonds', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.rx-count .rx-c3').isVisible()).toBe(true)
    const sec = page.locator('.rx-count [data-k=sec]')
    const first = await sec.innerText()
    await expect.poll(() => sec.innerText(), { timeout: 5_000 }).not.toBe(first)
    await page.context().close()
  }, 60_000)

  it('"Bigger text" makes the letters larger without zooming the page', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    const size = () => page.locator('.rx-storytext').evaluate((e) => parseFloat(getComputedStyle(e).fontSize))
    const before = await size()
    await page.evaluate(() => (document.documentElement.dataset.easy = 'true'))
    expect(await size()).toBeCloseTo(before * 1.25, 1)
    expect(await page.evaluate(() => getComputedStyle(document.body).zoom)).toBe('1')
    expect(await sideways(page)).toBe(0)
    await page.context().close()
  }, 60_000)

  it('with less motion: no opening, nothing hidden, the date and the locket already open', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.rx-opening').count()).toBe(0)
    expect(await locked(page)).toBe(false)
    for (const sel of [
      '.rx-cover h1 .rx-n',
      '.rx-hosts',
      '.rx-ev h3',
      '.rx-fn .rx-w',
      '.rx-form',
      '.rx-ev .rx-cutout img',
    ])
      expect(await opacity(page, sel)).toBe('1')
    expect(await page.locator('.rx-heart canvas').count()).toBe(0)
    expect(await page.locator('.rx-heart button').count()).toBe(0)
    expect(await page.locator('.rx-lk').getAttribute('aria-expanded')).toBe('true')
    expect(await page.locator('.rx-liquid').count()).toBe(0)
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('shrinks very long names until the cover holds them, with no sideways scroll', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' }, 'long-names.json')
    for (const n of await page.locator('.rx-cover h1 .rx-n').all())
      expect(await n.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
    // The words stay in the top half of the cover, above the ring box.
    const words = (await page.locator('.rx-words').boundingBox())!
    expect(words.y + words.height).toBeLessThanOrEqual(844 * 0.5)
    for (const h of await page.locator('.rx-ev h3, .rx-fin .rx-names').all())
      expect(await h.evaluate((e) => e.scrollWidth <= e.clientWidth + 2)).toBe(true)
    expect(await sideways(page)).toBe(0)
    await page.context().close()
  }, 60_000)

  it('without JavaScript: no opening, and the names, the date, the functions and the reply form are there', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ javaScriptEnabled: false })
    expect(await page.locator('.rx-opening').isVisible()).toBe(false)
    expect(await page.locator('.rx-cover h1').isVisible()).toBe(true)
    expect(await page.locator('.rx-in4 b').isVisible()).toBe(true)
    expect(await page.locator('.rx-heart button').isVisible()).toBe(false)
    expect(await page.locator('.rx-fn').count()).toBe(5)
    expect(await page.locator('form[data-rsvp] button[type=submit]').isVisible()).toBe(true)
    expect(await sideways(page)).toBe(0)
    await page.context().close()
  }, 60_000)
})
