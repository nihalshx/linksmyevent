import { createDb, getEventForUser, guestsWithReplies } from '@linksmyevent/db'
import * as Sentry from '@sentry/cloudflare'
import type { Hono } from 'hono'
import type { AppEnv } from '../app'
import { apiError } from '../errors'

/**
 * Page stats (build roadmap Part 5, board PageStats). Visits come from Workers Analytics Engine, which the
 * page server writes to (workers/render/src/visits.ts), read through its SQL API with an account token.
 * The reply rate comes from the couple's own guest list. Without the token (local, or before the owner
 * adds it) the visit counts say they are not switched on and the reply rate still shows.
 */
const DAYS = { '7': 7, '14': 14, all: 90 } as const

/** The two queries for one page. The event id and dataset are checked, as the SQL API takes no parameters. */
export function statsSql(dataset: string, eventId: string, days: number) {
  if (!/^[a-z_]{1,40}$/.test(dataset)) throw new Error('bad dataset')
  if (!/^evt_[A-Za-z0-9]{6,40}$/.test(eventId)) throw new Error('bad event id')
  const where = `WHERE index1 = '${eventId}' AND timestamp > NOW() - INTERVAL '${Math.floor(days)}' DAY`
  return {
    perDay: `SELECT toStartOfDay(timestamp) AS day, SUM(_sample_interval) AS visits, COUNT(DISTINCT blob2) AS people FROM ${dataset} ${where} GROUP BY day ORDER BY day FORMAT JSON`,
    sources: `SELECT blob1 AS source, SUM(_sample_interval) AS visits FROM ${dataset} ${where} GROUP BY source ORDER BY visits DESC FORMAT JSON`,
  }
}

type Row = Record<string, string | number>

export function registerStatsRoutes(
  app: Hono<AppEnv>,
  { statsFetch = fetch }: { statsFetch?: typeof fetch },
) {
  app.get('/v1/events/:id/stats', async (c) => {
    const db = createDb(c.env.DB)
    const row = await getEventForUser(db, c.req.param('id'), c.get('user').id, 'viewer')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const eventId = row.event.id
    const { guests, fromPage } = await guestsWithReplies(db, eventId)
    // fromPage: replies from people who are not on the guest list (one link for everyone).
    const replied = {
      replied: guests.filter((g) => g.status !== 'waiting').length,
      invited: guests.length,
      fromPage: fromPage.length,
    }
    const days = DAYS[(c.req.query('days') ?? '7') as keyof typeof DAYS] ?? 7
    const empty = { available: false, visits: 0, people: 0, replied, perDay: [], sources: [] }
    const { CF_ACCOUNT_ID: account, CF_ANALYTICS_TOKEN: token } = c.env
    if (!account || !token) return c.json(empty, 200, { 'Cache-Control': 'no-store' })

    const sql = statsSql(c.env.VISITS_DATASET ?? 'lme_visits', eventId, days)
    const ask = async (query: string): Promise<Row[]> => {
      const res = await statsFetch(
        `https://api.cloudflare.com/client/v4/accounts/${account}/analytics_engine/sql`,
        { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: query },
      )
      if (!res.ok) throw new Error(`analytics_engine_${res.status}`)
      return ((await res.json()) as { data?: Row[] }).data ?? []
    }
    try {
      const [perDay, sources] = await Promise.all([ask(sql.perDay), ask(sql.sources)])
      const days = perDay.map((r) => ({
        day: String(r.day).slice(0, 10),
        visits: Number(r.visits) || 0,
        people: Number(r.people) || 0,
      }))
      return c.json(
        {
          available: true,
          visits: days.reduce((n, d) => n + d.visits, 0),
          // The visitor hash changes every day, so people are counted per day and added up.
          people: days.reduce((n, d) => n + d.people, 0),
          replied,
          perDay: days.map(({ day, visits }) => ({ day, visits })),
          sources: sources.map((r) => ({ source: String(r.source), visits: Number(r.visits) || 0 })),
        },
        200,
        { 'Cache-Control': 'no-store' },
      )
    } catch (error) {
      Sentry.captureException(error)
      console.error('stats_failed', eventId)
      return c.json(empty, 200, { 'Cache-Control': 'no-store' })
    }
  })
}
