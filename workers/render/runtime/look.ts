/**
 * The design's look animations (build roadmap Part 8): the renderer lists them as JSON in #lme-look-anim; the
 * page turns each into data-anim attributes on its part before the presets run (never under reduced motion,
 * which the motion scan already respects). Anything unexpected is skipped.
 */
const PRESETS = new Set(['fade-on-scroll', 'rise-by-word', 'float'])
const STRENGTHS = new Set(['gentle', 'normal', 'bold'])
const PART = /^[a-z0-9-]{1,30}$/

export interface LookAnimAttrs {
  part: string
  anim: string
  delay: string
  strength: string
}

export function lookAnimAttrs(json: string): LookAnimAttrs[] {
  let list: unknown
  try {
    list = JSON.parse(json)
  } catch {
    return []
  }
  if (!Array.isArray(list)) return []
  return list.flatMap((x: unknown) => {
    const e = x as { part?: unknown; preset?: unknown; delay?: unknown; strength?: unknown }
    if (typeof e?.part !== 'string' || !PART.test(e.part)) return []
    if (typeof e.preset !== 'string' || !PRESETS.has(e.preset)) return []
    if (typeof e.strength !== 'string' || !STRENGTHS.has(e.strength)) return []
    if (typeof e.delay !== 'number' || !(e.delay >= 0 && e.delay <= 3)) return []
    return [{ part: e.part, anim: e.preset, delay: String(e.delay), strength: e.strength }]
  })
}
