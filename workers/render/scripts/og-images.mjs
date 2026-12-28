/**
 * Makes each design's link-preview picture (public/_og/<design>.jpg, 1200 × 630): what WhatsApp shows beside a
 * couple's link when they have no cover photo of their own (owner, 28 Dec 2026). It is an invitation to open,
 * built from the design's own art pieces (its flowers, lanterns, swans) on the design's own colour: never a
 * picture of the design's opening or cover, and no names, so it is right for every couple. Their names come in
 * the preview's title. Run after a design's art or colours change (no servers needed):
 *   node workers/render/scripts/og-images.mjs            (every design)
 *   node workers/render/scripts/og-images.mjs peony ruby
 */
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('../../..', import.meta.url).pathname
const require = createRequire(join(root, 'apps/site/'))
const { chromium } = require('playwright')
const sharp = require('sharp')

/**
 * The pieces each picture is made of: `main` stands large on the right, `side` are smaller pieces around it,
 * each with where it sits (x, y of its centre and its height, in px on the 1200 × 630 picture) and a tilt.
 * `bg` and `ink` override the design's first palette when the art asks for it.
 */
const ART = {
  'blue-florence': {
    main: 'wreath',
    side: [
      ['sprig', 1120, 330, 520, 8],
      ['sprig', 640, 120, 300, -160],
    ],
  },
  bordeaux: {
    main: 'icon2',
    side: [
      ['icon1', 700, 150, 190, -8],
      ['icon3', 1110, 470, 210, 8],
      ['edge-satin', 600, 600, 250, 0],
    ],
  },
  calla: { main: 'frame', side: [['seal', 690, 470, 190, -8]] },
  'candlelit-garden': {
    main: 'candelabra',
    side: [
      ['ranunculus', 690, 480, 220, -8],
      ['lemons', 1100, 500, 200, 6],
      ['moth', 700, 130, 90, -12],
    ],
  },
  celeste: {
    main: 'musicbox',
    side: [
      ['birds', 800, 90, 120, 0],
      ['lantern', 1110, 300, 260, 4],
      ['mailbox', 712, 400, 360, -4],
    ],
  },
  'jacaranda-house': {
    main: 'gramophone',
    side: [
      ['teapot', 680, 470, 230, -6],
      ['lantern', 1110, 240, 330, 4],
      ['basket', 1090, 520, 190, 6],
    ],
  },
  'kavad-nights': {
    main: 'kopen-eleph',
    side: [
      ['blue-kite2', 700, 120, 170, -10],
      ['blue-kite1', 1110, 110, 130, 12],
      ['kopen-drum', 1110, 440, 250, 6],
      ['yellow-dog', 680, 500, 170, 0],
    ],
  },
  'kesar-mahal': {
    main: 'lantern-2',
    side: [
      ['blossom', 680, 460, 280, -8],
      ['diya', 1080, 510, 200, 0],
      ['lantern-2', 1100, 150, 200, 8],
    ],
  },
  'midnight-lace': { main: 'lace-frame', side: [['seal', 905, 315, 170, 0]] },
  nacre: {
    main: 'ginkgo',
    side: [
      ['pearlseal', 700, 470, 190, -6],
      ['stamps', 1090, 500, 180, 6],
    ],
  },
  pearl: {
    main: 'brooch',
    side: [
      ['sprig', 1110, 330, 520, 8],
      ['pearl1', 690, 480, 130, 0],
      ['pearl1', 740, 150, 80, 0],
      ['shell-lid', 1010, 540, 170, 4],
    ],
  },
  peony: {
    main: 'bud',
    side: [
      ['knot', 700, 150, 150, -8],
      ['pearl', 690, 480, 120, 0],
      ['drift1', 1110, 150, 150, 12],
      ['drift3', 1100, 500, 150, -10],
    ],
  },
  'photo-booth': {
    main: 'heart',
    side: [
      ['carnation', 720, 210, 330, -10],
      ['mimosa', 1120, 320, 460, 10],
      ['disc', 720, 500, 140, -6],
    ],
  },
  'raj-bagh': {
    main: 'elephant',
    side: [
      ['lanterns', 690, 190, 330, 0],
      ['lotus', 700, 510, 150, 0],
      ['bougainvillea', 1110, 200, 330, 6],
      ['kalash', 1090, 500, 170, 0],
    ],
  },
  'riviera-garden': {
    main: 'corner-rose',
    side: [
      ['hummingbird-ruby', 690, 160, 170, 0],
      ['butterfly-blue', 1110, 130, 110, 10],
      ['lily', 700, 480, 220, -8],
      ['peony', 1100, 490, 220, 8],
    ],
  },
  'rose-swan': {
    main: 'swans',
    side: [
      ['bouquet', 1090, 470, 250, 8],
      ['corner', 700, 150, 250, 0],
      ['rose', 700, 480, 130, -10],
    ],
  },
  ruby: {
    main: 'pearls',
    side: [
      ['flourish', 900, 120, 110, 0],
      ['leaf', 700, 460, 150, -20],
      ['leaf', 1100, 200, 130, 30],
      ['flourish', 900, 540, 110, 180],
    ],
  },
  'shikara-lake': {
    main: 'boat',
    side: [
      ['chinar', 700, 150, 150, -10],
      ['chinar', 1110, 200, 110, 20],
      ['lamp', 1080, 500, 120, 0],
      ['leaf', 690, 500, 150, -12],
    ],
  },
  thirumanam: {
    main: 'elephant',
    side: [
      ['bell', 690, 170, 260, -6],
      ['bell', 1120, 170, 260, 6],
      ['jasmine', 700, 490, 190, 0],
      ['lotus', 1100, 510, 170, 0],
    ],
  },
}

const out = join(root, 'workers/render/public/_og')
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(ART)
const font = (p) => `data:font/woff2;base64,${readFileSync(require.resolve(p)).toString('base64')}`
const FONTS = `
@font-face{font-family:'Inter Tight';font-weight:100 900;src:url(${font('@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2')})}
@font-face{font-family:'Cormorant Garamond';font-style:italic;font-weight:500;src:url(${font('@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-italic.woff2')})}`
const piece = (id, name) => {
  const dir = join(root, 'templates', id, 'assets')
  const file = ['webp', 'png'].map((ext) => join(dir, `${name}.${ext}`)).find(existsSync)
  if (!file) throw new Error(`${id} has no piece called ${name}`)
  return `data:image/${file.endsWith('png') ? 'png' : 'webp'};base64,${readFileSync(file).toString('base64')}`
}
/** How light a colour is, 0 to 1. */
const light = (hex) => {
  const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16)
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
}

mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
for (const id of ids) {
  const art = ART[id]
  if (!art) throw new Error(`no pieces chosen for ${id}`)
  const vars = JSON.parse(readFileSync(join(root, 'templates', id, 'template.json'), 'utf8')).palettes[0].vars
  const bg = art.bg ?? vars['--bg'] ?? '#FFF9F1'
  const dark = light(bg) < 0.5
  const ink = art.ink ?? (dark ? '#FFFFFF' : '#231815')
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${FONTS}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;overflow:hidden;position:relative;font-family:'Inter Tight',sans-serif;color:${ink};background:${bg}}
.glow{position:absolute;left:600px;top:-80px;width:800px;height:800px;border-radius:50%;background:radial-gradient(circle,${dark ? 'rgba(255,255,255,.13)' : 'rgba(255,255,255,.75)'} 0%,transparent 68%)}
.frame{position:absolute;inset:22px;border:2px solid ${dark ? 'rgba(255,255,255,.22)' : 'rgba(35,24,21,.14)'};border-radius:34px}
.words{position:absolute;left:92px;top:0;bottom:0;width:520px;display:flex;flex-direction:column;justify-content:center;gap:26px}
.small{font-size:30px;font-weight:500;opacity:.78}
h1{font-family:'Cormorant Garamond',serif;font-style:italic;font-weight:500;font-size:136px;line-height:.92;letter-spacing:-.01em}
.open{align-self:flex-start;display:flex;align-items:center;gap:14px;height:84px;padding:0 40px 0 44px;border-radius:999px;background:${dark ? '#fff' : '#231815'};color:${dark ? '#231815' : '#fff'};font-size:34px;font-weight:600;box-shadow:0 14px 36px rgba(0,0,0,.22)}
.open svg{width:30px;height:30px}
img{position:absolute;filter:drop-shadow(0 16px 26px rgba(0,0,0,${dark ? '.4' : '.16'}))}
.main{left:900px;top:315px;max-width:440px;max-height:470px;transform:translate(-50%,-50%)}
</style></head><body><div class="glow"></div><div class="frame"></div>
${art.side.map(([name, x, y, h, turn]) => `<img src="${piece(id, name)}" style="left:${x}px;top:${y}px;height:${h}px;transform:translate(-50%,-50%) rotate(${turn}deg)">`).join('')}
<img class="main" src="${piece(id, art.main)}">
<div class="words"><p class="small">A celebration is waiting for you</p><h1>You’re<br>invited</h1>
<span class="open">Tap to open<svg viewBox="0 0 24 24" fill="none" stroke="${dark ? '#C2410C' : '#FF8A3D'}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></div>
</body></html>`)
  await page.evaluate(() =>
    Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]),
  )
  await page.waitForTimeout(200)
  const jpg = await sharp(await page.screenshot())
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer()
  await page.close()
  writeFileSync(join(out, `${id}.jpg`), jpg)
  console.log(`${id}.jpg ${Math.round(jpg.length / 1024)} KB`)
}
await browser.close()
// The page server offers a picture only for designs that have one.
const made = readdirSync(out)
  .filter((f) => f.endsWith('.jpg'))
  .map((f) => f.slice(0, -4))
  .sort()
const list = join(root, 'workers/render/src/og-designs.json')
writeFileSync(list, `${JSON.stringify(made)}\n`)
execFileSync('pnpm', ['exec', 'prettier', '--write', list], { cwd: root, stdio: 'inherit' })
