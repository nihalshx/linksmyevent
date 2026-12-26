/**
 * SEO and weight checks on the built site (docs/06-seo-performance.md). Runs in CI after `astro build`.
 * Fails (exit 1) on: missing/long titles or descriptions, not exactly one <h1>, bad canonical,
 * missing or wrong-size Open Graph image, invalid JSON-LD, first-load weight over budget,
 * or any image over the per-image limit.
 *
 *   node scripts/check-site.mjs [distDir]
 */
import { spawn, spawnSync } from 'node:child_process'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { gzipSync } from 'node:zlib'

const dist = process.argv[2] ?? new URL('../dist/client', import.meta.url).pathname
const ORIGIN = 'https://linksmyevent.com'
const BUDGET = { firstLoadBytes: 500 * 1024, imageBytes: 200 * 1024, jsGzipPerPage: 60 * 1024 }

const errors = []
const fail = (page, msg) => errors.push(`${page}: ${msg}`)

const walk = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
const files = walk(dist)
const pages = files
  .filter((f) => f.endsWith('.html'))
  .map((file) => ({ file, html: readFileSync(file, 'utf8') }))

// The home and pricing pages render on request from the website settings (build roadmap Part 2), so they are
// not files in dist: render them with `astro preview` (defaults, since no settings are stored locally) and
// check them like the rest, as if they were /index.html and /pricing.html.
/** Pages that are noindex until admin publishes something for them (build roadmap Part 7). */
const MAY_BE_EMPTY = new Set(['/ideas.html', '/reviews.html'])

const RENDERED = {
  '/': 'index.html',
  '/pricing': 'pricing.html',
  '/templates': 'templates.html',
  '/templates/celeste': 'templates/celeste.html',
  '/templates/rose-swan': 'templates/rose-swan.html',
  '/templates/midnight-lace': 'templates/midnight-lace.html',
  '/ideas': 'ideas.html',
  '/reviews': 'reviews.html',
  '/our-story': 'our-story.html',
  '/contact': 'contact.html',
}
{
  const port = 4329
  const base = `http://localhost:${port}`
  const up = async () => {
    try {
      return (await fetch(base + '/pricing')).ok
    } catch {
      return false
    }
  }
  // Astro 7 runs one preview server per project in the background: stop any left running (Lighthouse leaves
  // one), or ours would not start.
  const cwd = new URL('..', import.meta.url).pathname
  spawnSync('pnpm', ['exec', 'astro', 'preview', 'stop'], { cwd, stdio: 'ignore' })
  const preview = spawn('pnpm', ['exec', 'astro', 'preview', '--port', String(port)], {
    cwd: new URL('..', import.meta.url).pathname,
    stdio: 'ignore',
    detached: true,
  })
  try {
    for (let i = 0; i < 120 && !(await up()); i++) await new Promise((r) => setTimeout(r, 250))
    for (const [path, name] of Object.entries(RENDERED)) {
      const res = await fetch(base + path).catch(() => null)
      if (!res) errors.push(`${path}: the preview server did not answer, so the page was not checked`)
      else if (!res.ok) errors.push(`${path}: rendering on request answered ${res.status}`)
      else pages.push({ file: join(dist, name), html: await res.text() })
    }
  } finally {
    // Astro 7 keeps its preview server running in the background: stop it by name, then the process.
    spawnSync('pnpm', ['exec', 'astro', 'preview', 'stop'], {
      cwd: new URL('..', import.meta.url).pathname,
      stdio: 'ignore',
    })
    try {
      process.kill(-preview.pid, 'SIGTERM')
    } catch {
      // already gone
    }
  }
}

const attr = (tag, name) => tag.match(new RegExp(`${name}="([^"]*)"`))?.[1]
const tags = (html, name) => html.match(new RegExp(`<${name}\\b[^>]*>`, 'g')) ?? []
const decode = (s) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
const local = (url) => (url.startsWith('/') && !url.startsWith('//') ? join(dist, url.split('?')[0]) : null)
const size = (p) => {
  try {
    return statSync(p).size
  } catch {
    return -1
  }
}
const gz = (p) => gzipSync(readFileSync(p)).length

function pngSize(p) {
  const b = readFileSync(p)
  return b.toString('ascii', 12, 16) === 'IHDR' ? { w: b.readUInt32BE(16), h: b.readUInt32BE(20) } : null
}

const JSONLD_REQUIRED = {
  Organization: ['name', 'url', 'logo'],
  WebSite: ['name', 'alternateName', 'url'],
  SoftwareApplication: ['name', 'applicationCategory', 'offers'],
  FAQPage: ['mainEntity'],
  BreadcrumbList: ['itemListElement'],
  Article: ['headline', 'datePublished', 'author'],
}

for (const { file, html } of pages) {
  const page = '/' + relative(dist, file)
  const is404 = page === '/404.html'

  // ---- head basics ----
  if (!/<html lang="en-IN"/.test(html)) fail(page, 'html lang must be en-IN')
  const title = decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '')
  if (!title) fail(page, 'missing <title>')
  else if (title.length > 60) fail(page, `title is ${title.length} chars (max 60): "${title}"`)
  const desc = decode(
    attr(tags(html, 'meta').find((t) => t.includes('name="description"')) ?? '', 'content') ?? '',
  )
  if (!desc) fail(page, 'missing meta description')
  else if (desc.length > 155) fail(page, `description is ${desc.length} chars (max 155)`)

  const h1s = tags(html, 'h1').length
  if (h1s !== 1) fail(page, `has ${h1s} <h1> (need exactly 1)`)

  const noindex = /<meta name="robots" content="noindex/.test(html)
  // Pages drawn from what admin publishes stay out of Google while they are empty (no KV locally, so they are).
  const emptyAllowed = noindex && MAY_BE_EMPTY.has(page)
  if (noindex !== is404 && !emptyAllowed) fail(page, is404 ? '404 must be noindex' : 'page is noindex')

  if (!is404) {
    const canonical = attr(tags(html, 'link').find((t) => t.includes('rel="canonical"')) ?? '', 'href')
    if (!canonical?.startsWith(ORIGIN)) fail(page, `canonical must start with ${ORIGIN}`)
    else {
      // /index.html -> https://linksmyevent.com/ and /pricing.html -> https://linksmyevent.com/pricing
      const clean = ('/' + relative(dist, file)).replace(/\.html$/, '').replace(/(^|\/)index$/, '/')
      const expected = ORIGIN + (clean === '' ? '/' : clean)
      if (canonical !== expected) fail(page, `canonical is ${canonical}, expected ${expected}`)
    }

    const og = attr(tags(html, 'meta').find((t) => t.includes('property="og:image"')) ?? '', 'content')
    if (!og) fail(page, 'missing og:image')
    else {
      const p = local(og.replace(ORIGIN, ''))
      const dims = p && size(p) > 0 ? pngSize(p) : null
      if (!dims) fail(page, `og:image ${og} not found in dist`)
      else if (dims.w !== 1200 || dims.h !== 630)
        fail(page, `og:image is ${dims.w}x${dims.h} (need 1200x630)`)
    }
  }

  // ---- structured data ----
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let data
    try {
      data = JSON.parse(m[1])
    } catch {
      fail(page, 'JSON-LD is not valid JSON')
      continue
    }
    if (data['@context'] !== 'https://schema.org') fail(page, 'JSON-LD @context must be https://schema.org')
    const need = JSONLD_REQUIRED[data['@type']]
    if (!need) fail(page, `JSON-LD @type ${data['@type']} is not one we expect`)
    else for (const k of need) if (data[k] == null) fail(page, `JSON-LD ${data['@type']} is missing ${k}`)
    if (data['@type'] === 'FAQPage') {
      for (const q of data.mainEntity ?? [])
        if (q['@type'] !== 'Question' || !q.name || !q.acceptedAnswer?.text)
          fail(page, 'FAQPage has an incomplete question')
      if (!data.mainEntity?.length) fail(page, 'FAQPage has no questions')
    }
    if (data['@type'] === 'BreadcrumbList') {
      data.itemListElement.forEach((it, i) => {
        if (it.position !== i + 1 || !it.name || !it.item?.startsWith(ORIGIN))
          fail(page, 'BreadcrumbList item is incomplete')
      })
    }
  }

  // ---- weight: HTML + everything loaded up front ----
  const eager = new Set()
  for (const t of tags(html, 'link')) {
    if (/rel="(preload|stylesheet|modulepreload)"/.test(t)) eager.add(attr(t, 'href'))
  }
  for (const t of tags(html, 'script')) if (attr(t, 'src')) eager.add(attr(t, 'src'))
  for (const t of tags(html, 'img')) if (!t.includes('loading="lazy"')) eager.add(attr(t, 'src'))
  let bytes = gzipSync(html).length
  let js = 0
  for (const url of eager) {
    const p = url && local(url)
    if (!p) continue
    if (size(p) < 0) {
      fail(page, `references missing file ${url}`)
      continue
    }
    const compressed = /\.(woff2|png|jpe?g|webp|avif)$/.test(p) ? size(p) : gz(p)
    bytes += compressed
    if (p.endsWith('.js')) js += compressed
  }
  if (bytes > BUDGET.firstLoadBytes)
    fail(page, `first load is ${Math.round(bytes / 1024)} KB (budget ${BUDGET.firstLoadBytes / 1024} KB)`)
  if (js > BUDGET.jsGzipPerPage) fail(page, `JS on load is ${Math.round(js / 1024)} KB gzip (budget 60 KB)`)
  console.log(
    `${page.padEnd(18)} first load ${String(Math.round(bytes / 1024)).padStart(4)} KB  title ${title.length}  desc ${desc.length}`,
  )
}

for (const f of files.filter((f) => /\.(png|jpe?g|webp|avif|gif)$/.test(f))) {
  if (size(f) > BUDGET.imageBytes)
    fail('/' + relative(dist, f), `image is ${Math.round(size(f) / 1024)} KB (max 200 KB)`)
}

const sitemap = files.find((f) => f.endsWith('sitemap-0.xml'))
if (!sitemap) errors.push('sitemap-0.xml missing')
else {
  const xml = readFileSync(sitemap, 'utf8')
  for (const { file } of pages.filter((p) => !p.file.endsWith('404.html'))) {
    const path = '/' + relative(dist, file).replace(/(index)?\.html$/, '')
    if (!xml.includes(`<loc>${ORIGIN}${path === '/' ? '/' : path}</loc>`))
      errors.push(`sitemap is missing ${path}`)
  }
}

if (errors.length) {
  console.error(`\n${errors.length} problem(s):\n` + errors.map((e) => '  ✗ ' + e).join('\n'))
  process.exit(1)
}
console.log('\n✓ SEO and weight checks passed')
