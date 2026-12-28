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
 * The pieces each picture is made of, by the place each takes in one tidy arrangement on the right (owner,
 * 28 Dec 2026: "arrange it more properly"): `main` stands in the middle, `left` and `right` stand beside it on
 * the same ground line, `hangL` and `hangR` hang from the top at the same height, `top` sits small above the
 * middle, and `inside` lies on the main piece (a seal in a frame). A name ending in "!" is drawn mirrored.
 */
const ART = {
  'blue-florence': { main: 'wreath', left: 'sprig', right: 'sprig!' },
  bordeaux: { main: 'icon2', left: 'icon1', right: 'icon3' },
  calla: { main: 'frame', inside: 'seal' },
  'candlelit-garden': { main: 'candelabra', left: 'ranunculus', right: 'lemons', top: 'moth' },
  celeste: { main: 'musicbox', left: 'mailbox', right: 'lantern', top: 'birds' },
  'jacaranda-house': { main: 'gramophone', left: 'teapot', right: 'lantern' },
  'kavad-nights': {
    main: 'kopen-eleph',
    left: 'yellow-dog',
    right: 'kopen-drum',
    hangL: 'blue-kite2',
    hangR: 'blue-kite1',
  },
  'kesar-mahal': { main: 'lantern-2', left: 'blossom', right: 'diya' },
  'midnight-lace': { main: 'lace-frame', inside: 'seal' },
  nacre: { main: 'ginkgo', left: 'pearlseal', right: 'stamps' },
  pearl: { main: 'brooch', left: 'pearl1', right: 'shell-lid' },
  peony: { main: 'bud', left: 'knot', right: 'pearl' },
  'photo-booth': { main: 'heart', left: 'carnation', right: 'mimosa' },
  'raj-bagh': { main: 'elephant', left: 'lotus', right: 'kalash', hangL: 'lanterns', hangR: 'lanterns!' },
  'riviera-garden': { main: 'corner-rose', left: 'lily', right: 'peony', top: 'butterfly-blue' },
  'rose-swan': { main: 'swans', left: 'rose', right: 'bouquet', top: 'crest' },
  ruby: { main: 'pearls', left: 'leaf', right: 'leaf!', top: 'flourish' },
  'shikara-lake': { main: 'boat', left: 'leaf', right: 'lamp', top: 'chinar' },
  thirumanam: { main: 'elephant', left: 'jasmine', right: 'lotus', hangL: 'bell', hangR: 'bell!' },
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
  const upper = Boolean(art.hangL || art.hangR || art.top)
  // One piece in its place (nothing when the design has none there); a name ending in "!" is mirrored.
  const img = (place, cls) => {
    if (!art[place]) return ''
    const mirrored = art[place].endsWith('!')
    const name = mirrored ? art[place].slice(0, -1) : art[place]
    return `<img class="${cls}" src="${piece(id, name)}"${mirrored ? ' style="transform:translate(0) scaleX(-1)"' : ''}>`
  }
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
img{position:relative;display:block;filter:drop-shadow(0 16px 26px rgba(0,0,0,${dark ? '.4' : '.16'}))}
/* One tidy group on the right, centred top to bottom: hanging pieces in a line above, then the main piece with
   one piece on each side, all standing on the same ground line and a little behind it. */
.stage{position:absolute;left:606px;top:44px;width:560px;height:542px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:${upper ? 6 : 0}px}
.upper{width:500px;display:flex;justify-content:space-between;align-items:flex-start}
.upper:has(.crown:only-child){justify-content:center}
.hang{max-height:${art.main && art.top ? 150 : 190}px;max-width:130px}
.crown{max-height:76px;max-width:260px;align-self:center}
.row{position:relative;display:flex;align-items:flex-end;justify-content:center}
.row::before{content:'';position:absolute;left:4%;right:4%;bottom:-20px;height:44px;border-radius:50%;background:radial-gradient(closest-side,${dark ? 'rgba(0,0,0,.42)' : 'rgba(60,30,10,.16)'},transparent)}
.mid{position:relative;z-index:1;display:flex}
.main{max-height:${upper ? 330 : 430}px;max-width:330px}
.flank{max-height:${upper ? 180 : 220}px;max-width:150px}
.flank.l{margin-right:-26px}.flank.r{margin-left:-26px}
.inside{position:absolute;left:50%;top:50%;max-height:36%;max-width:44%;transform:translate(-50%,-50%)}
</style></head><body><div class="glow"></div><div class="frame"></div>
<div class="stage">
${upper ? `<div class="upper">${img('hangL', 'hang')}${img('top', 'crown')}${img('hangR', 'hang')}</div>` : ''}
<div class="row">${img('left', 'flank l')}<span class="mid">${img('main', 'main')}${img('inside', 'inside')}</span>${img('right', 'flank r')}</div>
</div>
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
