/**
 * One schedule for every timed job. A free Cloudflare account has 5 schedules in all, and staging and production
 * share one account, so the API asks for a single tick every 10 minutes and decides here what is due.
 */
export const TICK_CRON = '*/10 * * * *'

export type Job = 'domains' | 'summary' | 'billing' | 'backup'

/** The daily jobs and the 10-minute slot (UTC) each runs in. */
const DAILY: { job: Job; hour: number; minute: number }[] = [
  // 8 pm in India: the summary of replies, and Free's 30 days.
  { job: 'summary', hour: 14, minute: 30 },
  // 8:30 pm in India: plans that end soon or have ended, payments we were never told about, old albums.
  { job: 'billing', hour: 15, minute: 0 },
  // 1:50 am in India: the database backup and the clean-up of old downloads.
  { job: 'backup', hour: 20, minute: 20 },
]

/** The jobs due at the tick that was meant to run at `scheduledTime` (ms). Own domains are checked every tick. */
export function jobsDue(scheduledTime: number): Job[] {
  const at = new Date(scheduledTime)
  const slot = Math.floor(at.getUTCMinutes() / 10) * 10
  return [
    'domains',
    ...DAILY.filter((d) => d.hour === at.getUTCHours() && d.minute === slot).map((d) => d.job),
  ]
}
