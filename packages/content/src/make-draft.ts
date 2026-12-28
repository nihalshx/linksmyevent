import { z } from 'zod'
import { defaultContent } from './defaults'
import { newId } from './ids'
import { isGoogleMapsUrl } from './maps'
import {
  MARRIED_AFTER_MESSAGE,
  MarriedYearSchema,
  OPEN_OCCASIONS,
  marriedAfter,
  type EventContent,
} from './schema'
import { SLUG_MAX } from './slug'
import { toIso } from './time'

/**
 * Try first (build roadmap Part 4): the small page a visitor makes at /account/make before they have an
 * account. The browser keeps it; the API renders it for the preview and turns it into a real page after
 * sign-in. Narrow on purpose: names (and an anniversary's married year), the main day, function names and
 * the design; then the extras (owner, 28 Dec 2026): a line under the names, a song from our library, and the
 * link name they would like.
 */
export const MAKE_FUNCTION_LIMIT = 12

const name = (max: number, message: string) => z.string({ error: message }).trim().min(1, message).max(max)

const MakeDraftFields = z.object({
  occasion: z.enum(OPEN_OCCASIONS, { error: 'Please choose what you are celebrating.' }),
  primary: name(80, 'Please add a name.'),
  secondary: z.string().trim().max(80).optional(),
  /** Anniversaries: "Which year did you marry?" (the page counts the years together). */
  marriedYear: MarriedYearSchema.optional(),
  date: z.iso.date({ error: 'Please pick the date.' }),
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Please pick the time.')
    .optional(),
  place: z.string().trim().max(120).optional(),
  mapsUrl: z
    .string()
    .trim()
    .refine(isGoogleMapsUrl, 'Please paste a Google Maps link (open the place in Google Maps and tap Share).')
    .optional(),
  functions: z
    .array(name(60, 'Please add a name for this function.'))
    .max(MAKE_FUNCTION_LIMIT, `Up to ${MAKE_FUNCTION_LIMIT} functions for now; add more later.`),
  look: z.object({
    templateId: z.string().regex(/^[a-z0-9-]{2,40}$/, 'Unknown design.'),
    palette: z.string().regex(/^[a-z0-9-]{1,40}$/, 'Unknown colour choice.'),
  }),
  /** The line under the names on the cover. */
  tagline: z.string().trim().max(160, 'Please keep this line under 160 letters.').optional(),
  /** A song from our library for "Play our song" (their own song is uploaded later, in the account). */
  song: z
    .object({
      id: z.string().regex(/^med_[A-Za-z0-9_-]{8,40}$/, 'Please choose the song again.'),
      title: z.string().trim().min(1).max(60),
    })
    .optional(),
  /** The link name they would like. Not part of the page: the API gives it when it is free. */
  slug: z.string().trim().max(SLUG_MAX).optional(),
})

/** The same rule as the page itself (EventContentSchema): they can't have married after the celebration. */
const marriedBeforeTheDay = (d: { marriedYear?: number | undefined; date: string }, ctx: z.RefinementCtx) => {
  if (marriedAfter(d.marriedYear, d.date))
    ctx.addIssue({ code: 'custom', path: ['marriedYear'], message: MARRIED_AFTER_MESSAGE })
}

export const MakeDraftSchema = MakeDraftFields.superRefine(marriedBeforeTheDay)
export type MakeDraft = z.infer<typeof MakeDraftSchema>

/** What "Make my page live" needs: at least one function, and the main day's time and place. */
export const ReadyDraftSchema = MakeDraftFields.extend({
  functions: MakeDraftFields.shape.functions.min(1, 'Pick at least one function.'),
  time: z
    .string({ error: 'Please pick the time.' })
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Please pick the time.'),
  place: name(120, 'Please add the place.'),
}).superRefine(marriedBeforeTheDay)

/**
 * The page a draft becomes. Every function starts on the main day's time and place; the couple gives each
 * its own later ("Add times and places for each one later", board MakePage). A preview without a time or
 * place yet shows 10:00 and "Venue to follow".
 */
export function draftToContent(draft: MakeDraft): EventContent {
  const content = defaultContent(draft.occasion, {
    primary: draft.primary,
    secondary: draft.secondary,
    // Only an anniversary page shows it (and can change it later).
    marriedYear: draft.occasion === 'anniversary' ? draft.marriedYear : undefined,
    mainDate: draft.date,
  })
  content.functions = draft.functions.map((fnName) => ({
    id: newId('fn'),
    name: fnName.trim(),
    startsAt: toIso(draft.date, draft.time ?? '10:00', content.timeZone),
    venueName: draft.place?.trim() || 'Venue to follow',
    ...(draft.mapsUrl ? { mapsUrl: draft.mapsUrl } : {}),
    rsvpEnabled: true,
  }))
  content.look = { ...content.look, templateId: draft.look.templateId, palette: draft.look.palette }
  if (draft.tagline) content.cover = { ...content.cover, tagline: draft.tagline }
  if (draft.song) content.music = { on: true, song: { kind: 'library', ...draft.song } }
  return content
}
