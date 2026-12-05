/**
 * Regenerates the Open Graph images (public/og/*.png, 1200x630) and app icons in the new look:
 * the hand-drawn "me" mark, Inter Tight, and a design shown in the owner's real phone photo.
 * Run from apps/site:  node scripts/make-images.cjs   (needs Playwright + Chromium installed)
 * Then keep each picture under the site's 200 KB image budget (check-site), e.g. with Pillow:
 *   python3 -c "import glob;from PIL import Image;[Image.open(f).convert('RGB').quantize(256).save(f,optimize=True) for f in glob.glob('public/og/*.png')+glob.glob('public/og/designs/*.png')]"
 */
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '..')
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8')
const dataUri = (file, type) => `data:${type};base64,` + fs.readFileSync(file).toString('base64')
const font = (p) => dataUri(require.resolve(p, { paths: [root] }), 'font/woff2')

const fonts = `
@font-face{font-family:'Inter Tight';font-weight:100 900;src:url(${font('@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2')})}
@font-face{font-family:'Cormorant Garamond';font-style:italic;font-weight:500;src:url(${font('@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-italic.woff2')})}
@font-face{font-family:'Cormorant Garamond';font-weight:600;src:url(${font('@fontsource/cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff2')})}
@font-face{font-family:'Cormorant Garamond';font-weight:700;src:url(${font('@fontsource/cormorant-garamond/files/cormorant-garamond-latin-700-normal.woff2')})}`

// The mark's two paths (body, sparks) come straight from the Logo component.
const [body, sparks] = [...read('src/components/Logo.astro').matchAll(/ d="([^"]+)"/g)].map((m) => m[1])
const mark = (h) =>
  `<svg viewBox="250 80 1233 704" height="${h}" width="${Math.round((h * 1233) / 704)}"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="120" x2="0" y2="744"><stop offset="0" stop-color="#FF9A2E"/><stop offset=".55" stop-color="#FF6600"/><stop offset="1" stop-color="#E04500"/></linearGradient></defs><path fill="url(#g)" d="${body}"/><path fill="url(#g)" d="${sparks}"/></svg>`

// The front phone frame and its screen transform, from src/content/phones.ts.
const phonesTs = read('src/content/phones.ts')
const front = phonesTs.slice(phonesTs.indexOf('front: {'))
const num = (k) => Number(front.match(new RegExp(`${k}: (-?[\\d.]+)`))[1])
const F = {
  w: num('w'),
  h: num('h'),
  dx: num('dx'),
  dy: num('dy'),
  m: front.match(/matrix3d:\s*'([^']+)'/)[1],
}
const frame = dataUri(path.join(root, 'public/phones/phone-front.webp'), 'image/webp')
// A cover's own pictures (public/designs/*.webp) are inlined, as the page is set from a string. The
// smaller copies (srcset) and lazy loading are dropped: from a string the browser cannot fetch those, and
// would draw an empty phone.
const coverHtml = (cover) =>
  read(`src/components/covers/${cover}.html`)
    .replace(/\s(srcset|sizes|loading)="[^"]*"/g, '')
    .replace(
      /src="\/([^"]+\.webp)"/g,
      (_, p) => `src="${dataUri(path.join(root, 'public', p), 'image/webp')}"`,
    )
const phone = (cover, width) => {
  const k = width / F.w
  return `<div style="position:relative;width:${width}px;height:${Math.round(F.h * k)}px"><div style="position:absolute;left:0;top:0;width:${F.w}px;height:${F.h}px;transform:scale(${k});transform-origin:0 0"><div style="position:absolute;left:${-F.dx}px;top:${-F.dy}px;width:393px;height:852px;transform-origin:0 0;transform:matrix3d(${F.m})"><div style="position:absolute;inset:-6px;border-radius:61px;overflow:hidden"><div style="position:absolute;left:6px;top:6px;width:393px;height:852px;overflow:hidden"><div class="cover">${coverHtml(cover)}</div><span style="position:absolute;z-index:6;left:50%;top:11px;width:126px;height:37px;margin-left:-63px;border-radius:20px;background:#000"></span></div></div></div><img src="${frame}" style="position:absolute;inset:0;width:100%;height:100%"></div></div>`
}

const card = (title, sub, cover, tint) => `<!doctype html><html><head><meta charset="utf-8"><style>${fonts}
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;font-family:'Inter Tight';color:#231815;overflow:hidden;
background:radial-gradient(60% 70% at 15% 0%,#FFEBDB 0%,rgba(255,235,219,0) 70%),#FFFFFF;display:grid;grid-template-columns:1fr 470px}
.l{padding:64px 0 60px 72px;display:flex;flex-direction:column;justify-content:space-between}
h1{font-weight:500;font-size:70px;line-height:1.02;letter-spacing:-.045em}
p{font-size:27px;color:#5F534D;line-height:1.4;max-width:15em}
.r{position:relative;margin:40px 40px 0 10px;border-radius:44px 44px 0 0;background:radial-gradient(70% 60% at 50% 70%,#FFFFFF 0%,${tint} 70%);display:flex;justify-content:center;align-items:flex-start;padding-top:44px;overflow:hidden}
.cover{position:absolute;inset:0}.cover .cv-fall{position:absolute;top:0}
</style></head><body><div class="l">${mark(64)}<h1>${title}</h1><p>${sub}</p></div><div class="r">${phone(cover, 300)}</div></body></html>`

// The site's designs (src/content/templates.ts), read without a TypeScript loader.
const designs = [
  ...read('src/content/templates.ts').matchAll(
    /slug: '([^']+)',\s+name: '([^']+)',[\s\S]*?description:\s+'([^']+)'[\s\S]*?cover: '([^']+)',\s+tint: '([^']+)'/g,
  ),
].map(([, slug, name, description, cover, tint]) => ({ slug, name, description, cover, tint }))
const first = designs[0]

const pages = {
  home: card(
    'One beautiful link for your wedding and all its functions',
    'Pick a design, add every function, share on WhatsApp.',
    first.cover,
    first.tint,
  ),
  templates: card(
    'Designs for every celebration',
    'Try each design live with a sample couple, then make it yours.',
    first.cover,
    first.tint,
  ),
  pricing: card(
    'Start free. Upgrade when you need more.',
    'Every design, unlimited replies and your own domain on paid plans.',
    first.cover,
    first.tint,
  ),
}
// Each design's page (/templates/<slug>) shares its own picture.
for (const d of designs) pages[`designs/${d.slug}`] = card(d.name, d.description, d.cover, d.tint)

const icon = (size, pad) =>
  `<!doctype html><html><body style="margin:0;width:${size}px;height:${size}px;background:#FFF1E6;display:grid;place-items:center">${mark(Math.round(size * (1 - pad * 2) * (704 / 1233)))}</body></html>`

;(async () => {
  const b = await chromium.launch()
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } })
  fs.mkdirSync(path.join(root, 'public/og/designs'), { recursive: true })
  for (const [name, html] of Object.entries(pages)) {
    await p.setContent(html, { waitUntil: 'load' })
    await p.evaluate(() =>
      Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]),
    )
    // A decoded picture inside the phone's 3D tilt is painted a frame or two later: wait for it, or a big
    // cover comes out as an empty screen.
    await p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
    await p.waitForTimeout(200)
    await p.screenshot({ path: path.join(root, `public/og/${name}.png`) })
  }
  for (const [file, size, pad] of [
    ['apple-touch-icon.png', 180, 0.14],
    ['icon-192.png', 192, 0.14],
    ['logo-512.png', 512, 0.14],
    ['favicon-32.png', 32, 0.04],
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
