import { z } from 'zod'
import { OPEN_OCCASIONS } from './schema'

/**
 * Built for you (spec 2026-12-03 section 8; boards BuiltForYou, AdminBuilds): a couple sends their details and
 * our own team builds the page inside the couple's account. This is what they send. Photos are added to the
 * page itself, so they follow the design's photo spots like any other photo.
 */
export const BUILD_STATUSES = ['new', 'building', 'with_couple', 'done'] as const
export type BuildStatus = (typeof BUILD_STATUSES)[number]

/** "Usually within 2 days": the date the team's queue shows as due. */
export const BUILD_DAYS = 2

export const BuildRequestSchema = z.object({
  occasion: z.enum(OPEN_OCCASIONS, { error: 'Please choose what you are celebrating.' }),
  primary: z.string({ error: 'Please add a name.' }).trim().min(1, 'Please add a name.').max(80),
  secondary: z.string().trim().max(80).optional(),
  date: z.iso.date({ error: 'Please pick the date.' }),
  functions: z
    .string({ error: 'Please tell us your functions, with dates, times and places.' })
    .trim()
    .min(1, 'Please tell us your functions, with dates, times and places.')
    .max(2000, 'Please keep this under 2,000 letters.'),
  about: z.string().trim().max(1000, 'Please keep this under 1,000 letters.').optional(),
  /** A design's id, or "choose": our team picks one that suits the occasion. */
  design: z
    .union([z.literal('choose'), z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/, 'Please pick a design.')])
    .default('choose'),
})
export type BuildRequest = z.infer<typeof BuildRequestSchema>

/** A note from the couple while they check the page: what to change. */
export const BuildChangeSchema = z.object({
  text: z
    .string({ error: 'Please write what to change.' })
    .trim()
    .min(1, 'Please write what to change.')
    .max(1000, 'Please keep this under 1,000 letters.'),
})
export interface BuildChange {
  at: string
  text: string
}
