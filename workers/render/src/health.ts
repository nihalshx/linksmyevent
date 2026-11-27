import { defaultContent, type EventContent } from '@linksmyevent/content'
import { escapeHtml, renderEventPage, type TemplateBundle } from '@linksmyevent/renderer'
import type { Env } from './env'

/**
 * Are event pages working? (phase 1 task 1.24). Builds a sample page the way a guest gets one: a
 * real design read from KV, rendered with sample content; and makes sure photos storage answers.
 * Runs every 10 minutes (index.ts) and at /__health?deep=1 for an outside uptime monitor.
 */

export const PAGES_CHECK_KEY = 'ops:pages'
export const HEALTH_CRON = '*/10 * * * *'

/** What the 10-minute check sends to Sentry. The name becomes the alert's title. */
export class PagesFailing extends Error {
  override name = 'EventPagesFailing'
  constructor(reason: string) {
    super(`Event pages are failing: ${reason}`)
  }
}

export interface PagesCheck {
  ok: boolean
  at: string
  ms: number
  error?: string
  /** When the current run of failures began. */
  failingSince?: string
}

const SAMPLE: EventContent = (() => {
  const c = defaultContent('wedding', { primary: 'Health', secondary: 'Check', mainDate: '2030-01-01' })
  c.functions = [
    {
      id: 'fn_healthcheck1',
      name: 'Wedding',
      startsAt: '2030-01-01T10:30:00+05:30',
      venueName: 'Sample Hall',
      rsvpEnabled: true,
    },
  ]
  return c
})()

// Which design to use, found once per isolate (KV lists are the scarcest free-plan operation).
let designKey: string | null = null

export async function checkPages(
  env: Env,
  loadBundle: (key: string) => Promise<TemplateBundle | null>,
  now = new Date(),
): Promise<PagesCheck> {
  const started = Date.now()
  try {
    designKey ??= (await env.KV.list({ prefix: 'tpl:', limit: 1 })).keys[0]?.name ?? null
    if (!designKey) throw new Error('No designs are in KV, so no page can be built.')
    const bundle = await loadBundle(designKey)
    if (!bundle) {
      designKey = null
      throw new Error('A design could not be read from KV.')
    }
    const html = renderEventPage({
      bundle,
      content: SAMPLE,
      runtime: {
        eventId: 'evt_healthcheck',
        pageUrl: 'https://health.linksmyevent.com/',
        rsvpUrl: '/_rsvp',
        showBadge: true,
        now,
        assetBase: '/_t/health',
        runtimeBase: '/_lme',
        icsBase: '/_ics/evt_healthcheck',
        reportUrl: '/_report?e=evt_healthcheck',
        mediaUrl: () => '/_m/health.webp',
      },
    })
    if (!html.includes(escapeHtml(SAMPLE.title)))
      throw new Error('The sample page was built without its title.')
    await env.MEDIA.head('health-check')
    return { ok: true, at: now.toISOString(), ms: Date.now() - started }
  } catch (error) {
    return {
      ok: false,
      at: now.toISOString(),
      ms: Date.now() - started,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Save the result for the admin Overview. KV writes are limited on the free plan, so a healthy
 * result is saved at most every 50 minutes; any change is saved at once.
 */
export async function recordPagesCheck(env: Env, check: PagesCheck): Promise<PagesCheck> {
  const previous = await env.KV.get<PagesCheck>(PAGES_CHECK_KEY, 'json')
  const record: PagesCheck = check.ok
    ? check
    : { ...check, failingSince: previous && !previous.ok ? (previous.failingSince ?? previous.at) : check.at }
  const stale = !previous || Date.parse(check.at) - Date.parse(previous.at) > 50 * 60_000
  if (!previous || previous.ok !== check.ok || !check.ok || stale) {
    await env.KV.put(PAGES_CHECK_KEY, JSON.stringify(record))
  }
  return record
}
