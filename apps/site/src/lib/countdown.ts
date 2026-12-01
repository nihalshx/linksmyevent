import type { countdown } from '@linksmyevent/content/countdown'

/** "3d 14:22:09": the offer bar's countdown (build roadmap Part 3). Kept apart so the browser script stays small. */
export function countdownText(parts: NonNullable<ReturnType<typeof countdown>>) {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${parts.days}d ${two(parts.hours)}:${two(parts.minutes)}:${two(parts.seconds)}`
}
