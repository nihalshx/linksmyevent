/**
 * Makes the sign-in screen's phone picture (docs/design/canvas/SignIn.dc.html):
 *   public/signin/phones.webp — the Ivory and Marigold designs in the owner's tilted phone photos (computers only)
 * The dotted hand is served as its own SVG (public/signin/hand-dots.svg): 32 KB compressed and sharp at
 * every size, where a WebP of its 6,700 dots is 55 KB or more.
 * Run from apps/app:  node scripts/make-signin-art.cjs   (needs Playwright + Chromium)
 */
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

const app = path.resolve(__dirname, '..')
const site = path.resolve(app, '../site')
const out = path.join(app, 'public/signin')
const read = (p) => fs.readFileSync(p, 'utf8')
const dataUri = (file, type) => `data:${type};base64,` + fs.readFileSync(file).toString('base64')
const font = (p) => dataUri(require.resolve(p, { paths: [site] }), 'font/woff2')

const fonts = `
@font-face{font-family:'Inter Tight';font-weight:100 900;src:url(${font('@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2')})}
@font-face{font-family:'Cormorant Garamond';font-style:italic;font-weight:500;src:url(${font('@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-italic.woff2')})}
@font-face{font-family:'Cormorant Garamond';font-weight:600;src:url(${font('@fontsource/cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff2')})}
@font-face{font-family:'Cormorant Garamond';font-weight:700;src:url(${font('@fontsource/cormorant-garamond/files/cormorant-garamond-latin-700-normal.woff2')})}`

// Phone frames and their screen transforms, from the website's measurements.
const phonesTs = read(path.join(site, 'src/content/phones.ts'))
function frame(kind) {
  const part = phonesTs.slice(
    phonesTs.indexOf(`'${kind}': {`) >= 0 ? phonesTs.indexOf(`'${kind}': {`) : phonesTs.indexOf(`${kind}: {`),
  )
  const num = (k) => Number(part.match(new RegExp(`${k}: (-?[\\d.]+)`))[1])
  return {
    w: num('w'),
    h: num('h'),
    dx: num('dx'),
    dy: num('dy'),
    m: part.match(/matrix3d:\s*'([^']+)'/)[1],
    src: dataUri(path.join(site, `public/phones/phone-${kind}.webp`), 'image/webp'),
  }
}

/** One design in one phone photo, `width` px wide, placed at (x, y). */
function phone(kind, cover, width, x, y) {
  const f = frame(kind)
  const k = width / f.w
  return `<div style="position:absolute;left:${x}px;top:${y}px;width:${width}px;height:${Math.round(f.h * k)}px">
  <div style="position:absolute;left:0;top:0;width:${f.w}px;height:${f.h}px;transform:scale(${k});transform-origin:0 0">
    <div style="position:absolute;left:${-f.dx}px;top:${-f.dy}px;width:393px;height:852px;transform-origin:0 0;transform:matrix3d(${f.m})">
      <div style="position:absolute;inset:-6px;border-radius:61px;overflow:hidden;background:#FFFFFF">
        <div style="position:absolute;left:6px;top:6px;width:393px;height:852px;overflow:hidden">
          <div class="cover">${read(path.join(site, `src/components/covers/${cover}.html`))}</div>
          <span style="position:absolute;z-index:6;left:50%;top:11px;width:126px;height:37px;margin-left:-63px;border-radius:20px;background:#000"></span>
        </div>
      </div>
    </div>
    <img src="${f.src}" style="position:absolute;inset:0;width:100%;height:100%">
  </div>
</div>`
}

// Positions from the board: left phone 310 px wide at (0, 0), right phone 290 px wide at (325, 122).
const PHONES = { w: 615, h: 596 }
const phonesPage = `<!doctype html><html><head><meta charset="utf-8"><style>${fonts}
*{box-sizing:border-box;margin:0}html,body{background:transparent}
#art{position:relative;width:${PHONES.w}px;height:${PHONES.h}px}
.cover{position:absolute;inset:0;font-family:'Inter Tight'}.cover .cv-fall{display:none}
</style></head><body><div id="art">${phone('tilt-left', 'ivory', 310, 0, 0)}${phone('tilt-right', 'marigold', 290, 325, 122)}</div></body></html>`

/** Screenshot #art with a transparent background and encode it as WebP in the page. */
async function webp(page, html, file, quality) {
  await page.setContent(html, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  const png = await page.locator('#art').screenshot({ omitBackground: true })
  const b64 = await page.evaluate(
    async ({ src, q }) => {
      const img = new Image()
      img.src = src
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.naturalWidth
      c.height = img.naturalHeight
      c.getContext('2d').drawImage(img, 0, 0)
      return c.toDataURL('image/webp', q).split(',')[1]
    },
    { src: 'data:image/png;base64,' + png.toString('base64'), q: quality },
  )
  fs.writeFileSync(path.join(out, file), Buffer.from(b64, 'base64'))
  console.log(`${file}  ${Math.round(fs.statSync(path.join(out, file)).size / 1024)} KB`)
}

;(async () => {
  fs.mkdirSync(out, { recursive: true })
  const b = await chromium.launch()
  const twice = await b.newPage({ deviceScaleFactor: 2, viewport: { width: 1400, height: 1400 } })
  await webp(twice, phonesPage, 'phones.webp', 0.8)
  await b.close()
})()
