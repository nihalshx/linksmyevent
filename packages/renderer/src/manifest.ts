import { OCCASIONS, PhotoSpotsSchema } from '@linksmyevent/content'
import { INTRO_PRESET_IDS, PRESET_IDS } from '@linksmyevent/motion/ids'
import { z } from 'zod'

/** template.json (docs/03-template-spec.md). */
const cssColor = z
  .string()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/, 'Use a hex colour like #C9A227.')

export const PaletteSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,40}$/),
  name: z.string().min(1).max(40),
  vars: z
    .record(z.string().regex(/^--[a-z0-9-]+$/, 'Palette variables start with -- (e.g. --bg).'), cssColor)
    .refine(
      (v) => '--bg' in v && '--ink' in v && '--accent' in v,
      'Every palette needs --bg, --ink and --accent.',
    ),
})
export type Palette = z.infer<typeof PaletteSchema>

/**
 * A font choice a design offers besides "As designed" (Part 5, board LookPicker): Google Fonts to load
 * and the two variables the design reads, var(--font-display, …) and var(--font-body, …).
 */
export const FontChoiceSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,40}$/),
  name: z.string().min(1).max(40),
  hint: z.string().max(80).default(''),
  query: z.string().regex(/^[A-Za-z0-9+:,;@.&=]{1,300}$/),
  vars: z.record(
    z.enum(['--font-display', '--font-body']),
    z.string().regex(/^[A-Za-z0-9 ,'"-]{1,120}$/, 'Use font names, commas and quotes only.'),
  ),
})
export type FontChoice = z.infer<typeof FontChoiceSchema>

/** A part of the design the studio can change (build roadmap Part 8): marked data-part="<id>" in its files. */
export const PartSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,30}$/, 'Part ids use small letters, numbers and hyphens.'),
  name: z.string().min(1).max(40),
})
export type Part = z.infer<typeof PartSchema>

export const DESIGN_OPTIONS = ['liveMap', 'dressColours'] as const
export type DesignOption = (typeof DESIGN_OPTIONS)[number]

export const TemplateManifestSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{2,40}$/, 'Template ids use small letters, numbers and hyphens.'),
  name: z.string().min(1).max(40),
  version: z.string().regex(/^\d+\.\d+\.\d+$/, 'Version must look like 1.0.0.'),
  occasions: z.array(z.enum(OCCASIONS)).min(1),
  tier: z.enum(['free', 'premium']),
  tags: z.array(z.string().max(30)).max(12).default([]),
  palettes: z.array(PaletteSchema).min(1, 'Add at least one palette.'),
  fonts: z
    .array(z.string().regex(/^[A-Za-z0-9 ]{2,40}$/))
    .max(3)
    .default([]),
  /** Google Fonts css2 family spec, e.g. "Cormorant+Garamond:ital,wght@1,500". Optional; defaults from `fonts`. */
  fontQuery: z
    .string()
    .regex(/^[A-Za-z0-9+:,;@.&=]*$/)
    .optional(),
  /** Up to three font choices besides "As designed". */
  fontChoices: z.array(FontChoiceSchema).max(3).default([]),
  /** How many photos the design shows. Designs stored before this read as DEFAULT_PHOTO_SPOTS (Part 8d). */
  photoSpots: PhotoSpotsSchema.optional(),
  animations: z.array(z.enum(PRESET_IDS)).default([]),
  introAnimations: z.array(z.union([z.enum(INTRO_PRESET_IDS), z.literal('none')])).default(['none']),
  editable: z
    .object({ palette: z.boolean(), introAnimation: z.boolean() })
    .default({ palette: true, introAnimation: true }),
  /**
   * The switches this design offers the couple in the account (owner, 26 Dec 2026): `liveMap` shows a live Google
   * map of each venue where the design draws its own map or none; `dressColours` lets them hide the design's
   * fixed dress-colour dots. The page reads content.settings.liveMap and content.settings.dressColours.
   */
  options: z.array(z.enum(DESIGN_OPTIONS)).max(DESIGN_OPTIONS.length).default([]),
  /** Parts the studio's visual editor can change (look.json). */
  parts: z
    .array(PartSchema)
    .max(24)
    .default([])
    .refine((parts) => new Set(parts.map((p) => p.id)).size === parts.length, 'Each part id is used once.'),
})
export type TemplateManifest = z.infer<typeof TemplateManifestSchema>

export const REQUIRED_FILES = [
  'template.json',
  'layout.liquid',
  'sections/cover.liquid',
  'sections/countdown.liquid',
  'sections/story.liquid',
  'sections/functions.liquid',
  'sections/rsvp.liquid',
  'sections/album.liquid',
  'sections/livestream.liquid',
  'sections/links.liquid',
  'sections/faq.liquid',
  'sections/footer.liquid',
  'styles.css',
] as const

/**
 * A template package as stored in KV (`tpl:<id>@<version>`): the manifest, every text file,
 * and small binary assets as base64. A film is too big for that: it is kept in file storage and the bundle
 * only says where (`stored`, with an empty `base64`); see stored.ts.
 */
export interface TemplateAsset {
  mime: string
  base64: string
  stored?: { key: string; size: number }
}
export interface TemplateBundle {
  manifest: TemplateManifest
  files: Record<string, string>
  assets: Record<string, TemplateAsset>
}
