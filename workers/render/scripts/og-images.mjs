/**
 * Makes each design's link-preview picture (public/_og/<design>.jpg, 1200 × 630): what WhatsApp shows beside a
 * couple's link when they have no cover photo of their own (owner, 28 Dec 2026). It is the design's own opening
 * (its envelope, doors or lantern), with every word taken out, so it is right for every couple: their names come in the
 * preview's title. Run with the local stack up (the page server on 8788), after a design's cover changes:
 *   node e2e/with-stack.mjs node workers/render/scripts/og-images.mjs            (every design)
 *   node e2e/with-stack.mjs node workers/render/scripts/og-images.mjs peony ruby
 */
import { createRequire } from 'node:module'
import { mkdirSync, readdirSync, existsSync, writeFileSync } from 'node:fs'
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

  // The cover stands in the middle like a card; the same art, soft and wide, fills the picture behind it.
  const cardH = 566
  const cardW = Math.round((cardH * W) / H)
  const back = await sharp(shot)
    .resize(1200, 630, { fit: 'cover', position: 'centre' })
    .blur(28)
    .modulate({ brightness: 0.86 })
    .toBuffer()
  const mask = Buffer.from(
    `<svg width="${cardW}" height="${cardH}"><rect width="${cardW}" height="${cardH}" rx="26" fill="#fff"/></svg>`,
  )
  const card = await sharp(shot)
    .resize(cardW, cardH)
    .composite([{ input: mask, blend: 'dest-in' }])
    .png()
    .toBuffer()
  const shadow = Buffer.from(
    `<svg width="1200" height="630"><defs><filter id="s" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="18"/></filter></defs><rect x="${(1200 - cardW) / 2}" y="${(630 - cardH) / 2 + 12}" width="${cardW}" height="${cardH}" rx="26" fill="rgba(0,0,0,.38)" filter="url(#s)"/></svg>`,
  )
  const jpg = await sharp(back)
    .composite([
      { input: shadow },
      { input: card, left: Math.round((1200 - cardW) / 2), top: Math.round((630 - cardH) / 2) },
    ])
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer()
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
