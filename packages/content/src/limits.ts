/**
 * Plan limits that more than one part of the product needs to know. The server enforces them (golden rule 3);
 * the website and the account only show them. Part 9 moves every limit here.
 */

/** Replies a Free page takes (owner, 3 Dec 2026; it was 100). Changing an existing reply always works. */
export const FREE_REPLY_LIMIT = 50

/** Days a Free page is open to guests, counted from the day the account's first page went live (owner, 3 Dec 2026). */
export const FREE_OPEN_DAYS = 30

const DAY_MS = 24 * 60 * 60 * 1000

/** When a Free page stops being open to guests: 30 days after the count started. */
export function freeUntil(startedAt: string | Date): string {
  return new Date(new Date(startedAt).getTime() + FREE_OPEN_DAYS * DAY_MS).toISOString()
}

/** Whole days left until then; part of a day counts as a day, and it is never less than none. */
export function freeDaysLeft(until: string, now: Date = new Date()): number {
  return Math.max(0, Math.ceil((new Date(until).getTime() - now.getTime()) / DAY_MS))
}

/** The Pro photo album (owner, 3 Dec 2026): 10 GB per page, counting everything stored for it. */
export const ALBUM_BYTES = 10 * 1024 ** 3
/** No album holds more photos than this, whatever their size. */
export const ALBUM_MAX_PHOTOS = 5000
/** One full-size photo. */
export const ALBUM_MAX_FILE = 30 * 1024 * 1024
/** A download is cut into ZIP files no larger than this, so each one can be made and opened anywhere. */
export const ALBUM_ZIP_PHOTOS = 300
export const ALBUM_ZIP_BYTES = 1024 ** 3
