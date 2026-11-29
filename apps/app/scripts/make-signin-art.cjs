/**
 * Makes the sign-in screen's phone picture (docs/design/canvas/SignIn.dc.html):
 *   public/signin/phones.webp — two sample pages (the website's hero samples, in its own colours) in the owner's
 *   tilted phone photos (computers only). The earlier designs were removed on 29 Nov 2026 for the new ones.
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

/** A sample page, as SampleCover.astro on the website draws it (same words as site.ts hero samples). */
const sample = (t) => `<div class="sample"><span class="glow"></span><p class="kicker">${t.kicker}</p>
  <p class="names">${t.names}</p><span class="rule"></span><p class="date">${t.date}</p><p class="place">${t.place}</p>
  <div class="fn"><span class="fn-icon"></span><span class="fn-text">${t.fn}</span></div><span class="cta">Will you come?</span>
  <p class="count-label">Counting down</p><div class="count">${[
    ['76', 'days'],
    ['21', 'hours'],
    ['40', 'mins'],
    ['12', 'secs'],
  ]
    .map(([n, u]) => `<span class="count-box"><strong>${n}</strong>${u}</span>`)
    .join('')}</div></div>`
const WEDDING = {
  kicker: 'Together with our families',
  names: 'Anu &amp; Rahul',
  date: 'Sunday, 14 February 2027',
  place: 'Kochi',
  fn: 'Haldi · Fri 13 Feb, 10:00 am',
}
const BIRTHDAY = {
  kicker: 'You’re invited!',
  names: 'Aarav turns 5',
  date: 'Saturday, 20 March 2027',
  place: 'Bengaluru',
  fn: 'Birthday party · 4:00 pm',
}
const SAMPLE_CSS = `
.sample{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;padding:128px 30px 0;overflow:hidden;background:#fff1e6;color:#231815;font-family:'Inter Tight';text-align:center}
.glow{position:absolute;top:-90px;right:-80px;width:280px;height:280px;border-radius:50%;background:radial-gradient(circle,#fce6cc 0%,rgba(252,230,204,0) 70%)}
.kicker{position:relative;color:#5f534d;font-size:16px}
.names{position:relative;margin-top:14px;font-size:54px;font-weight:600;line-height:.98;letter-spacing:-.045em}
.rule{width:44px;height:4px;margin:22px 0;border-radius:999px;background:linear-gradient(90deg,#ff9a2e,#ff6600,#e04500)}
.date{font-size:20px;font-weight:600;letter-spacing:-.02em}
.place{margin-top:4px;color:#5f534d;font-size:16px}
.fn{display:flex;align-items:center;gap:12px;width:100%;margin-top:34px;padding:16px;border:1px solid #f0e6df;border-radius:24px;background:#fff;text-align:left}
.fn-icon{width:40px;height:40px;flex:none;border-radius:14px;background:#fce6cc}
.fn-text{font-size:16px;font-weight:600}
.cta{display:flex;align-items:center;justify-content:center;width:100%;min-height:56px;margin-top:14px;border-radius:999px;background:#c2410c;color:#fff;font-size:17px;font-weight:600}
.count-label{margin-top:30px;color:#5f534d;font-size:14px}
.count{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;width:100%;margin-top:10px}
.count-box{display:grid;padding:12px 4px;border:1px solid #f0e6df;border-radius:20px;background:#fff;color:#5f534d;font-size:12px}
.count-box strong{color:#231815;font-size:26px;font-weight:600;letter-spacing:-.03em}`

/** One sample page in one phone photo, `width` px wide, placed at (x, y). */
function phone(kind, page, width, x, y) {
  const f = frame(kind)
  const k = width / f.w
  return `<div style="position:absolute;left:${x}px;top:${y}px;width:${width}px;height:${Math.round(f.h * k)}px">
  <div style="position:absolute;left:0;top:0;width:${f.w}px;height:${f.h}px;transform:scale(${k});transform-origin:0 0">
    <div style="position:absolute;left:${-f.dx}px;top:${-f.dy}px;width:393px;height:852px;transform-origin:0 0;transform:matrix3d(${f.m})">
      <div style="position:absolute;inset:-6px;border-radius:61px;overflow:hidden;background:#FFFFFF">
        <div style="position:absolute;left:6px;top:6px;width:393px;height:852px;overflow:hidden">
          <div class="cover">${sample(page)}</div>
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
.cover{position:absolute;inset:0;font-family:'Inter Tight'}${SAMPLE_CSS}
</style></head><body><div id="art">${phone('tilt-left', WEDDING, 310, 0, 0)}${phone('tilt-right', BIRTHDAY, 290, 325, 122)}</div></body></html>`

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
