/**
 * The offer countdown. Its own module, with no zod, so the website's offer bar script stays small
 * (`@linksmyevent/content/countdown`).
 */

/** Days, hours, minutes and seconds left until `endIso`; null once it has passed (the offer countdown). */
export function countdown(
  endIso: string,
  now: Date,
): { days: number; hours: number; minutes: number; seconds: number } | null {
  const left = Math.floor((Date.parse(endIso) - now.getTime()) / 1000)
  if (!(left > 0)) return null
  return {
    days: Math.floor(left / 86_400),
    hours: Math.floor((left % 86_400) / 3600),
    minutes: Math.floor((left % 3600) / 60),
    seconds: left % 60,
  }
}
