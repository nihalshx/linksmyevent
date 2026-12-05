import type { EventContent } from '@linksmyevent/content'
import { PRESET_IDS } from '@linksmyevent/motion/ids'
import {
  LookSchema,
  REQUIRED_FILES,
  TemplateManifestSchema,
  clearTemplateCache,
  readLook,
  type TemplateBundle,
} from '@linksmyevent/renderer'
import { Liquid } from 'liquidjs'
import { bundleFromFiles, textOf, type DesignFiles } from '../bundle-core'
import { renderLocal } from '../local-render'
import { TEXT_PAIRS, contrast } from './contrast'
import { result, type CheckResult } from './types'
import { checkVariables } from './variables'

const KNOWN_PRESETS = new Set<string>(PRESET_IDS)
const ALLOWED_IFRAME = [
  /^https:\/\/www\.google\.com\/maps\/embed\//,
  /^https:\/\/www\.youtube-nocookie\.com\/embed\//,
  /^https:\/\/www\.youtube\.com\/embed\//,
]
const ALLOWED_STYLESHEET = /^https:\/\/fonts\.googleapis\.com\//

/** 1. template.json is valid and every required file exists. Returns the bundle when it can be built. */
export function checkPackage(files: DesignFiles): { check: CheckResult; bundle: TemplateBundle | null } {
  const problems: string[] = []
  for (const f of REQUIRED_FILES) if (!files[f]) problems.push(`Missing ${f}`)
  const manifest = files['template.json']
  if (manifest) {
    try {
      const parsed = TemplateManifestSchema.safeParse(JSON.parse(textOf(manifest)))
      if (!parsed.success) {
        for (const issue of parsed.error.issues)
          problems.push(`template.json ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      } else if (!parsed.data.photoSpots) {
        problems.push('Say how many photos this design shows: add photoSpots to template.json.')
      }
    } catch {
      problems.push('template.json is not valid JSON')
    }
  }
  // Free pages carry the badge (docs/03-template-spec.md); every footer must be able to show it.
  const footer = files['sections/footer.liquid']
  if (footer && !textOf(footer).includes('runtime.showBadge'))
    problems.push(
      'sections/footer.liquid must show the “Made with Linksmyevent” badge when runtime.showBadge is true',
    )
  let bundle: TemplateBundle | null = null
  if (!problems.length) {
    try {
      bundle = bundleFromFiles(files)
    } catch (err) {
      problems.push(`Could not read the template: ${err instanceof Error ? err.message : String(err)}`)
    }
  }
  if (bundle) problems.push(...partProblems(bundle))
  return { check: result(1, 'Manifest and required files', problems), bundle }
}

/** Parts the studio can change are marked in the files, and look.json only changes listed parts (Part 8). */
function partProblems(bundle: TemplateBundle): string[] {
  const problems: string[] = []
  const text = Object.values(bundle.files).join('\n')
  for (const part of bundle.manifest.parts)
    if (!text.includes(`data-part="${part.id}"`))
      problems.push(`Part "${part.id}" has no data-part="${part.id}" in any file`)
  const raw = bundle.files['look.json']
  if (raw === undefined) return problems
  let json: unknown
  try {
    json = JSON.parse(raw)
  } catch {
    return [...problems, 'look.json is not valid JSON']
  }
  const parsed = LookSchema.safeParse(json)
  if (!parsed.success) {
    for (const issue of parsed.error.issues)
      problems.push(`look.json ${issue.path.join('.') || '(root)'}: ${issue.message}`)
    return problems
  }
  const listed = new Set(bundle.manifest.parts.map((p) => p.id))
  for (const id of Object.keys(parsed.data.parts))
    if (!listed.has(id)) problems.push(`look.json changes "${id}", which template.json doesn’t list in parts`)
  return problems
}

/** 2. Renders without errors against every sample file (with and without a Maps key). */
export function checkRenders(
  bundle: TemplateBundle,
  samples: Record<string, EventContent>,
): { check: CheckResult; pages: Map<string, string> } {
  const problems: string[] = []
  const pages = new Map<string, string>()
  clearTemplateCache()
  for (const name of Object.keys(samples).sort()) {
    try {
      const content = samples[name]!
      const html = renderLocal(bundle, content, { origin: 'http://localhost', intro: true })
      if (!html.includes('</html>')) problems.push(`${name}: the page does not end with </html>`)
      for (const section of content.sections.filter((s) => s.enabled)) {
        if (section.type === 'cover' && !html.includes(content.people.primary.replace(/&/g, '&amp;'))) {
          problems.push(`${name}: the cover does not show the names`)
        }
      }
      pages.set(name, html)
    } catch (err) {
      problems.push(`${name}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }
  return { check: result(2, 'Renders with every sample file', problems), pages }
}

/** 3. Only reads variables that exist. */
export function checkTemplateVariables(bundle: TemplateBundle): CheckResult {
  const templates = Object.fromEntries(
    Object.entries(bundle.files)
      .filter(([f]) => f.endsWith('.liquid'))
      .map(([f, body]) => [f.replace(/\.liquid$/, ''), body]),
  )
  const engine = new Liquid({ templates })
  // Values a file passes to a partial ({% render 'sections/_words', key: 'x' %}) are readable there.
  const passed = new Map<string, Set<string>>()
  for (const source of Object.values(bundle.files)) {
    for (const m of source.matchAll(/\{%-?\s*render\s+['"]([^'"]+)['"]\s*,([^%]*)%\}/g)) {
      const names = passed.get(`${m[1]}.liquid`) ?? new Set<string>()
      for (const p of m[2]!.matchAll(/(\w+)\s*:/g)) names.add(p[1]!)
      passed.set(`${m[1]}.liquid`, names)
    }
  }
  const problems: string[] = []
  for (const [file, source] of Object.entries(bundle.files)) {
    if (!file.endsWith('.liquid')) continue
    try {
      problems.push(...checkVariables(engine, file, source, passed.get(file)))
    } catch (err) {
      problems.push(`${file}: could not be parsed (${err instanceof Error ? err.message : String(err)})`)
    }
  }
  return result(3, 'Only uses content schema variables', problems)
}

/** 4. No external scripts, no iframes except Google Maps and YouTube, no eval or network calls. */
export function checkSafety(bundle: TemplateBundle, pages: Map<string, string>): CheckResult {
  const problems: string[] = []
  for (const [file, source] of Object.entries(bundle.files)) {
    if (file.endsWith('.liquid')) {
      if (/<script\b/i.test(source))
        problems.push(`${file}: templates cannot add <script> tags (use script.js with motion presets)`)
      if (/\son[a-z]+\s*=/i.test(source))
        problems.push(`${file}: inline event handlers (onclick=...) are not allowed`)
      if (/javascript:/i.test(source)) problems.push(`${file}: javascript: links are not allowed`)
      if (/<(object|embed|form)\b/i.test(source) && !/<form\b[^>]*data-rsvp/i.test(source)) {
        if (/<(object|embed)\b/i.test(source)) problems.push(`${file}: <object> and <embed> are not allowed`)
        else problems.push(`${file}: only the RSVP form (data-rsvp) is allowed`)
      }
    }
    if (file.endsWith('.css')) {
      for (const m of source.matchAll(/(?:@import\s+(?:url\()?|url\()\s*['"]?(https?:[^'")\s]+)/g)) {
        if (!/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(m[1]!))
          problems.push(`${file}: loads ${m[1]} (only Google Fonts and assets/ are allowed)`)
      }
    }
    if (file === 'script.js') {
      if (/\beval\s*\(|new\s+Function\s*\(/.test(source))
        problems.push('script.js: eval and new Function are not allowed')
      if (/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource/.test(source))
        problems.push('script.js: templates cannot make network requests')
      if (/\bimport\s*\(/.test(source)) problems.push('script.js: dynamic import() is not allowed')
      for (const m of source.matchAll(/\bimport\s+(?:[^'"]+\s+from\s+)?['"]([^'"]+)['"]/g)) {
        if (m[1] !== '@linksmyevent/motion')
          problems.push(`script.js: can only import from @linksmyevent/motion (found "${m[1]}")`)
      }
      if (/document\.cookie|localStorage|sessionStorage/.test(source))
        problems.push('script.js: cannot read cookies or storage')
      // Inside the website's phone (Try it live) and admin's review, scrollIntoView scrolls every page around the
      // design too, so the whole website jumps. window.scrollTo only moves the design's own page.
      if (/\.scrollIntoView\s*\(/.test(source))
        problems.push(
          'script.js: scrollIntoView also moves the website around the phone; use window.scrollTo({ top }) instead',
        )
    }
  }
  // what actually ends up on the page
  const first = pages.values().next().value as string | undefined
  if (first) {
    for (const m of first.matchAll(/<iframe\b[^>]*\ssrc="([^"]*)"/gi)) {
      const src = m[1]!.replace(/&amp;/g, '&')
      if (!ALLOWED_IFRAME.some((re) => re.test(src)))
        problems.push(`page: iframe to ${src} is not allowed (Google Maps embed or YouTube only)`)
    }
    for (const m of first.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]*)"/gi)) {
      if (/^https?:/.test(m[1]!) && !ALLOWED_STYLESHEET.test(m[1]!))
        problems.push(`page: stylesheet from ${m[1]} is not allowed`)
    }
    for (const m of first.matchAll(/<script\b[^>]*\ssrc="([^"]*)"/gi)) {
      if (/^https?:|^\/\//.test(m[1]!)) problems.push(`page: external script ${m[1]} is not allowed`)
    }
    for (const m of first.matchAll(/<img\b[^>]*\ssrc="(https?:[^"]*)"/gi))
      problems.push(`page: image from ${m[1]} (use the img filter or asset_url)`)
  }
  return result(4, 'No external scripts, unsafe iframes or eval', problems)
}

/** 5. Animations only through motion presets that exist and the manifest lists. */
export function checkAnimations(bundle: TemplateBundle): CheckResult {
  const problems: string[] = []
  const listed = new Set<string>(bundle.manifest.animations)
  const used = new Set<string>()
  for (const [file, source] of Object.entries(bundle.files)) {
    if (file.endsWith('.liquid')) {
      for (const m of source.matchAll(/data-anim="([^"]*)"/g)) {
        const id = m[1]!
        used.add(id)
        if (!KNOWN_PRESETS.has(id))
          problems.push(`${file}: "${id}" is not a motion preset (${PRESET_IDS.join(', ')})`)
        else if (!listed.has(id))
          problems.push(`${file}: "${id}" is used but not listed in template.json "animations"`)
      }
      if (/@keyframes|animation\s*:/i.test(source))
        problems.push(`${file}: write animations as presets, not inline CSS animation`)
    }
    if (file === 'script.js') {
      for (const m of source.matchAll(/animate\s*\([^,]+,\s*['"]([^'"]+)['"]/g)) {
        used.add(m[1]!)
        if (!KNOWN_PRESETS.has(m[1]!)) problems.push(`script.js: "${m[1]}" is not a motion preset`)
      }
    }
    if (file === 'styles.css' && /@keyframes/.test(source)) {
      problems.push(
        'styles.css: @keyframes animations are not allowed; use motion presets (they respect reduced motion)',
      )
    }
  }
  const warnings = [...listed]
    .filter((id) => !used.has(id) && !bundle.manifest.introAnimations.includes(id as never))
    .map((id) => `"${id}" is listed but never used`)
  return result(5, 'Animations use motion presets only', problems, warnings)
}

/** 6. Page weight under 1 MB with sample photos (warning at 800 KB). */
/** Page weight limits (docs/03-template-spec.md): premium designs may be richer than free ones. */
export const WEIGHT_LIMITS = {
  free: { limit: 1024, warn: 800 },
  premium: { limit: 2048, warn: 1640 },
} as const

/** Bytes after gzip, the way the page is sent (CompressionStream: Node and Workers both have it). */
export async function gzipSize(text: string): Promise<number> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))
  return (await new Response(stream).arrayBuffer()).byteLength
}

export async function checkWeight(
  bundle: TemplateBundle,
  pages: Map<string, string>,
  runtimeGzip: number,
  photoBytes: (id: string, width: number) => number,
): Promise<{ check: CheckResult; weightKb: number }> {
  const problems: string[] = []
  const warnings: string[] = []
  const tier = bundle.manifest.tier === 'premium' ? 'premium' : 'free'
  const { limit, warn } = WEIGHT_LIMITS[tier]
  let heaviest = 0
  const FONT_ESTIMATE = 40 * 1024
  for (const [name, html] of pages) {
    let bytes = (await gzipSize(html)) + runtimeGzip + bundle.manifest.fonts.length * FONT_ESTIMATE
    if (bundle.files['script.js']) bytes += await gzipSize(bundle.files['script.js'])
    // Each file counts once, however often the page uses it: the phone downloads it once.
    const counted = new Set<string>()
    for (const m of html.matchAll(/<img\b[^>]*\ssrc="([^"]+)"/g)) {
      const photo = m[1]!.match(/\/_m\/[^/]+\/(med_[\w-]+)\/(\d+)\.webp/)
      if (!photo || counted.has(`${photo[1]}/${photo[2]}`)) continue
      counted.add(`${photo[1]}/${photo[2]}`)
      bytes += photoBytes(photo[1]!, Number(photo[2]))
    }
    // The design's own images: <img>, CSS backgrounds and preloads.
    for (const m of html.matchAll(/\/_t\/[^/"]+\/(assets\/[^"')\s?]+)/g)) {
      const a = bundle.assets[m[1]!]
      if (!a || counted.has(m[1]!)) continue
      counted.add(m[1]!)
      bytes += Math.ceil((a.base64.length * 3) / 4)
    }
    const kb = Math.round(bytes / 1024)
    heaviest = Math.max(heaviest, kb)
    if (kb > limit) problems.push(`${name}: about ${kb} KB (limit ${limit} KB for ${tier} designs)`)
    else if (kb > warn)
      warnings.push(`${name}: about ${kb} KB (warning above ${warn} KB for ${tier} designs)`)
  }
  const largest = Math.max(...(await Promise.all([...pages.values()].map(gzipSize))))
  return {
    check: result(
      6,
      `Page weight (heaviest page about ${heaviest} KB of ${limit} KB for ${tier} designs; largest HTML ${Math.round(largest / 1024)} KB gzip, fonts estimated)`,
      problems,
      warnings,
    ),
    weightKb: heaviest,
  }
}

/** 8. Text contrast at least 4.5:1 (3:1 for large accent headings) in every palette. */
export function checkContrast(bundle: TemplateBundle): CheckResult {
  const problems: string[] = []
  for (const palette of bundle.manifest.palettes) {
    for (const pair of TEXT_PAIRS) {
      const fg = palette.vars[pair.fg]
      const bg = palette.vars[pair.bg]
      if (!fg || !bg) continue
      const ratio = contrast(fg, bg)
      if (ratio < pair.min) {
        problems.push(
          `${palette.name}: ${pair.what} ${pair.fg} on ${pair.bg} is ${ratio.toFixed(2)}:1 (needs ${pair.min}:1)`,
        )
      }
    }
  }
  problems.push(...lookContrast(bundle))
  return result(8, 'Text contrast in every palette', problems)
}

/** A look's words against its part's background, or else every palette's background (Part 8). */
function lookContrast(bundle: TemplateBundle): string[] {
  const look = readLook(bundle)
  if (!look) return []
  const problems: string[] = []
  for (const [id, part] of Object.entries(look.parts)) {
    const ink = part.ink
    if (!ink) continue
    const backgrounds = part.bg
      ? [part.bg]
      : bundle.manifest.palettes.flatMap((p) => (p.vars['--bg'] ? [p.vars['--bg']] : []))
    if (!backgrounds.length) continue
    const worst = Math.min(...backgrounds.map((bg) => contrast(ink, bg)))
    if (worst < 4.5) {
      const name = bundle.manifest.parts.find((p) => p.id === id)?.name ?? id
      problems.push(
        `${name}: the words are hard to read on this background (${worst.toFixed(2)}:1; needs 4.5:1).`,
      )
    }
  }
  return problems
}
