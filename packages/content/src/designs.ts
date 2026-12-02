/**
 * A design's New badge (build roadmap Part 7, board AdminDesigns): admin sets its last day (YYYY-MM-DD). It is New
 * until the end of that day in India.
 */
export function isNewDesign(newUntil: string | null | undefined, today: string): boolean {
  return Boolean(newUntil) && newUntil! >= today
}

/** Today's date in India (UTC+5:30), YYYY-MM-DD. */
export const todayInIndia = (now = new Date()) =>
  new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10)

export const DAY_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
