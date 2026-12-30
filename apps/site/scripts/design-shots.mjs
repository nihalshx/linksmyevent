/**
 * Photographs each design's real sample page (/_demo/<id>) for the website's phones and cards:
 *   public/designs/<cover>-opening.webp  the opening (an envelope), as a guest first sees it, if the design has one
 *   public/designs/<cover>.webp          the cover; then <cover>-countdown, -functions, -dress, -reply, -photos,
 *                                        -wishes: one phone screen from the top of each part the design has
 *   public/designs/<cover>-page.webp     the long page from the top (beside the phone on a design card)
 * Each picture is 600 px wide with 450 and 300 px copies beside it (-450, -300; the page: 300 px and -200). The
 * list of what was taken, and from which published version, goes to src/content/design-shots.json; a test fails
 * when a design changes and its pictures do not. Run after a design is published or changed, against a site that serves /_demo/<id>:
 *   node scripts/design-shots.mjs https://linksmyevent.com celeste:celeste rose-swan:rose-swan
 * With the local stack up: API=http://localhost:8787 and the site http://localhost:8788.
 * (each pair is <design id>:<cover name>). DEMO_HEADER="Name: value" sends extra headers to the site (one per line).
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import sharp from 'sharp'

const [base, ...pairs] = process.argv.slice(2)
if (!base || pairs.length === 0) {
  console.error('use: node scripts/design-shots.mjs <site address> <design id>:<cover name> …')
  process.exit(1)
}
const out = new URL('../public/designs/', import.meta.url).pathname
const listFile = new URL('../src/content/design-shots.json', import.meta.url).pathname
const api = process.env.API ?? `${new URL(base).protocol}//api.${new URL(base).host}`
const W = 393
const SCREEN = 852
const SHEET = 2400
/** The phones show only the page, with no clock or camera over it (owner, 28 Dec 2026): a part starts at its own top. */
const STATUS_BAR = 0
/** Where each part starts on every design's page (the section ids the template checker asks for). */
const PARTS = {
  cover: '#cover',
  countdown: '#countdown',
  functions: '#functions',
  dress: '[data-part="dress-code"]',
  reply: '#rsvp',
  photos: '#album',
  wishes: '#lme-wishes',
}
/** A design whose section starts with something else (Riviera Garden's functions start with its welcome). */
const OWN_PARTS = {
  'riviera-garden': { functions: '[data-part="location"]' },
  'raj-bagh': { functions: '[data-part="functions"]' },
  'jacaranda-house': { functions: '.jh-fn' },
  'shikara-lake': { functions: '.sl-fn' },
  'kingfisher-courtyard': { functions: '.kc-fn-list' },
  'peony-cake': { functions: '[data-part="celebrations"]' },
  'the-ring-box': { functions: '[data-part="celebrations"]' },
  'garden-gate': { functions: '[data-part="celebrations"]' },
  'orchard-lights': { functions: '[data-part="celebrations"]' },
  'ink-and-petal': { functions: '[data-part="celebrations"]' },
  'sakura-drive': { functions: '[data-part="celebrations"]' },
  'wisteria-court': { functions: '[data-part="celebrations"]' },
  'willow-river': { functions: '[data-part="celebrations"]' },
  moonrise: { functions: '[data-part="celebrations"]' },
  'balloon-post': { functions: '[data-part="celebrations"]' },
  'silk-peacocks': { functions: '[data-part="celebrations"]' },
  'paper-palace': { functions: '[data-part="celebrations"]' },
  'silver-locket': { functions: '[data-part="celebrations"]' },
  'velvet-hour': { functions: '[data-part="celebrations"]' },
  'the-garden-walk': { functions: '[data-part="celebrations"]' },
  'painted-lotus': { functions: '[data-part="celebrations"]' },
  'white-curtains': { functions: '[data-part="celebrations"]' },
}
/**
 * Designs whose functions pass in front of a scene that stays: with motion off they are a plain list, so that one
 * picture is taken with motion on. The number is how far down the screen the function's own top stands, in px.
 */
/**
 * Designs whose functions stand in a scene that stays while the page scrolls: one long photograph shows that scene
 * once and then an empty stretch, so their page picture is their first parts, one under the other.
 */
const STACKED = ['thirumanam', 'kesar-mahal']
const MOVING = { 'jacaranda-house': 190, 'shikara-lake': 90 }
const headers = Object.fromEntries(
  (process.env.DEMO_HEADER ?? '')
    .split('\n')
    .map((line) => line.split(/:\s*/))
    .filter(([name, value]) => name && value),
)
const proxy = process.env.HTTPS_PROXY ? new URL(process.env.HTTPS_PROXY) : null

const browser = await chromium.launch(
  proxy
    ? {
        proxy: {
          server: `${proxy.protocol}//${proxy.host}`,
          username: decodeURIComponent(proxy.username),
          password: decodeURIComponent(proxy.password),
          bypass: process.env.NO_PROXY,
        },
      }
    : {},
)
/** Saves a picture `width` px wide, with smaller copies beside it named by their width (<name>-450.webp). */
const save = async (png, name, width = 600, smaller = [450, 300]) => {
  const big = await sharp(png).resize({ width }).webp({ quality: 66, effort: 6 }).toFile(`${out}${name}.webp`)
  for (const w of smaller)
    await sharp(png).resize({ width: w }).webp({ quality: 66, effort: 6 }).toFile(`${out}${name}-${w}.webp`)
  console.log(
    `${name}.webp (${Math.round(big.size / 1024)} KB) and ${smaller.map((w) => `-${w}`).join(', ')}`,
  )
}
const openPage = async (id, { scale, motion }) => {
  const ctx = await browser.newContext({
    viewport: { width: W, height: SCREEN },
    deviceScaleFactor: scale,
    reducedMotion: motion ? 'no-preference' : 'reduce',
    ignoreHTTPSErrors: Boolean(proxy),
  })
  // The extra headers go to the site only: sent to other hosts they would break their pictures and fonts.
  if (Object.keys(headers).length)
    await ctx.route(`${base}/**`, (r) => r.continue({ headers: { ...r.request().headers(), ...headers } }))
  const page = await ctx.newPage()
  await page.goto(`${base}/_demo/${id}`, { waitUntil: 'networkidle' })
  return { ctx, page, height: await page.evaluate(() => document.documentElement.scrollHeight) }
}
/** Walks down the page once so pictures below the first screen load, then puts away an opening that covers it. */
const settle = async (page, height) => {
  for (let y = 0; y < height; y += SCREEN) {
    await page.evaluate((to) => scrollTo(0, to), y)
    await page.waitForTimeout(150)
  }
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect()
      const covers =
        getComputedStyle(el).position === 'fixed' && r.width >= innerWidth && r.height >= innerHeight
      if (covers && !el.querySelector('#cover')) el.style.display = 'none'
    }
    scrollTo(0, 0)
  })
  await page.waitForTimeout(600)
}

/** A page that stays still while its rooms pass sideways (Raj Bagh): its parts are reached by their link, not by scrolling. */
const walks = (page) =>
  page.evaluate(() => {
    let el = document.querySelector('#cover')
    while (el && getComputedStyle(el).position !== 'fixed') el = el.parentElement
    return Boolean(el)
  })

const list = JSON.parse(readFileSync(listFile, 'utf8'))
for (const pair of pairs) {
  const [id, cover = id] = pair.split(':')
  // The version the sample page shows: the one published (asked through the browser, which knows the proxy).
  const asking = await browser.newContext({ ignoreHTTPSErrors: Boolean(proxy) })
  const res = await asking.request.get(`${api}/v1/public/designs/${id}`)
  const version = res.ok() ? (await res.json()).design.version : null
  await asking.close()
  if (!version) throw new Error(`${id} is not published on ${base}`)
  const parts = []

  // The opening, as a guest first sees it (motion on, nothing tapped yet).
  const first = await openPage(id, { scale: 2, motion: true })
  await first.page.waitForTimeout(2500)
  const opening = await first.page.evaluate(
    () =>
      // An opening on the cover's own stage (Wisteria Court, Silver Locket, Velvet Hour): its film waits there.
      (!!document.querySelector('#cover video') && !!document.querySelector('[data-part="envelope"]')) ||
      // Or one over the whole page.
      [...document.querySelectorAll('body *')].some((el) => {
        const r = el.getBoundingClientRect()
        return (
          getComputedStyle(el).position === 'fixed' && r.width >= innerWidth && r.height >= innerHeight * 0.9
        )
      }),
  )
  if (opening) {
    await save(await first.page.screenshot(), `${cover}-opening`)
    parts.push('opening')
  }
  await first.ctx.close()

  // Each part, from its top, as a guest scrolls to it (motion off, so nothing is caught halfway).
  const still = await openPage(id, { scale: 2, motion: false })
  await settle(still.page, still.height)
  const walk = await walks(still.page)
  const rooms = []
  for (const [part, selector] of Object.entries({ ...PARTS, ...OWN_PARTS[id] })) {
    const top = await still.page.evaluate((s) => {
      const el = document.querySelector(s)
      return el ? el.getBoundingClientRect().top + scrollY : null
    }, selector)
    if (top === null) continue
    if (part === 'functions' && id in MOVING) {
      const live = await openPage(id, { scale: 2, motion: true })
      await live.page.getByRole('button', { name: 'Open the invitation' }).click()
      await live.page.waitForTimeout(12_000)
      const to = await live.page.evaluate((s) => {
        const r = document.querySelector(s).getBoundingClientRect()
        return r.top + scrollY
      }, selector)
      // Down in small steps, as a thumb would, so the scene follows.
      for (let y = 0; y < to - MOVING[id]; y += 300) {
        await live.page.evaluate((at) => scrollTo({ top: at, behavior: 'instant' }), y)
        await live.page.waitForTimeout(60)
      }
      await live.page.evaluate((at) => scrollTo({ top: at, behavior: 'instant' }), to - MOVING[id])
      await live.page.waitForTimeout(3000)
      await save(await live.page.screenshot(), `${cover}-${part}`)
      await live.ctx.close()
      parts.push(part)
      continue
    }
    if (walk)
      await still.page.evaluate((s) => {
        location.hash = document.querySelector(s).closest('[id]').id
      }, selector)
    else
      await still.page.evaluate((to) => scrollTo(0, to), part === 'cover' ? 0 : Math.max(0, top - STATUS_BAR))
    await still.page.waitForTimeout(walk ? 1200 : 400)
    // A part near the end of a short page cannot reach the top of the screen (Peony's wishes): give the page room
    // below for this one picture, in its own background, and aim again.
    if (!walk && part !== 'cover') {
      const short = await still.page.evaluate(
        ([q, screen]) => {
          const at = document.querySelector(q).getBoundingClientRect().top + scrollY
          const need = at + screen - document.documentElement.scrollHeight
          // The page's last part grows, so the room below wears the design's own paper.
          if (need > 0) {
            const last = document.querySelector('#footer') ?? document.body
            last.style.paddingBottom = `${need}px`
            // A footer that keeps its own height gives less room than asked: the page itself gives the rest.
            const still = at + screen - document.documentElement.scrollHeight
            if (still > 0) document.body.style.paddingBottom = `${still}px`
          }
          scrollTo(0, at)
          return need > 0
        },
        [selector, SCREEN],
      )
      if (short) await still.page.waitForTimeout(400)
    }
    // A part further down its room: read on to it.
    if (walk) {
      await still.page.evaluate((q) => {
        const y = document.querySelector(q).getBoundingClientRect().top
        if (y > innerHeight / 2) scrollBy(0, y - 160)
      }, selector)
      await still.page.waitForTimeout(600)
    }
    const shot = await still.page.screenshot()
    rooms.push(shot)
    await still.page.evaluate(() => {
      for (const el of [document.querySelector('#footer'), document.body]) if (el) el.style.paddingBottom = ''
    })
    await save(shot, part === 'cover' ? cover : `${cover}-${part}`)
    parts.push(part)
  }
  await still.ctx.close()

  if (walk || STACKED.includes(id)) {
    // No long page to photograph: its first rooms, one under the other.
    const height = SCREEN * 2
    const sheet = sharp({ create: { width: W * 2, height: SHEET * 2, channels: 3, background: '#000' } })
    const layers = rooms.slice(0, 3).map((input, i) => ({ input, left: 0, top: i * height }))
    const last = SHEET * 2 - height * 2
    if (layers[2])
      layers[2].input = await sharp(rooms[2])
        .extract({ left: 0, top: 0, width: W * 2, height: last })
        .toBuffer()
    await save(await sheet.composite(layers).png().toBuffer(), `${cover}-page`, 300, [200])
    list[id] = { version, parts }
    console.log(`${id}@${version}: ${parts.join(', ')}`)
    continue
  }

  // The long page. The browser cannot photograph a page taller than about 16,000 dots, so a long one is less sharp.
  const sheet = await openPage(id, {
    scale: Math.min(2, Math.floor((15000 / still.height) * 10) / 10),
    motion: false,
  })
  await settle(sheet.page, sheet.height)
  const clip = { x: 0, y: 0, width: W, height: Math.min(SHEET, sheet.height) }
  await save(await sheet.page.screenshot({ fullPage: true, clip }), `${cover}-page`, 300, [200])
  await sheet.ctx.close()

  list[id] = { version, parts }
  console.log(`${id}@${version}: ${parts.join(', ')}`)
}
await browser.close()
writeFileSync(listFile, `${JSON.stringify(list, null, 2)}\n`)
execFileSync('pnpm', ['exec', 'prettier', '--write', listFile], { stdio: 'inherit' })
