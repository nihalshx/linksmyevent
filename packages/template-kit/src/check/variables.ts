import { EventContentSchema } from '@linksmyevent/content'
import type { Liquid } from 'liquidjs'

/** The roots a template may read (docs/03-template-spec.md, "Liquid variables available"). */
const RUNTIME_KEYS = new Set([
  'rsvpUrl',
  'turnstileSiteKey',
  'showBadge',
  'mapsEmbedKey',
  'now',
  'pageUrl',
  'reportUrl',
  'preview',
])
const PAGE_KEYS = new Set(['head', 'sections', 'scripts', 'html_attrs', 'body_attrs'])
const SECTION_KEYS = new Set(['type', 'enabled', 'index'])
const PALETTE_KEYS = new Set(['id', 'name'])
const GUEST_KEYS = new Set(['name', 'functions'])
/** In thank-you.liquid: the words Linksmyevent writes (packages/renderer thanks-scene.ts). */
const THANKS_KEYS = new Set(['mode', 'title', 'more', 'words'])
const LIQUID_ARRAY = new Set(['size', 'first', 'last'])
const LOOP_KEYS = new Set(['index', 'index0', 'rindex', 'rindex0', 'first', 'last', 'length'])

type Zod = { _zod: { def: Record<string, unknown> & { type: string } } }

function unwrap(s: Zod): Zod {
  let cur = s
  for (;;) {
    const d = cur._zod.def
    if (d.type === 'optional' || d.type === 'default' || d.type === 'nullable' || d.type === 'prefault')
      cur = d.innerType as Zod
    else if (d.type === 'pipe') cur = d.in as Zod
    else return cur
  }
}

/** Walk the content schema along `segments`. Returns an error message, or null when the path exists. */
export function checkContentPath(
  segments: (string | number)[],
  start: Zod = EventContentSchema as unknown as Zod,
): string | null {
  let cur = unwrap(start)
  for (const [i, seg] of segments.entries()) {
    const def = cur._zod.def
    const at = segments
      .slice(0, i + 1)
      .map((x) => (typeof x === 'number' ? '[]' : String(x)))
      .join('.')
      .replace(/\.\[\]/g, '[]')
    if (def.type === 'array') {
      if (typeof seg === 'number') cur = unwrap(def.element as Zod)
      else if (seg === 'first' || seg === 'last') cur = unwrap(def.element as Zod)
      else if (seg === 'size') return null
      else return `"${at}": a list has no "${seg}"`
    } else if (def.type === 'object') {
      const shape = def.shape as Record<string, Zod>
      if (!(String(seg) in shape)) return `"${at}" is not in the content schema`
      cur = unwrap(shape[String(seg)]!)
    } else if (def.type === 'string') {
      return seg === 'size' ? null : `"${at}": text has no "${seg}"`
    } else {
      return `"${at}" goes inside a ${def.type}`
    }
  }
  return null
}

function checkRoot(path: (string | number)[]): string | null {
  const [root, key] = path
  const name = path.join('.')
  switch (root) {
    case 'content':
      return checkContentPath(path.slice(1))
    case 'sections':
      return path.length === 1 || typeof key === 'number' || LIQUID_ARRAY.has(String(key))
        ? null
        : `"${name}" is not available`
    case 'runtime':
      return key === undefined || RUNTIME_KEYS.has(String(key)) ? null : `"${name}" is not a runtime value`
    case 'page':
      return key === undefined || PAGE_KEYS.has(String(key)) ? null : `"${name}" is not a page value`
    case 'section':
      return key === undefined || SECTION_KEYS.has(String(key)) ? null : `"${name}" is not a section value`
    case 'palette':
      return key === undefined || PALETTE_KEYS.has(String(key))
        ? null
        : `"${name}": use CSS variables like var(--bg) for colours`
    case 'guest':
      return key === undefined || GUEST_KEYS.has(String(key)) ? null : `"${name}" is not a guest value`
    case 'thanks':
      return key === undefined || THANKS_KEYS.has(String(key)) ? null : `"${name}" is not a thank-you value`
    case 'forloop':
      return key === undefined || LOOP_KEYS.has(String(key)) ? null : `"${name}" is not a loop value`
    default:
      return `"${name}" is not something templates can read (use content, sections, section, palette, guest or runtime)`
  }
}

/**
 * Check 3: every variable a file reads must exist. Loop and assign aliases that point into the
 * content (e.g. `{% for fn in content.functions %}`) are followed, so `fn.venueNmae` is caught too.
 */
export function checkVariables(
  engine: Liquid,
  file: string,
  source: string,
  params: ReadonlySet<string> = new Set(),
): string[] {
  const problems: string[] = []
  const tpl = engine.parse(source)

  // alias -> path of a list item (for) or of a value (assign)
  const aliases = new Map<string, (string | number)[]>()
  for (const m of source.matchAll(/\{%-?\s*for\s+(\w+)\s+in\s+([\w.]+)/g))
    aliases.set(m[1]!, [...m[2]!.split('.'), 0])
  for (const m of source.matchAll(/\{%-?\s*assign\s+(\w+)\s*=\s*([\w.]+)\s*(\|\s*where[^%]*)?%\}/g)) {
    if (/^[a-z_]/.test(m[2]!) && m[2]!.includes('.')) aliases.set(m[1]!, m[2]!.split('.'))
  }

  for (const segs of engine.globalVariableSegmentsSync(tpl)) {
    const path = segs.map((s) => (typeof s === 'number' ? s : String(s)))
    // A value the caller passed in (other than content, which is checked as usual).
    if (path[0] !== 'content' && params.has(String(path[0]))) continue
    const problem = checkRoot(path)
    if (problem) problems.push(`${file}: ${problem}`)
  }
  for (const segs of engine.variableSegmentsSync(tpl)) {
    const [root, ...rest] = segs.map((s) => (typeof s === 'number' ? s : String(s)))
    const base = aliases.get(String(root))
    if (!base || rest.length === 0) continue
    const full = [...base, ...rest]
    const problem = full[0] === 'content' ? checkContentPath(full.slice(1)) : null
    if (problem) problems.push(`${file}: ${String(root)}.${rest.join('.')} → ${problem}`)
  }
  return [...new Set(problems)]
}
