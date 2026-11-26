/**
 * Regenerates the Open Graph images (public/og/*.png, 1200x630) and app icons.
 * Run from apps/site:  node scripts/make-images.cjs   (needs Playwright + Chromium installed)
 */
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '..')
const nm = (p) =>
  'data:font/woff2;base64,' + fs.readFileSync(require.resolve(p, { paths: [root] })).toString('base64')
const fonts = `
@font-face{font-family:J;font-weight:200 800;src:url(${nm('@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2')})}
@font-face{font-family:C;font-style:italic;font-weight:500;src:url(${nm('@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-italic.woff2')})}`

const logo = (s = 1) =>
  `<svg width="${30 * s}" height="${22 * s}" viewBox="0 0 30 22" fill="none"><circle cx="10.5" cy="11" r="7.5" stroke="#0E7A55" stroke-width="3.2"/><circle cx="19.5" cy="11" r="7.5" stroke="#7FD9B0" stroke-width="3.2"/><path d="M17.2 4.2a7.5 7.5 0 0 1 0 13.6" stroke="#0E7A55" stroke-width="3.2" stroke-linecap="round"/></svg>`

const card = (title, sub) => `<!doctype html><html><head><style>${fonts}
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;font-family:J;background:#fff;color:#0B0F0D;display:grid;grid-template-columns:1fr 470px;overflow:hidden}
.l{padding:64px 0 64px 72px;display:flex;flex-direction:column;justify-content:space-between}
.brand{display:flex;align-items:center;gap:14px;font-weight:800;font-size:34px;letter-spacing:-.045em}
h1{font-weight:800;font-size:72px;line-height:1.02;letter-spacing:-.045em}h1 em{display:block;font-family:C;font-weight:500;font-size:1.08em;color:#0E7A55;letter-spacing:-.01em}
.l p{font-size:26px;color:#56605B;font-weight:500}
.r{position:relative;background:#E9F6F0;border-radius:999px 999px 0 0;margin:56px 40px 0 20px}
.ph{position:absolute;left:50%;top:44px;translate:-50% 0;width:290px;height:600px;border-radius:46px;background:#111614;padding:10px}
.sc{height:100%;border-radius:38px;background:#5A1830;color:#FBF1E4;text-align:center;padding:70px 22px 0;position:relative;overflow:hidden}
.arch{position:absolute;inset:20px 16px auto;height:330px;border:2px solid #E2C07A;border-bottom:0;border-radius:999px 999px 0 0}
.k{font-size:13px;opacity:.85;margin-top:40px}.n{font-family:C;font-size:60px;line-height:.95;margin:14px 0}.n span{display:block;font-size:30px;color:#E2C07A}
.d{font-weight:700;font-size:15px}.f{margin:30px 0 0;display:grid;gap:8px}.f div{background:#6E2340;border-radius:14px;padding:12px 14px;text-align:left;font-weight:700;font-size:15px;display:flex;justify-content:space-between}.f i{font-style:normal;background:#E2C07A;color:#3d0f20;border-radius:99px;padding:2px 10px;font-size:12px}
.tally{position:absolute;right:-6px;top:120px;background:#fff;border-radius:18px;padding:14px 20px;box-shadow:0 12px 32px rgba(11,15,13,.14);display:grid}.tally small{font-size:14px;font-weight:700;color:#0B5E41}.tally b{font-size:44px;letter-spacing:-.04em;line-height:1}
</style></head><body><div class="l"><div class="brand">${logo(1.6)}linksmyevent</div><div><h1>${title}</h1></div><p>${sub}</p></div>
<div class="r"><div class="ph"><div class="sc"><div class="arch"></div><p class="k">Together with their families</p><p class="n">Priya<span>&amp;</span>Rahul</p><p class="d">Sunday, 14 February 2027</p>
<div class="f"><div>Sangeet <i>Directions</i></div><div>Wedding <i>Directions</i></div><div>Reception <i>Directions</i></div></div></div></div>
<div class="tally"><small>Coming</small><b>186</b></div></div></body></html>`

const pages = {
  home: card('Send one link. <em>Know who’s coming.</em>', 'Wedding website and RSVPs, made on your phone.'),
  templates: card('Designs for <em>every family.</em>', 'Royal, Kerala Kasavu, Chapel, Starry and more.'),
  pricing: card(
    'Free while <em>we’re in beta.</em>',
    'Every feature unlocked. Plus free for a year after launch.',
  ),
}

const icon = (
  size,
  pad,
) => `<!doctype html><html><body style="margin:0;width:${size}px;height:${size}px;background:#0B0F0D;display:grid;place-items:center">
<div style="transform:scale(${(size * (1 - pad * 2)) / 30})">${logo(1)}</div></body></html>`

;(async () => {
  const b = await chromium.launch()
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } })
  fs.mkdirSync(path.join(root, 'public/og'), { recursive: true })
  for (const [name, html] of Object.entries(pages)) {
    await p.setContent(html, { waitUntil: 'load' })
    await p.evaluate(() => document.fonts.ready)
    await p.screenshot({ path: path.join(root, `public/og/${name}.png`) })
  }
  for (const [file, size, pad] of [
    ['apple-touch-icon.png', 180, 0.16],
    ['icon-192.png', 192, 0.16],
    ['logo-512.png', 512, 0.16],
    ['favicon-32.png', 32, 0.06],
  ]) {
    await p.setViewportSize({ width: size, height: size })
    await p.setContent(icon(size, pad))
    await p.screenshot({ path: path.join(root, 'public', file) })
  }
  // favicon.ico: a single 32x32 PNG wrapped in an ICO header
  const png = fs.readFileSync(path.join(root, 'public/favicon-32.png'))
  const head = Buffer.alloc(22)
  head.writeUInt16LE(0, 0)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(1, 4)
  head.writeUInt8(32, 6)
  head.writeUInt8(32, 7)
  head.writeUInt16LE(1, 10)
  head.writeUInt16LE(32, 12)
  head.writeUInt32LE(png.length, 14)
  head.writeUInt32LE(22, 18)
  fs.writeFileSync(path.join(root, 'public/favicon.ico'), Buffer.concat([head, png]))
  fs.unlinkSync(path.join(root, 'public/favicon-32.png'))
  await b.close()
  console.log('done')
})()
