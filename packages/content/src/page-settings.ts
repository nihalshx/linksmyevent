import { z } from 'zod'
import {
  MusicSchema,
  SaveTheDateSchema,
  ThankYouSchema,
  type EventContent,
  type Music,
  type SaveTheDate,
  type ThankYou,
} from './schema'

/**
 * Page settings (build roadmap Part 5, board AccountSettings): what guests can do with photos, the
 * "Bigger text" button, "Let Google show my page", the save-the-date, and (Part 8) the thank-you page, the
 * song and wishes. They change a live page at once, without publishing other edits; the page password is set
 * separately and stored hashed, never in content.
 */

const SAVE_THE_DATE_DEFAULTS: SaveTheDate = { on: false, scratch: true, photoStrip: true, countdown: true }

/** The page's save-the-date, with the defaults for pages made before it existed. */
export function saveTheDateOf(content: EventContent): SaveTheDate {
  return { ...SAVE_THE_DATE_DEFAULTS, ...content.saveTheDate }
}

/** The thank-you page (off for pages made before Part 8). */
export function thankYouOf(content: EventContent): ThankYou {
  return { on: content.thankYou?.on ?? false }
}

/** The page's song (none for pages made before Part 8). */
export function musicOf(content: EventContent): Music {
  const m = content.music
  return m?.song ? { on: m.on, song: m.song } : { on: m?.on ?? false }
}

/** Whether guests can leave a wish: on unless the couple turned it off. */
export function wishesOn(content: EventContent): boolean {
  return content.settings.wishes !== false
}

/** Whether the couple left the Linksmyevent badge on: on unless a Plus couple turned it off. */
export function badgeOn(content: EventContent): boolean {
  return content.settings.badge !== false
}

/** Whether the page shows a live Google map of each venue: only when the couple turned it on. */
export function liveMapOn(content: EventContent): boolean {
  return content.settings.liveMap === true
}

/** Whether the design's dress-colour dots show: on unless the couple hid them. */
export function dressColoursOn(content: EventContent): boolean {
  return content.settings.dressColours !== false
}

export const PageSettingsSchema = z
  .object({
    allowDownload: z.boolean(),
    watermark: z.boolean(),
    easyMode: z.boolean(),
    indexable: z.boolean(),
    saveTheDate: SaveTheDateSchema,
    thankYou: ThankYouSchema,
    music: MusicSchema,
    wishes: z.boolean(),
    badge: z.boolean(),
  })
  .partial()
  .strict()
export type PageSettings = z.infer<typeof PageSettingsSchema>

/** The content with these settings applied; everything else is left as it was. */
export function applyPageSettings(content: EventContent, s: PageSettings): EventContent {
  return {
    ...content,
    album: {
      ...content.album,
      ...(s.allowDownload !== undefined ? { allowDownload: s.allowDownload } : {}),
      ...(s.watermark !== undefined ? { watermark: s.watermark } : {}),
    },
    settings: {
      ...content.settings,
      ...(s.easyMode !== undefined ? { easyMode: s.easyMode } : {}),
      ...(s.indexable !== undefined ? { indexable: s.indexable } : {}),
      ...(s.wishes !== undefined ? { wishes: s.wishes } : {}),
      ...(s.badge !== undefined ? { badge: s.badge } : {}),
    },
    ...(s.saveTheDate ? { saveTheDate: s.saveTheDate } : {}),
    ...(s.thankYou ? { thankYou: s.thankYou } : {}),
    ...(s.music ? { music: s.music } : {}),
  }
}

/** A new page password, or null to remove it. Guests type it once per phone. */
export const PagePasswordSchema = z.object({
  password: z
    .string()
    .trim()
    .min(6, 'Use at least 6 letters or numbers.')
    .max(40, 'Use up to 40 letters or numbers.')
    .nullable(),
})
