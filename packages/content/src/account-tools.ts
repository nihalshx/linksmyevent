import { z } from 'zod'
import { DEFAULT_LOOK, defaultTitle } from './defaults'
import { newId } from './ids'
import { musicOf, saveTheDateOf, thankYouOf, wishesOn, type PageSettings } from './page-settings'
import { photoAlbumOf } from './photo-album'
import { OCCASIONS, type EventContent, type Occasion } from './schema'

/**
 * Account tools (build roadmap Part 8, plan 2026-12-02-account-tools): what a page's settings are (so going back
 * to an old version keeps today's settings), a copy of a page for the next celebration, and the plain-words
 * summary of what changed between two publishes.
 */

/** Every page setting a content has now (the page password lives outside content). */
export function pageSettingsOf(c: EventContent): Required<PageSettings> {
  return {
    allowDownload: c.album.allowDownload,
    watermark: c.album.watermark,
    easyMode: c.settings.easyMode,
    indexable: c.settings.indexable ?? false,
    saveTheDate: saveTheDateOf(c),
    thankYou: thankYouOf(c),
    music: musicOf(c),
    wishes: wishesOn(c),
    photoAlbum: photoAlbumOf(c),
  }
}

/**
 * A copy for a new page: the same words and functions (with new ids), for another occasion. A copy starts
 * plain: no save-the-date, no thank-you page, no photo album, and not the couple's own song (it belongs to the old page).
 */
export function copyContent(
  c: EventContent,
  opts: { occasion: Occasion; keepDesign: boolean; photos: boolean },
): EventContent {
  const copy = structuredClone(c)
  copy.occasion = opts.occasion
  copy.title = defaultTitle(opts.occasion, c.people.primary, c.people.secondary)
  copy.functions = copy.functions.map((f) => ({ ...f, id: newId('fn') }))
  delete copy.saveTheDate
  delete copy.thankYou
  delete copy.photoAlbum
  if (musicOf(c).song?.kind !== 'library') delete copy.music
  if (!opts.keepDesign) copy.look = { ...DEFAULT_LOOK[opts.occasion] }
  if (!opts.photos) {
    copy.album = { ...copy.album, photos: [] }
    delete copy.cover.photo
    if (copy.story) delete copy.story.photo
  }
  return copy
}

/** "14 February 2027" for a YYYY-MM-DD day. */
export const dayWords = (date: string) =>
  new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`))
const timeWords = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone })
    .format(new Date(iso))
    .toLowerCase()
const photoCount = (c: EventContent) => c.album.photos.length

/** What changed between two publishes, in plain words: at most two things, then "and more". */
export function describeChanges(
  prev: EventContent | null,
  next: EventContent,
  opts: { designName?: string } = {},
): string {
  if (!prev) return 'Made the page live'
  const said: string[] = []
  if (prev.look.templateId !== next.look.templateId)
    said.push(`Changed the design to ${opts.designName ?? 'a new design'}`)
  else if (prev.look.palette !== next.look.palette) said.push('Changed the colours')
  if (prev.mainDate !== next.mainDate) said.push(`Changed the date to ${dayWords(next.mainDate)}`)
  if (prev.people.primary !== next.people.primary || prev.people.secondary !== next.people.secondary)
    said.push('Changed the names')
  const before = new Map(prev.functions.map((f) => [f.id, f]))
  const after = new Set(next.functions.map((f) => f.id))
  for (const f of next.functions) {
    const old = before.get(f.id)
    if (!old) said.push(`Added the ${f.name}`)
    else if (old.startsAt !== f.startsAt)
      said.push(`Changed the ${f.name} time to ${timeWords(f.startsAt, next.timeZone)}`)
    else if (old.venueName !== f.venueName) said.push(`Changed the ${f.name} place to ${f.venueName}`)
  }
  for (const f of prev.functions) if (!after.has(f.id)) said.push(`Removed the ${f.name}`)
  const photos = photoCount(next) - photoCount(prev)
  if (photos > 0) said.push(photos === 1 ? 'Added a photo' : `Added ${photos} photos`)
  if (photos < 0) said.push(photos === -1 ? 'Removed a photo' : `Removed ${-photos} photos`)
  if ((prev.story?.text ?? '') !== (next.story?.text ?? '')) said.push('Changed your story')
  if (JSON.stringify(prev.faq ?? []) !== JSON.stringify(next.faq ?? [])) said.push('Changed the questions')
  const parts = (c: EventContent) => c.sections.map((s) => `${s.type}:${s.enabled}`).join(',')
  if (parts(prev) !== parts(next)) said.push('Changed which parts show, and their order')
  if (!said.length) return 'Published changes'
  return said.slice(0, 2).join(' · ') + (said.length > 2 ? ' and more' : '')
}

export const REPLY_EMAIL_MODES = ['every', 'daily', 'off'] as const
export type ReplyEmailMode = (typeof REPLY_EMAIL_MODES)[number]

/** "Emails about replies" (board ReplyEmails): how often, and which helpers also get them. */
export const ReplyEmailsSchema = z.object({
  mode: z.enum(REPLY_EMAIL_MODES, { error: 'Please choose how often.' }),
  alsoTo: z.array(z.string().min(1).max(64)).max(10).default([]),
})
export type ReplyEmails = z.infer<typeof ReplyEmailsSchema>

/** "Make a copy" (board CopyPage). Replies never copy. */
export const CopyPageSchema = z.object({
  occasion: z.enum(OCCASIONS, { error: 'Please choose what the new page is for.' }),
  design: z.boolean(),
  guests: z.boolean(),
  photos: z.boolean(),
})
export type CopyPage = z.infer<typeof CopyPageSchema>
