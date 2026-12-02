import { z } from 'zod'
import { SaveTheDateSchema, type EventContent, type SaveTheDate } from './schema'

/**
 * Page settings (build roadmap Part 5, board AccountSettings): what guests can do with photos, the
 * "Bigger text" button, "Let Google show my page" and the save-the-date. They change a live page at once,
 * without publishing other edits; the page password is set separately and stored hashed, never in content.
 */

const SAVE_THE_DATE_DEFAULTS: SaveTheDate = { on: false, scratch: true, photoStrip: true, countdown: true }

/** The page's save-the-date, with the defaults for pages made before it existed. */
export function saveTheDateOf(content: EventContent): SaveTheDate {
  return { ...SAVE_THE_DATE_DEFAULTS, ...content.saveTheDate }
}

export const PageSettingsSchema = z
  .object({
    allowDownload: z.boolean(),
    watermark: z.boolean(),
    easyMode: z.boolean(),
    indexable: z.boolean(),
    saveTheDate: SaveTheDateSchema,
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
    },
    ...(s.saveTheDate ? { saveTheDate: s.saveTheDate } : {}),
  }
}

/** A new page password, or null to remove it. Guests type it once per phone. */
export const PagePasswordSchema = z.object({
  password: z
    .string()
    .trim()
    .min(4, 'Use at least 4 letters or numbers.')
    .max(40, 'Use up to 40 letters or numbers.')
    .nullable(),
})
