import { z } from 'zod'
import type { TemplateBundle } from './manifest'

/**
 * The look file (`look.json`, build roadmap Part 8, board StudioEditor): changes to a design's parts made in the
 * studio's visual editor, on top of the design's own code. A part is an element the design marks
 * `data-part="<id>"` and lists in template.json `parts`. Every value is checked here, so the CSS made from it
 * can't carry anything else.
 */

/** Fonts the studio may choose: Google Fonts, loaded only when a look uses them. */
export const LOOK_FONTS = [
  {
    id: 'cormorant-italic',
    name: 'Cormorant Garamond, italic',
    family: "'Cormorant Garamond'",
    fallback: 'Georgia, serif',
    query: 'family=Cormorant+Garamond:ital,wght@1,500;1,600',
    italic: true,
  },
  {
    id: 'pinyon-script',
    name: 'Pinyon Script',
    family: "'Pinyon Script'",
    fallback: 'cursive',
    query: 'family=Pinyon+Script',
  },
  {
    id: 'playfair',
    name: 'Playfair Display',
    family: "'Playfair Display'",
    fallback: 'Georgia, serif',
    query: 'family=Playfair+Display:wght@400;600',
  },
  {
    id: 'great-vibes',
    name: 'Great Vibes',
    family: "'Great Vibes'",
    fallback: 'cursive',
    query: 'family=Great+Vibes',
  },
  {
    id: 'marcellus',
    name: 'Marcellus',
    family: "'Marcellus'",
    fallback: 'Georgia, serif',
    query: 'family=Marcellus',
  },
  {
    id: 'fraunces',
    name: 'Fraunces',
    family: "'Fraunces'",
    fallback: 'Georgia, serif',
    query: 'family=Fraunces:wght@400;600',
  },
  {
    id: 'inter-tight',
    name: 'Inter Tight',
    family: "'Inter Tight'",
    fallback: 'system-ui, sans-serif',
    query: 'family=Inter+Tight:wght@400;600',
  },
  {
    id: 'noto-serif-malayalam',
    name: 'Noto Serif Malayalam',
    family: "'Noto Serif Malayalam'",
    fallback: 'Georgia, serif',
    query: 'family=Noto+Serif+Malayalam:wght@400;600',
  },
] as const
export type LookFontId = (typeof LOOK_FONTS)[number]['id']
const FONT_IDS = LOOK_FONTS.map((f) => f.id) as [LookFontId, ...LookFontId[]]

/** "Fade up", "Words appear" and "Gentle float" (board StudioEditor); "None" is no animation. */
export const LOOK_ANIMS = ['fade-on-scroll', 'rise-by-word', 'float'] as const
export const LOOK_STRENGTHS = ['gentle', 'normal', 'bold'] as const

export const PART_ID = /^[a-z0-9-]{1,30}$/
const hex = z
  .string()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/, 'Use a hex colour like #C9A227.')
const px = (min: number, max: number) => z.number().int('Use whole pixels.').min(min).max(max)

export const LookPartSchema = z
  .object({
    bg: hex.optional(),
    ink: hex.optional(),
    accent: hex.optional(),
    line: hex.optional(),
    font: z.enum(FONT_IDS).optional(),
    size: px(12, 120).optional(),
    space: px(0, 80).optional(),
    align: z.enum(['left', 'center', 'right']).optional(),
    anim: z
      .object({
        preset: z.enum(LOOK_ANIMS),
        delay: z
          .number()
          .min(0)
          .max(3)
          .refine((d) => Math.abs(d * 10 - Math.round(d * 10)) < 1e-9, 'Use steps of 0.1 s.'),
        strength: z.enum(LOOK_STRENGTHS),
      })
      .strict()
      .optional(),
  })
  .strict()
export type LookPart = z.infer<typeof LookPartSchema>

export const LookSchema = z.object({
  v: z.literal(1),
  parts: z.record(
    z.string().regex(PART_ID, 'Part ids use small letters, numbers and hyphens.'),
    LookPartSchema,
  ),
})
export type Look = z.infer<typeof LookSchema>

const fontOf = (id: LookFontId) => LOOK_FONTS.find((f) => f.id === id)!

/** One rule per part, each declaration !important so the look wins over the design's own CSS. */
export function lookCss(look: Look, opts: { fonts: boolean }): string {
  const rules: string[] = []
  for (const [id, p] of Object.entries(look.parts)) {
    const d: string[] = []
    if (p.bg) d.push(`--bg:${p.bg}`, `background-color:${p.bg}`)
    if (p.ink) d.push(`--ink:${p.ink}`, `color:${p.ink}`)
    if (p.accent) d.push(`--accent:${p.accent}`)
    if (p.line) d.push(`--line:${p.line}`, `border-color:${p.line}`)
    if (p.font && opts.fonts) {
      const f = fontOf(p.font)
      d.push(`font-family:${f.family}, ${f.fallback}`)
      if ('italic' in f) d.push('font-style:italic')
    }
    // The size set is the size on a 390 px phone; narrower phones scale it down.
    if (p.size !== undefined) d.push(`font-size:min(${p.size}px,${Number((p.size / 3.9).toFixed(2))}vw)`)
    if (p.space !== undefined) d.push(`padding:${p.space}px`)
    if (p.align) d.push(`text-align:${p.align}`)
    if (d.length) rules.push(`[data-part="${id}"]{${d.map((x) => `${x} !important`).join(';')}}`)
  }
  return rules.join('\n')
}

/** The Google Fonts css2 `family=` spec for the fonts a look uses; '' when none. */
export function lookFontQuery(look: Look): string {
  const ids = [...new Set(Object.values(look.parts).flatMap((p) => (p.font ? [p.font] : [])))]
  return ids.map((id) => fontOf(id).query).join('&')
}

export function lookAnims(look: Look): { part: string; preset: string; delay: number; strength: string }[] {
  return Object.entries(look.parts).flatMap(([part, p]) =>
    p.anim ? [{ part, preset: p.anim.preset, delay: p.anim.delay, strength: p.anim.strength }] : [],
  )
}

/**
 * The design's look, or null. Lenient for pages: a broken look.json draws the design as it is, and parts the
 * design no longer lists are left out (the checker refuses both on upload).
 */
export function readLook(bundle: TemplateBundle): Look | null {
  const raw = bundle.files['look.json']
  if (!raw) return null
  let json: unknown
  try {
    json = JSON.parse(raw)
  } catch {
    return null
  }
  const parsed = LookSchema.safeParse(json)
  if (!parsed.success) return null
  const listed = new Set((bundle.manifest.parts ?? []).map((p) => p.id))
  return {
    v: 1,
    parts: Object.fromEntries(Object.entries(parsed.data.parts).filter(([id]) => listed.has(id))),
  }
}
