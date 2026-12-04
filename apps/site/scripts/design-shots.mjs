/**
 * Photographs each design's sample page for the design cards on the website:
 *   public/designs/<cover>-page.webp       the long page from the top (the "sheet" beside the phone)
 *   public/designs/<cover>-countdown.webp  the countdown screen
 *   public/designs/<cover>-functions.webp  the functions screen
 *   public/designs/<cover>-rsvp.webp       the reply screen
 * All 300 px wide. Run after adding or changing a design, against a site that serves /_demo/<id>:
 *   node scripts/design-shots.mjs https://linksmyevent.com celeste:celeste starter:simple
 * (each pair is <design id>:<cover name>). Set DEMO_HEADER="Name: value" to send one extra header.
 */
import { chromium } from 'playwright'
import sharp from 'sharp'

const [base, ...pairs] = process.argv.slice(2)
if (!base || pairs.length === 0) {
  console.error('use: node scripts/design-shots.mjs <site address> <design id>:<cover name> …')
  process.exit(1)
}
const out = new URL('../public/designs/', import.meta.url).pathname
const W = 393
const SCREEN = 852
const SHEET = 2400
const [hName, hValue] = (process.env.DEMO_HEADER ?? '').split(/:\s*/)
const proxy = process.env.HTTPS_PROXY ? new URL(process.env.HTTPS_PROXY) : null

const browser = await chromium.launch(
  proxy
    ? {
        proxy: {
          server: `${proxy.protocol}//${proxy.host}`,
          username: decodeURIComponent(proxy.username),
          password: decodeURIComponent(proxy.password),
        },
      }
    : {},
)
const save = async (png, name) => {
  const info = await sharp(png)
    .resize({ width: 300 })
    .webp({ quality: 76, effort: 6 })
    .toFile(out + name)
  console.log(`${name} (${Math.round(info.size / 1024)} KB)`)
}
for (const pair of pairs) {
  const [id, cover = id] = pair.split(':')
  const openPage = async (scale) => {
    const ctx = await browser.newContext({
      viewport: { width: W, height: SCREEN },
      deviceScaleFactor: scale,
      reducedMotion: 'reduce',
      ignoreHTTPSErrors: Boolean(proxy),
    })
    // The extra header goes to the site only: sent to other hosts it would break their pictures and fonts.
    if (hName && hValue)
      await ctx.route(`${base}/**`, (r) =>
        r.continue({ headers: { ...r.request().headers(), [hName]: hValue } }),
      )
    const page = await ctx.newPage()
    await page.goto(`${base}/_demo/${id}`, { waitUntil: 'networkidle' })
    return { ctx, page, height: await page.evaluate(() => document.documentElement.scrollHeight) }
  }
  // The browser cannot photograph a page taller than about 16,000 dots, so a long design is taken less sharp.
  const probe = await openPage(1)
  await probe.ctx.close()
  const { ctx, page, height } = await openPage(Math.min(2, Math.floor((15000 / probe.height) * 10) / 10))
  // Walk down the page once so pictures below the first screen load, then back to the top.
  for (let y = 0; y < height; y += SCREEN) {
    await page.evaluate((to) => scrollTo(0, to), y)
    await page.waitForTimeout(150)
  }
  // An opening that covers the screen (an envelope) is put away, so the page under it shows.
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect()
      if (getComputedStyle(el).position === 'fixed' && r.width >= innerWidth && r.height >= innerHeight)
        el.style.display = 'none'
    }
    scrollTo(0, 0)
  })
  await page.waitForTimeout(600)
  // Cut each picture straight from the page: one picture of a whole long page is too tall for the browser.
  const cut = (top, h) =>
    page.screenshot({ fullPage: true, clip: { x: 0, y: top, width: W, height: Math.min(h, height - top) } })
  await save(await cut(0, SHEET), `${cover}-page.webp`)
  for (const part of ['countdown', 'functions', 'rsvp']) {
    const top = await page.evaluate((p) => {
      const el = document.getElementById(p)
      return el ? el.getBoundingClientRect().top + scrollY : -1
    }, part)
    if (top >= 0) await save(await cut(top, SCREEN), `${cover}-${part}.webp`)
  }
  await ctx.close()
}
await browser.close()
