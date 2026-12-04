import { BUILD_DAYS } from '@linksmyevent/content'
import { createDb, getBuildForAdmin, isFlagOn, listBuilds, moveBuild } from '@linksmyevent/db'
import type { Context, Hono } from 'hono'
import type { AppEnv } from '../app'
import { accountLink, buildReadyEmail, type SendEmail } from '../email'
import { apiError } from '../errors'
import type { Audit } from './website'

/**
 * Built for you, our team's queue (spec 2026-12-03 section 8; board AdminBuilds): New, Building, With the
 * couple, Done. "Start building it" assigns the page to the person who tapped it; from then on only they can
 * open it in the account (builds/access.ts). The audit log records who did what, never the couple's details.
 */
type C = Context<AppEnv>
type BuildGuard = (action: 'builds.manage') => (c: C) => Response | null
type Row = NonNullable<Awaited<ReturnType<typeof getBuildForAdmin>>>

const DAY = 24 * 60 * 60 * 1000

export function registerAdminBuildRoutes(
  app: Hono<AppEnv>,
  { guard, audit, sendEmail }: { guard: BuildGuard; audit: Audit; sendEmail: SendEmail },
) {
  const view = (c: C, { askedBy, builderEmail, builderName, ...build }: Row) => ({
    id: build.id,
    eventId: build.eventId,
    status: build.status,
    details: build.details,
    changes: build.changes,
    askedBy,
    paid: Boolean(build.paidAt),
    assigned: build.assignedUserId ? { email: builderEmail, name: builderName } : null,
    mine: build.assignedUserId === c.get('user').id,
    createdAt: build.createdAt,
    due: new Date(new Date(build.createdAt).getTime() + BUILD_DAYS * DAY).toISOString(),
    // Where the builder works on it: the couple's page, in the account.
    pageUrl: `${accountLink(c.env, '/page')}?open=${build.eventId}`,
  })
  const answer = async (c: C, id: string) =>
    c.json({ build: view(c, (await getBuildForAdmin(createDb(c.env.DB), id))!) })
  const find = async (c: C) => {
    const denied = guard('builds.manage')(c)
    if (denied) return { denied }
    const db = createDb(c.env.DB)
    const row = await getBuildForAdmin(db, c.req.param('id') ?? '')
    return row && (row.paidAt || !(await paidOnly(db)))
      ? { row }
      : { denied: apiError(c, 404, 'not_found', 'No such request.') }
  }
  /** With payments on, a request reaches the queue once it is paid for (payments plan). Off: as before. */
  const paidOnly = (db: ReturnType<typeof createDb>) => isFlagOn(db, 'payments_on')
  const moved = (c: C) => apiError(c, 409, 'moved', 'This request has moved on. Reload the list.')

  app.get('/v1/admin/builds', async (c) => {
    const denied = guard('builds.manage')(c)
    if (denied) return denied
    const db = createDb(c.env.DB)
    const rows = await listBuilds(db)
    const paid = await paidOnly(db)
    return c.json({ builds: rows.filter((r) => r.paidAt || !paid).map((r) => view(c, r)) })
  })

  app.post('/v1/admin/builds/:id/start', async (c) => {
    const { row, denied } = await find(c)
    if (!row) return denied
    const ok = await moveBuild(createDb(c.env.DB), row.id, ['new'], 'building', c.get('user').id)
    if (!ok) return apiError(c, 409, 'taken', 'Someone is already building this page.')
    await audit(c, 'build.start', 'build', row.id, { event: row.eventId })
    return answer(c, row.id)
  })

  // Ready: the couple gets an email and checks the page. Only the person building it can say so.
  app.post('/v1/admin/builds/:id/ready', async (c) => {
    const { row, denied } = await find(c)
    if (!row) return denied
    if (row.assignedUserId !== c.get('user').id)
      return apiError(c, 403, 'not_yours', 'Only the person building this page can do this.')
    if (!(await moveBuild(createDb(c.env.DB), row.id, ['building'], 'with_couple'))) return moved(c)
    await audit(c, 'build.ready', 'build', row.id, { event: row.eventId })
    await sendEmail(
      c.env,
      buildReadyEmail(row.askedBy, {
        page: accountLink(c.env, '/page'),
        changes: accountLink(c.env, '/more/built-for-you'),
      }),
    ).catch(() => console.error('build_ready_email_failed', row.id))
    return answer(c, row.id)
  })

  // Done: the builder's access to the page ends. The builder, or a super admin, closes it.
  app.post('/v1/admin/builds/:id/done', async (c) => {
    const { row, denied } = await find(c)
    if (!row) return denied
    if (row.assignedUserId !== c.get('user').id && c.get('staff').role !== 'super_admin')
      return apiError(c, 403, 'not_yours', 'Only the person building this page can do this.')
    const ok = await moveBuild(createDb(c.env.DB), row.id, ['new', 'building', 'with_couple'], 'done')
    if (!ok) return moved(c)
    await audit(c, 'build.done', 'build', row.id, { event: row.eventId })
    return answer(c, row.id)
  })
}
