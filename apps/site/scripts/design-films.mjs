/**
 * Films each design's real sample page (/_demo/<id>) for the website and the account: the closed invitation, a tap,
 * the whole opening, the names, then a slow look down the page, and a soft fade back to the start so it loops.
 *   public/designs/films/<id>.mp4      540 px wide, for the big phones (the hero, a design's page)
 *   public/designs/films/<id>-360.mp4  360 px wide, for the cards
 * The list, with the version filmed and the length, goes to src/content/design-films.json; a test fails when a
 * design changes and its film does not. Run it after a design is published or changed, with the local stack up
 * (`pnpm e2e:stack sleep 3600`) or against a site that serves /_demo/<id>:
 *   node scripts/design-films.mjs http://localhost:8788 celeste rose-swan
 * JOBS: how many at once (3). SLOW: how many times slower the page runs while it is filmed (4), so that a slow
 * computer still catches every frame. DEMO_HEADER="Name: value" is sent with requests to the site.
 */
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const [base, ...ids] = process.argv.slice(2)
if (!base || !ids.length) {
  console.error('use: node scripts/design-films.mjs <site address> <design id>…')
  process.exit(1)
}
const SLOW = Number(process.env.SLOW ?? 4)
const JOBS = Number(process.env.JOBS ?? 3)
const FPS = 30
const W = 393
const H = 852
const out = new URL('../public/designs/films/', import.meta.url).pathname
const listFile = new URL('../src/content/design-films.json', import.meta.url).pathname
const templates = new URL('../../../templates/', import.meta.url).pathname
mkdirSync(out, { recursive: true })

/** Where a guest taps each opening, as parts of the screen (its seal, its door…). */
const TAP = {
  'blue-florence': [0.5, 0.41],
  bordeaux: [0.5, 0.45],
  calla: [0.5, 0.62],
  'candlelit-garden': [0.5, 0.55],
  celeste: [0.5, 0.32],
  'kesar-mahal': [0.5, 0.65],
  'midnight-lace': [0.34, 0.5],
  'photo-booth': [0.5, 0.48],
  'raj-bagh': [0.5, 0.6],
  'shikara-lake': [0.5, 0.6],
  'kingfisher-courtyard': [0.5, 0.5],
  'peony-cake': [0.5, 0.8],
  'the-ring-box': [0.5, 0.91],
  'garden-gate': [0.5, 0.91],
  'orchard-lights': [0.5, 0.91],
  'ink-and-petal': [0.5, 0.91],
  'sakura-drive': [0.5, 0.4],
  'wisteria-court': [0.5, 0.74],
  'willow-river': [0.5, 0.5],
  moonrise: [0.5, 0.91],
  'balloon-post': [0.5, 0.51],
  'silk-peacocks': [0.5, 0.9],
  'paper-palace': [0.5, 0.9],
  'silver-locket': [0.5, 0.92],
  'velvet-hour': [0.5, 0.56],
  'the-garden-walk': [0.5, 0.9],
  'painted-lotus': [0.5, 0.92],
  'white-curtains': [0.5, 0.9],
}
/** A second button inside the opening, pressed as soon as it shows. */
const THEN = { 'photo-booth': '.pb-open.on' }
/** Designs whose rooms pass by themselves: nothing is scrolled. */
const WALKS = new Set(['raj-bagh'])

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
          bypass: 'localhost,127.0.0.1',
        },
      }
    : {},
)

/** Runs in the page before anything else: every clock the page can read goes slower after `__slow(n)`. */
function slowClocks() {
  const real = performance.now.bind(performance)
  const start = Date.now()
  const NativeDate = Date
  let rate = 1
  let from = real()
  let at = from
  const now = () => at + (real() - from) / rate
  const zero = now()
  performance.now = now
  window.Date = class extends NativeDate {
    constructor(...args) {
      if (args.length) super(...args)
      else super(start + now() - zero)
    }
    static now() {
      return Math.round(start + now() - zero)
    }
  }
  const raf = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (fn) => raf(() => fn(now()))
  for (const name of ['setTimeout', 'setInterval']) {
    const native = window[name].bind(window)
    window[name] = (fn, ms = 0, ...args) => native(fn, ms * rate, ...args)
  }
  const speed = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'playbackRate')
  const media = new Set()
  const play = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () {
    media.add(this)
    speed.set.call(this, 1 / rate)
    return play.call(this)
  }
  window.__slow = (n) => {
    at = now()
    from = real()
    rate = n
    document.querySelectorAll('video, audio').forEach((m) => media.add(m))
    media.forEach((m) => speed.set.call(m, 1 / n))
  }
}

/** Is something still lying over the whole screen (the opening), apart from the page itself? */
const covered = () =>
  // An opening played on the cover's own stage (Wisteria Court): its film is taken away when it ends.
  !!document.querySelector('#cover video') ||
  [...document.querySelectorAll('body *')].some((el) => {
    const s = getComputedStyle(el)
    if (s.position !== 'fixed' || s.visibility === 'hidden' || Number(s.opacity) < 0.02) return false
    const r = el.getBoundingClientRect()
    if (r.width < innerWidth || r.height < innerHeight || el.querySelector('#cover')) return false
    // A backdrop under the page (velvet, paper) is not an opening.
    return el.matches('[data-part="envelope"], [data-part="envelope"] *') || el.id.endsWith('intro')
  })

async function film(id) {
  const version = JSON.parse(readFileSync(join(templates, id, 'template.json'), 'utf8')).version
  const dir = mkdtempSync(join(tmpdir(), `film-${id}-`))
  const ctx = await browser.newContext({
    viewport: { width: W, height: H },
    deviceScaleFactor: 1.5,
    hasTouch: true,
    isMobile: true,
    ignoreHTTPSErrors: Boolean(proxy),
  })
  if (Object.keys(headers).length)
    await ctx.route(`${base}/**`, (r) => r.continue({ headers: { ...r.request().headers(), ...headers } }))
  const page = await ctx.newPage()
  await page.addInitScript(slowClocks)
  const answer = await page.goto(`${base}/_demo/${id}`, { waitUntil: 'load' })
  const served = (await page.content()).match(new RegExp(`/_t/${id}@([\\d.]+)/`))?.[1]
  if (!answer?.ok() || !(await page.locator('#cover').count()))
    throw new Error(`the sample page did not open (${answer?.status()})`)
  if (served !== version) throw new Error(`the site shows version ${served}, the design here is ${version}`)
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(2500)
  // A design with a film of its own plays that film when its opening is tapped: have all of it here first.
  const own = await page.evaluate(async () => {
    const v = document.querySelector('[data-part="envelope"] video, #cover video')
    if (!v) return 0
    for (let i = 0; i < 100 && v.readyState < 4; i++) await new Promise((r) => setTimeout(r, 200))
    const [from, to] = (v.dataset.cut ?? '0 0').split(' ').map(Number)
    return v.readyState < 4 ? -1 : to - from
  })
  if (own < 0) throw new Error('its own opening film did not load')

  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Animation.enable')
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 / SLOW })
  await page.evaluate((n) => window.__slow(n), SLOW)

  const clock = () => page.evaluate(() => performance.now())
  const t0 = await clock()
  const shots = []
  const shoot = async () => {
    const at = (await clock()) - t0
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 93 })
    const file = join(dir, `s${shots.length}.jpg`)
    writeFileSync(file, Buffer.from(data, 'base64'))
    shots.push({ at, file })
    return at
  }
  /** A soft ring under the finger, drawn above everything and gone by itself. */
  const tap = async (x, y) => {
    await page.evaluate(
      ([left, top]) => {
        const ring = document.createElement('i')
        ring.style.cssText = `position:fixed;left:${left - 30}px;top:${top - 30}px;width:60px;height:60px;border-radius:50%;background:rgba(255,255,255,.5);box-shadow:0 0 0 2px rgba(255,255,255,.75),0 2px 14px rgba(0,0,0,.3);z-index:2147483647;pointer-events:none`
        document.documentElement.append(ring)
        ring.animate(
          [
            { transform: 'scale(1.25)', opacity: 0 },
            { transform: 'scale(.85)', opacity: 1, offset: 0.45 },
            { transform: 'scale(1.3)', opacity: 0 },
          ],
          { duration: 620, easing: 'ease-out', fill: 'forwards' },
        ).onfinish = () => ring.remove()
      },
      [x, y],
    )
    const from = (await clock()) - t0
    while ((await shoot()) < from + 260);
    await page.mouse.click(x, y)
  }

  while ((await shoot()) < 900);
  const [x, y] = TAP[id] ?? [0.5, 0.5]
  await tap(x * W, y * H)
  const tapped = (await clock()) - t0
  let at = tapped
  let then = THEN[id]
  while (at < tapped + 700 || (await page.evaluate(covered))) {
    at = await shoot()
    if (then && at > tapped + 1500 && (await page.locator(then).count())) {
      const box = await page.locator(then).boundingBox()
      for (const until = at + 900; at < until;) at = await shoot()
      await tap(box.x + box.width / 2, box.y + box.height / 2)
      then = undefined
    }
    if (at > tapped + 16_000) throw new Error('the opening never ended')
  }
  const opened = at
  if (opened - tapped < own * 800) throw new Error('its own opening film was skipped')
  while ((at = await shoot()) < opened + (WALKS.has(id) ? 9500 : 2800));
  if (!WALKS.has(id)) {
    const from = at
    const far = Math.min(
      H * 2.1,
      await page.evaluate(() => document.documentElement.scrollHeight - innerHeight),
    )
    const time = 5000
    while (at < from + time) {
      const p = Math.min(1, ((await clock()) - t0 - from) / time)
      const eased = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2
      await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), Math.round(eased * far))
      at = await shoot()
    }
    const rest = at
    while ((at = await shoot()) < rest + 700);
  }
  await ctx.close()

  // Even frames: for each thirtieth of a second, the last picture taken by then.
  const n = Math.floor((at / 1000) * FPS)
  let k = 0
  for (let i = 0; i < n; i++) {
    while (k + 1 < shots.length && shots[k + 1].at <= (i / FPS) * 1000) k++
    copyFileSync(shots[k].file, join(dir, `f${String(i).padStart(5, '0')}.jpg`))
  }
  const seconds = n / FPS
  const encode = (width, crf, name) =>
    execFileSync('ffmpeg', [
      ...['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(dir, 'f%05d.jpg')],
      ...['-loop', '1', '-framerate', String(FPS), '-t', '0.6', '-i', join(dir, 'f00000.jpg')],
      '-filter_complex',
      `[0][1]xfade=transition=fade:duration=0.5:offset=${(seconds - 0.5).toFixed(3)},scale=${width}:-2:flags=lanczos,format=yuv420p`,
      ...['-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-crf', String(crf), '-g', '60'],
      ...['-movflags', '+faststart', '-an', join(out, name)],
    ])
  encode(540, 27, `${id}.mp4`)
  encode(360, 28, `${id}-360.mp4`)
  rmSync(dir, { recursive: true, force: true })
  // One film at a time writes the list: read it again just before.
  const list = JSON.parse(readFileSync(listFile, 'utf8'))
  list[id] = { version, seconds: Math.round(seconds * 10) / 10 }
  const sorted = Object.fromEntries(Object.entries(list).sort(([a], [b]) => a.localeCompare(b)))
  writeFileSync(listFile, `${JSON.stringify(sorted, null, 2)}\n`)
  const rate = Math.round(shots.length / (at / 1000))
  console.log(
    `${id}@${version}: ${seconds.toFixed(1)} s, open after ${(opened / 1000).toFixed(1)} s, ${rate} pictures a second`,
  )
}

try {
  readFileSync(listFile)
} catch {
  writeFileSync(listFile, '{}\n')
}
const waiting = [...ids]
let failed = 0
await Promise.all(
  Array.from({ length: JOBS }, async () => {
    for (let id = waiting.shift(); id; id = waiting.shift())
      for (let go = 1; ; go++)
        try {
          await film(id)
          break
        } catch (e) {
          console.error(`${id}: ${e.message}${go < 3 ? ', filming again' : ''}`)
          if (go < 3) continue
          failed++
          break
        }
  }),
)
await browser.close()
process.exit(failed ? 1 : 0)
