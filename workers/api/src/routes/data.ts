import {
  exportFiles,
  countRecentExports,
  createDb,
  createExport,
  exportPage,
  getExport,
  latestExport,
  getEventForUser,
} from '@linksmyevent/db'
import type { schema } from '@linksmyevent/db'
import type { Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../app'
import { deleteAccount, StaffAccountError } from '../data/delete'
import type { SendEmail } from '../email'
import { apiError } from '../errors'

/**
 * Your data (build roadmap Part 7, board YourData): ask for a download of everything, see how it's going, and
 * download it behind sign-in. One at a time, three a day; each is kept 7 days.
 */
export const HOUR = 60 * 60 * 1000
export const DAY = 24 * HOUR
/** A job still "preparing" after an hour has died (the queue gave up): it shows as failed. */
export const STALE = HOUR
export const PER_DAY = 3

type Row = typeof schema.dataExports.$inferSelect
export type ExportStatusView = 'preparing' | 'ready' | 'failed' | 'expired'

/** An album is several large ZIP files, made one after another: it gets longer before it counts as stuck. */
export const staleAfter = (kind: Row['kind']) => (kind === 'album' ? 6 * HOUR : STALE)

export function exportView(row: Row, now: Date) {
  const status: ExportStatusView =
    row.status === 'preparing' && now.getTime() - row.createdAt.getTime() > staleAfter(row.kind)
      ? 'failed'
      : row.status === 'ready' && (!row.r2Key || (row.expiresAt && row.expiresAt <= now))
        ? 'expired'
        : row.status
  return {
    id: row.id,
    status,
    createdAt: row.createdAt.toISOString(),
    readyAt: row.readyAt?.toISOString() ?? null,
    expiresAt: row.expiresAt?.toISOString() ?? null,
  }
}

/** The person types the word, so a stray tap never deletes an account. */
const DeleteSchema = z.object({ confirm: z.string().trim().toLowerCase().pipe(z.literal('delete')) })

export function registerDataRoutes(
  app: Hono<AppEnv>,
  deps: { fetch: typeof fetch; sendEmail: SendEmail; billingFetch?: typeof fetch },
) {
  app.post('/v1/me/exports', async (c) => {
    const db = createDb(c.env.DB)
    const user = c.get('user')
    const now = new Date()
    const latest = await latestExport(db, user.id)
    if (latest && exportView(latest, now).status === 'preparing')
      return c.json({ export: exportView(latest, now) }, 202)
    const count = await countRecentExports(
      db,
      user.id,
      new Date(now.getTime() - DAY),
      new Date(now.getTime() - STALE),
    )
    if (count >= PER_DAY)
      return apiError(c, 429, 'too_many', 'You can prepare 3 downloads a day. Please try again tomorrow.')
    if (!c.env.EXPORTS) return apiError(c, 503, 'unavailable', 'Downloads aren’t switched on here yet.')
    const row = await createExport(db, user.id)
    await c.env.EXPORTS.send({ exportId: row.id })
    return c.json({ export: exportView(row, now) }, 202)
  })

  app.get('/v1/me/exports', async (c) => {
    const row = await latestExport(createDb(c.env.DB), c.get('user').id)
    return c.json({ export: row ? exportView(row, new Date()) : null })
  })

  app.get('/v1/me/exports/:id/download', async (c) => {
    const row = await getExport(createDb(c.env.DB), c.req.param('id'))
    // Someone else's download is "not found", never "not yours".
    if (!row || row.userId !== c.get('user').id)
      return apiError(c, 404, 'not_found', 'We could not find that download.')
    const status = exportView(row, new Date()).status
    if (status === 'expired')
      return apiError(c, 410, 'expired', 'This download has expired. Prepare a new one.')
    if (status !== 'ready') return apiError(c, 409, 'not_ready', 'This download isn’t ready yet.')
    // A page's photos: only while this person can still change the page (a removed helper can't download).
    if (
      row.kind !== 'everything' &&
      !(row.eventId && (await getEventForUser(createDb(c.env.DB), row.eventId, row.userId, 'editor')))
    )
      return apiError(c, 404, 'not_found', 'We could not find that download.')
    // An album is several ZIP files: ?part=2.
    const part = Number(c.req.query('part') ?? 1)
    const files = exportFiles({ ...row, r2Key: row.r2Key! })
    if (!Number.isInteger(part) || part < 1 || part > files.length)
      return apiError(c, 404, 'not_found', 'We could not find that download.')
    const file = await c.env.MEDIA.get(files[part - 1]!)
    if (!file) return apiError(c, 410, 'expired', 'This download has expired. Prepare a new one.')
    // A photos download is named after the page: anu-rahul-photos.zip.
    const page =
      row.kind !== 'everything' && row.eventId ? await exportPage(createDb(c.env.DB), row.eventId) : null
    const name = !page
      ? 'linksmyevent-data.zip'
      : row.kind === 'photos'
        ? `${page.slug}-photos.zip`
        : files.length > 1
          ? `${page.slug}-album-${part}-of-${files.length}.zip`
          : `${page.slug}-album.zip`
    return new Response(file.body, {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${name}"`,
        'Content-Length': String(file.size),
        'Cache-Control': 'private, no-store',
      },
    })
  })

  app.post('/v1/me/delete', async (c) => {
    const parsed = DeleteSchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success) return apiError(c, 400, 'invalid', 'Please type delete to confirm.')
    try {
      const counts = await deleteAccount(c.env, deps, c.get('user').id)
      return c.json({ ok: true, counts })
    } catch (error) {
      if (error instanceof StaffAccountError)
        return apiError(c, 409, 'staff', 'Staff accounts are removed by the super admin. Please ask them.')
      console.error('account_delete_failed', error instanceof Error ? error.name : 'unknown')
      return apiError(c, 502, 'delete_failed', 'We couldn’t finish deleting your account. Please try again.')
    }
  })
}
