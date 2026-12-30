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
 * Each design's picture is its own small scene, composed by hand so the pieces make sense together (owner,
 * 28 Dec 2026: "not logically arranged"): sky lanterns float, bells and lanterns hang on cords from the top,
 * the boat sits on water, objects stand on a table, a seal lies in its frame. One line per piece, drawn in order
 * (later ones in front): [name, where]. `x` is the piece's middle (the scene's own middle is 890); then one of
 * `b` (its foot, px above the bottom edge), `t` (its top) or `cy` (its middle); `h` or `w` is its size; `r` turns
 * it, `flip` mirrors it, `cord` hangs it on a cord from the top frame, `fade` melts a wide strip's two ends. `floor` draws what the scene stands on.
 */
const ART = {
  'blue-florence': {
    pieces: [
      ['stroke', { x: 890, cy: 315, w: 430 }],
      ['sprig', { x: 700, cy: 330, h: 380, r: -8 }],
      ['sprig', { x: 1080, cy: 330, h: 380, r: 8, flip: true }],
      ['wreath', { x: 890, cy: 315, h: 400 }],
    ],
  },
  bordeaux: {
    pieces: [
      ['icon1', { x: 706, cy: 315, h: 172 }],
      ['icon2', { x: 890, cy: 315, h: 172 }],
      ['icon3', { x: 1074, cy: 315, h: 172 }],
    ],
  },
  calla: {
    pieces: [
      ['frame', { x: 890, cy: 315, h: 460 }],
      ['seal', { x: 890, cy: 315, h: 170 }],
    ],
  },
  'candlelit-garden': {
    floor: 'table',
    pieces: [
      ['lantern', { x: 712, b: 104, h: 210 }],
      ['candelabra', { x: 890, b: 104, h: 400 }],
      ['lemons', { x: 1072, b: 104, h: 150 }],
      ['ranunculus', { x: 800, b: 94, h: 130 }],
      ['moth', { x: 1060, cy: 180, h: 58, r: 14 }],
    ],
  },
  celeste: {
    pieces: [
      ['birds', { x: 890, cy: 104, w: 300 }],
      ['lantern', { x: 712, t: 96, h: 210, cord: true }],
      ['lantern', { x: 1068, t: 96, h: 210, cord: true }],
      ['musicbox', { x: 890, b: 112, h: 300 }],
      ['crest', { x: 890, b: 56, w: 360 }],
    ],
  },
  'jacaranda-house': {
    floor: 'table',
    pieces: [
      ['garlands', { x: 1076, t: 60, h: 170, cord: true }],
      ['teapot', { x: 706, b: 104, h: 150 }],
      ['gramophone', { x: 884, b: 104, h: 330 }],
      ['tray', { x: 1076, b: 104, w: 196 }],
    ],
  },
  'kavad-nights': {
    floor: 'ground',
    pieces: [
      ['blue-kite2', { x: 716, cy: 150, h: 150, r: -12 }],
      ['blue-kite1', { x: 1070, cy: 128, h: 118, r: 14 }],
      ['yellow-dog', { x: 700, b: 96, h: 140 }],
      ['kopen-eleph', { x: 890, b: 96, h: 310 }],
      ['kopen-drum', { x: 1086, b: 96, h: 210 }],
    ],
  },
  'kingfisher-courtyard': {
    bg: '#0D3334',
    pieces: [
      ['garland', { x: 890, t: 22, w: 560 }],
      ['lamp', { x: 704, t: 22, h: 330 }],
      ['lamp', { x: 1076, t: 22, h: 270 }],
      ['bank', { x: 890, b: 22, w: 560 }],
      ['pair', { x: 890, cy: 318, w: 380 }],
    ],
  },
  'peony-cake': {
    bg: '#3A0C16',
    floor: 'table',
    pieces: [
      ['candle', { x: 706, b: 104, h: 330 }],
      ['candle', { x: 1074, b: 104, h: 330, flip: true }],
      ['p4', { x: 890, b: 104, h: 370 }],
      ['spray', { x: 772, b: 84, h: 130 }],
      ['spray2', { x: 1010, b: 84, h: 130 }],
    ],
  },
  'the-ring-box': {
    bg: '#F9E8E1',
    pieces: [
      ['wreath', { x: 890, cy: 318, h: 500 }],
      ['ring', { x: 890, cy: 322, h: 170 }],
    ],
  },
  'garden-gate': {
    bg: '#FBFAF5',
    pieces: [
      ['branch', { x: 800, t: 24, w: 380 }],
      ['gate', { x: 890, b: 40, h: 470 }],
      ['sprig1', { x: 700, b: 60, h: 120 }],
      ['sprig3', { x: 1080, b: 60, h: 120 }],
    ],
  },
  'orchard-lights': {
    bg: '#FFFAF0',
    floor: 'ground',
    pieces: [
      ['thing4', { x: 712, t: 70, h: 130, cord: true }],
      ['thing4', { x: 1068, t: 96, h: 110, cord: true, flip: true }],
      ['house', { x: 890, b: 96, h: 340 }],
      ['thing1', { x: 716, b: 84, h: 130 }],
      ['thing3', { x: 1064, b: 84, h: 130 }],
    ],
  },
  'ink-and-petal': {
    bg: '#FFFAF6',
    pieces: [['dance', { x: 890, cy: 318, h: 520 }]],
  },
  'willow-river': {
    bg: '#FDF9EE',
    pieces: [
      ['branch', { x: 890, t: 30, w: 420 }],
      ['wreath', { x: 890, cy: 330, h: 400 }],
      ['iris', { x: 1040, b: 44, h: 210 }],
    ],
  },
  'wisteria-court': {
    bg: '#FBF6EC',
    floor: 'ground',
    pieces: [
      ['garland', { x: 890, t: 24, w: 540 }],
      ['pavilion', { x: 890, b: 84, h: 330 }],
    ],
  },
  moonrise: {
    bg: '#0D0F2E',
    pieces: [
      ['branch', { x: 1000, t: 24, w: 330 }],
      ['lantern', { x: 720, cy: 150, h: 90 }],
      ['lantern', { x: 1090, cy: 250, h: 60 }],
      ['palace', { x: 890, b: 150, w: 540, fade: true }],
      ['pond', { x: 890, b: 30, w: 540, fade: true }],
    ],
  },
  'sakura-drive': {
    bg: '#FEF5EE',
    floor: 'ground',
    pieces: [
      ['tree-1', { x: 722, b: 96, h: 330 }],
      ['tree-2', { x: 1062, b: 96, h: 300 }],
      ['lamp', { x: 980, b: 96, h: 190 }],
      ['car-side', { x: 880, b: 80, h: 190 }],
      ['blossom-2', { x: 1090, cy: 110, h: 70, r: 12 }],
      ['blossom-5', { x: 700, cy: 90, h: 56, r: -10 }],
    ],
  },
  'balloon-post': {
    bg: '#F8CDB4',
    pieces: [
      ['cloud', { x: 760, cy: 470, w: 330 }],
      ['cloud', { x: 1040, cy: 200, w: 240, flip: true }],
      ['balloon', { x: 880, cy: 300, h: 440 }],
      ['cake', { x: 1040, b: 70, h: 170 }],
    ],
  },
  'velvet-hour': {
    bg: '#260509',
    floor: 'table',
    pieces: [
      ['record', { x: 740, b: 104, h: 270 }],
      ['machine', { x: 1010, b: 104, w: 290 }],
      ['seal', { x: 1090, cy: 150, h: 96, r: -8 }],
    ],
  },
  'paper-palace': {
    bg: '#FBEEE2',
    pieces: [
      ['sun', { x: 890, cy: 250, h: 330 }],
      ['palace', { x: 890, b: 60, h: 470 }],
      ['lotus', { x: 890, b: 26, w: 520 }],
    ],
  },
  'silk-peacocks': {
    bg: '#F2EBE0',
    pieces: [
      ['wreath', { x: 890, cy: 318, h: 520 }],
      ['birds', { x: 890, cy: 322, h: 330 }],
    ],
  },
  'silver-locket': {
    bg: '#2F1C18',
    pieces: [
      ['oval', { x: 890, cy: 318, h: 520 }],
      ['fn-wedding', { x: 890, cy: 318, h: 210 }],
      ['peas', { x: 1056, b: 40, h: 230 }],
      ['fly1', { x: 712, cy: 150, h: 84, r: -12 }],
    ],
  },
  'the-garden-walk': {
    bg: '#F7F4F0',
    pieces: [
      ['gate', { x: 890, b: 150, h: 380 }],
      ['bank', { x: 890, b: 30, w: 540, fade: true }],
      ['lantern', { x: 1086, cy: 120, h: 110, r: 6 }],
      ['lantern', { x: 700, cy: 190, h: 78, r: -6 }],
    ],
  },
  'painted-lotus': {
    bg: '#F5EDE3',
    pieces: [
      ['heart', { x: 890, cy: 300, h: 420 }],
      ['swans', { x: 890, cy: 300, w: 210 }],
      ['peony', { x: 716, b: 60, h: 170, r: -8 }],
      ['lily', { x: 1070, b: 56, h: 180, flip: true }],
      ['petal1', { x: 1090, cy: 110, h: 48, r: 20 }],
    ],
  },
  'white-curtains': {
    bg: '#F2F1EC',
    pieces: [
      ['garland', { x: 890, t: 24, w: 540 }],
      ['frame', { x: 890, b: 40, h: 400 }],
      ['roses', { x: 1050, b: 36, h: 210 }],
      ['fn-wedding', { x: 890, cy: 372, h: 150 }],
    ],
  },
  'kesar-mahal': {
    pieces: [
      ['lantern-2', { x: 706, cy: 176, h: 150, r: 8 }],
      ['lantern-2', { x: 1092, cy: 132, h: 112, r: -10 }],
      ['lantern-2', { x: 1086, cy: 356, h: 170, r: 6 }],
      ['lantern-2', { x: 890, cy: 262, h: 300, r: -5 }],
      ['blossom', { x: 716, b: 60, h: 170 }],
      ['diya', { x: 900, b: 62, h: 96 }],
    ],
  },
  'midnight-lace': {
    pieces: [
      ['lace-frame', { x: 890, cy: 315, h: 420 }],
      ['seal', { x: 890, cy: 315, h: 150 }],
    ],
  },
  nacre: {
    pieces: [
      ['oval', { x: 890, cy: 330, h: 400 }],
      ['pearlseal', { x: 890, cy: 330, h: 150 }],
      ['swag', { x: 890, t: 40, w: 440 }],
      ['stamps', { x: 1082, b: 70, h: 112, r: 6 }],
    ],
  },
  pearl: {
    pieces: [
      ['frame', { x: 890, cy: 315, h: 440 }],
      ['brooch', { x: 890, cy: 315, h: 176 }],
      ['pearl1', { x: 712, b: 96, h: 92 }],
      ['pearl2', { x: 772, b: 84, h: 52 }],
      ['pearl3', { x: 1070, b: 96, h: 70 }],
    ],
  },
  peony: {
    pieces: [
      ['ring', { x: 890, cy: 320, h: 390 }],
      ['cameo', { x: 890, cy: 320, h: 260 }],
      ['garland', { x: 890, t: 52, w: 400 }],
      ['knot', { x: 890, b: 52, h: 112 }],
    ],
  },
  'photo-booth': {
    pieces: [
      ['carnation', { x: 724, b: 66, h: 340, r: -8 }],
      ['mimosa', { x: 1074, b: 66, h: 330, r: 8 }],
      ['heart', { x: 890, cy: 310, h: 360, r: -3 }],
    ],
  },
  'raj-bagh': {
    floor: 'ground',
    pieces: [
      ['toran', { x: 890, t: 22, h: 170 }],
      ['lanterns', { x: 704, t: 60, h: 220, cord: true }],
      ['lanterns', { x: 1076, t: 60, h: 220, cord: true, flip: true }],
      ['cypress', { x: 700, b: 96, h: 210 }],
      ['cypress', { x: 1080, b: 96, h: 210, flip: true }],
      ['elephant', { x: 890, b: 96, h: 310 }],
    ],
  },
  'riviera-garden': {
    pieces: [
      ['garland', { x: 890, t: 30, w: 520 }],
      ['lily', { x: 716, b: 76, h: 190 }],
      ['peony', { x: 1068, b: 76, h: 190 }],
      ['corner-rose', { x: 890, cy: 356, h: 320 }],
      ['hummingbird-ruby', { x: 716, cy: 226, h: 116 }],
      ['butterfly-blue', { x: 1076, cy: 236, h: 76, r: 12 }],
    ],
  },
  'rose-swan': {
    pieces: [
      ['corner', { x: 1070, t: 34, h: 210 }],
      ['corner', { x: 710, t: 34, h: 210, flip: true }],
      ['border', { x: 890, b: 48, w: 520 }],
      ['swans', { x: 890, cy: 318, w: 400 }],
    ],
  },
  ruby: {
    pieces: [
      ['env-front', { x: 890, t: 22, w: 520 }],
      ['pearls', { x: 890, cy: 360, h: 380 }],
      ['leaf', { x: 760, b: 110, h: 110, r: -16 }],
      ['leaf', { x: 1020, b: 110, h: 110, r: 16, flip: true }],
    ],
  },
  'shikara-lake': {
    floor: 'water',
    pieces: [
      ['isle', { x: 890, b: 262, w: 330 }],
      ['chinar', { x: 706, cy: 130, h: 76, r: -20 }],
      ['chinar', { x: 1084, cy: 176, h: 56, r: 26 }],
      ['boat', { x: 890, b: 150, w: 430 }],
      ['lamp', { x: 716, b: 92, h: 92 }],
      ['leaf', { x: 1072, b: 88, h: 100 }],
    ],
  },
  thirumanam: {
    floor: 'ground',
    pieces: [
      ['bell', { x: 716, t: 60, h: 200, cord: true }],
      ['bell', { x: 1064, t: 60, h: 200, cord: true, flip: true }],
      ['lamp', { x: 716, b: 96, h: 230 }],
      ['kalasam', { x: 1064, b: 96, h: 190 }],
      ['elephant', { x: 890, b: 96, h: 330 }],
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
  const file = ['webp', 'png', 'svg'].map((ext) => join(dir, `${name}.${ext}`)).find(existsSync)
  if (!file) throw new Error(`${id} has no piece called ${name}`)
  const type = file.endsWith('svg') ? 'svg+xml' : file.endsWith('png') ? 'png' : 'webp'
  return `data:image/${type};base64,${readFileSync(file).toString('base64')}`
}
/** How light a colour is, 0 to 1. */
const light = (hex) => {
  const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16)
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
}

/** One piece in its place, with its cord when it hangs. */
function place(src, at) {
  const y = at.b !== undefined ? `bottom:${at.b}px` : at.t !== undefined ? `top:${at.t}px` : `top:${at.cy}px`
  const size = at.h ? `height:${at.h}px` : `width:${at.w}px`
  const move = `translate(-50%,${at.cy !== undefined ? '-50%' : '0'}) rotate(${at.r ?? 0}deg)${at.flip ? ' scaleX(-1)' : ''}`
  const cord = at.cord ? `<div class="cord" style="left:${at.x - 1}px;height:${at.t - 18}px"></div>` : ''
  // A wide painted strip (hills, a pond) melts away at its two ends instead of stopping at a cut edge.
  const fade = at.fade
    ? ';-webkit-mask-image:linear-gradient(90deg,transparent,#000 16%,#000 84%,transparent);filter:none'
    : ''
  return `${cord}<img src="${src}" style="left:${at.x}px;${y};${size};transform:${move}${fade}">`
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
.glow{position:absolute;left:490px;top:-85px;width:800px;height:800px;border-radius:50%;background:radial-gradient(circle,${dark ? 'rgba(255,255,255,.13)' : 'rgba(255,255,255,.75)'} 0%,transparent 68%)}
.frame{position:absolute;inset:22px;border:2px solid ${dark ? 'rgba(255,255,255,.22)' : 'rgba(35,24,21,.14)'};border-radius:34px}
.words{position:absolute;left:92px;top:0;bottom:0;width:520px;display:flex;flex-direction:column;justify-content:center;gap:26px}
.small{font-size:30px;font-weight:500;opacity:.78}
h1{font-family:'Cormorant Garamond',serif;font-style:italic;font-weight:500;font-size:136px;line-height:.92;letter-spacing:-.01em}
.open{align-self:flex-start;display:flex;align-items:center;gap:14px;height:84px;padding:0 40px 0 44px;border-radius:999px;background:${dark ? '#fff' : '#231815'};color:${dark ? '#231815' : '#fff'};font-size:34px;font-weight:600;box-shadow:0 14px 36px rgba(0,0,0,.22)}
.open svg{width:30px;height:30px}
img{position:absolute;filter:drop-shadow(0 16px 26px rgba(0,0,0,${dark ? '.4' : '.16'}))}
/* What a scene stands on: a table's edge, soft ground, or still water. */
.floor{position:absolute;left:630px;width:520px}
.floor.table{top:526px;height:3px;border-radius:2px;background:${dark ? 'rgba(255,255,255,.28)' : 'rgba(35,24,21,.2)'};box-shadow:0 14px 26px 6px ${dark ? 'rgba(0,0,0,.35)' : 'rgba(60,30,10,.1)'}}
.floor.ground{top:512px;height:50px;border-radius:50%;background:radial-gradient(closest-side,${dark ? 'rgba(0,0,0,.45)' : 'rgba(60,30,10,.18)'},transparent)}
.floor.water{top:392px;height:170px;border-radius:50%;background:radial-gradient(closest-side,rgba(126,178,196,.5),rgba(126,178,196,.22) 62%,transparent)}
.cord{position:absolute;top:22px;width:2px;background:${dark ? 'rgba(255,255,255,.5)' : 'rgba(35,24,21,.4)'}}
</style></head><body><div class="glow"></div><div class="frame"></div>
${art.floor ? `<div class="floor ${art.floor}"></div>` : ''}
${art.pieces.map(([name, at]) => place(piece(id, name), at)).join('')}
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
