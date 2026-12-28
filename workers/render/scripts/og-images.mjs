/**
 * Makes each design's link-preview picture (public/_og/<design>.jpg, 1200 × 630): what WhatsApp shows beside a
 * couple's link when they have no cover photo of their own (owner, 28 Dec 2026). It is the design's own opening
 * (its envelope, doors or lantern) with every word taken out, beside "You're invited" and a "Tap to open" button, so it is right for every couple: their names come in the
 * preview's title. Run with the local stack up (the page server on 8788), after a design's cover changes:
 *   node e2e/with-stack.mjs node workers/render/scripts/og-images.mjs            (every design)
 *   node e2e/with-stack.mjs node workers/render/scripts/og-images.mjs peony ruby
 */
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdirSync, readdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('../../..', import.meta.url).pathname
const require = createRequire(join(root, 'apps/site/'))
const { chromium } = require('playwright')
const sharp = require('sharp')

const base = process.env.RENDER_URL ?? 'http://localhost:8788'
const out = join(root, 'workers/render/public/_og')
const all = readdirSync(join(root, 'templates')).filter((d) =>
  existsSync(join(root, 'templates', d, 'template.json')),
)
const ids = process.argv.slice(2).length ? process.argv.slice(2) : all
const font = (p) => `data:font/woff2;base64,${readFileSync(require.resolve(p)).toString('base64')}`
const FONTS = `
@font-face{font-family:'Inter Tight';font-weight:100 900;src:url(${font('@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2')})}
@font-face{font-family:'Cormorant Garamond';font-style:italic;font-weight:500;src:url(${font('@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-italic.woff2')})}`
const W = 393
const H = 852

mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
for (const id of ids) {
  // Every word on the page goes (the sample couple's names and initials, "Tap to open"): the art alone stays.
  const wordless = () => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    const owners = new Set()
    while (walker.nextNode())
      if (walker.currentNode.textContent.trim()) owners.add(walker.currentNode.parentElement)
    for (const el of owners) el.style.setProperty('visibility', 'hidden', 'important')
    for (const img of document.querySelectorAll('img[src*="/_demo/m/"]'))
      img.style.setProperty('visibility', 'hidden', 'important')
  }
  // The opening, as a guest first sees it: the envelope, the doors, the lantern. That is the picture.
  const first = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 })
  let page = await first.newPage()
  await page.goto(`${base}/_demo/${id}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2500)
  const opening = await page.evaluate(() =>
    [...document.querySelectorAll('body *')].some((el) => {
      const r = el.getBoundingClientRect()
      return getComputedStyle(el).position === 'fixed' && r.width >= innerWidth && r.height >= innerHeight
    }),
  )
  let shot
  if (opening) {
    await page.evaluate(wordless)
    await page.waitForTimeout(300)
    shot = await page.screenshot()
  }
  await first.close()
  if (!shot) {
    // A design with no opening: its cover.
    const ctx = await browser.newContext({
      viewport: { width: W, height: H },
      deviceScaleFactor: 2,
      reducedMotion: 'reduce',
    })
    page = await ctx.newPage()
    await page.goto(`${base}/_demo/${id}`, { waitUntil: 'networkidle' })
    await page.evaluate(wordless)
    await page.waitForTimeout(900)
    shot = await page.screenshot()
    await ctx.close()
  }

  // An invitation waiting to be opened: the words and a button on the left, the opening itself, large and a
  // little tilted, on the right, over the same art made soft and dark enough to read on.
  const art = `data:image/png;base64,${shot.toString('base64')}`
  const card = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
  await card.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${FONTS}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;overflow:hidden;position:relative;font-family:'Inter Tight',sans-serif;color:#fff}
.back{position:absolute;inset:-60px;background:url(${art}) center/cover;filter:blur(34px) saturate(1.15) brightness(.62)}
.shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(20,10,6,.62) 0%,rgba(20,10,6,.38) 46%,rgba(20,10,6,0) 72%)}
.words{position:absolute;left:84px;top:0;bottom:0;width:560px;display:flex;flex-direction:column;justify-content:center;gap:26px}
.small{font-size:30px;font-weight:500;letter-spacing:.01em;opacity:.92}
h1{font-family:'Cormorant Garamond',serif;font-style:italic;font-weight:500;font-size:132px;line-height:.92;letter-spacing:-.01em;text-shadow:0 4px 30px rgba(0,0,0,.35)}
.open{align-self:flex-start;display:flex;align-items:center;gap:14px;height:84px;padding:0 40px 0 44px;border-radius:999px;background:#fff;color:#231815;font-size:34px;font-weight:600;box-shadow:0 14px 40px rgba(0,0,0,.35)}
.open svg{width:30px;height:30px}
.card{position:absolute;right:112px;top:58px;width:372px;height:806px;border-radius:40px;background:url(${art}) top center/cover;transform:rotate(4deg);box-shadow:0 30px 80px rgba(0,0,0,.5),0 0 0 6px rgba(255,255,255,.92)}
</style></head><body><div class="back"></div><div class="shade"></div>
<div class="words"><p class="small">A celebration is waiting for you</p><h1>You’re<br>invited</h1>
<span class="open">Tap to open<svg viewBox="0 0 24 24" fill="none" stroke="#C2410C" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></div>
<div class="card"></div></body></html>`)
  await card.evaluate(() => document.fonts.ready)
  await card.waitForTimeout(250)
  const jpg = await sharp(await card.screenshot())
    .jpeg({ quality: 84, mozjpeg: true })
    .toBuffer()
  await card.close()
  writeFileSync(join(out, `${id}.jpg`), jpg)
  console.log(`${id}.jpg ${Math.round(jpg.length / 1024)} KB`)
}
await browser.close()
// The page server offers a picture only for designs that have one.
const made = readdirSync(out)
  .filter((f) => f.endsWith('.jpg'))
  .map((f) => f.slice(0, -4))
  .sort()
writeFileSync(join(root, 'workers/render/src/og-designs.json'), `${JSON.stringify(made)}\n`)
execFileSync('pnpm', ['exec', 'prettier', '--write', join(root, 'workers/render/src/og-designs.json')], {
  cwd: root,
  stdio: 'inherit',
})
