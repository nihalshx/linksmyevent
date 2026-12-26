import { BUILD_ROLES } from '../builds/access'
import { DAY_PATTERN, isPageRule, OCCASIONS, PAGE_RULES, type EventContent } from '@linksmyevent/content'
import {
  ACCOUNT_PLANS,
  REPORT_REASONS,
  type AccountPlan,
  closeReports,
  claimCodeTry,
  clearCodeTries,
  createDb,
  eventMedia,
  feedbackRatings,
  getReport,
  ensurePersonalWorkspace,
  getEventAdmin,
  getEventRow,
  getStaffRow,
  getTemplateBySlug,
  getUser,
  getUserByEmail,
  guestCount,
  listAllTemplates,
  listAudit,
  listFeedback,
  listReports,
  moveEvent,
  moneyStats,
  overviewExtras,
  overviewStats,
  reportsForEvent,
  rsvpSummary,
  searchEvents,
  searchUsers,
  setEventStatus,
  setFeedbackStatus,
  setMediaLocation,
  setStaffLastStep,
  setStaffTotp,
  setSuspended,
  setTemplateStatus,
  setTemplateNewUntil,
  setTemplateTier,
  userEvents,
  writeAudit,
  type DB,
  saveDesignVersion,
  addPageVersion,
  countLivePagesOnOtherVersion,
  livePagesOnOtherVersion,
  updateTemplateDetails,
  pageOfWorkspace,
} from '@linksmyevent/db'
import {
  kvKeys,
  removeSnapshot,
  writeSnapshot,
  type PublishedSnapshot,
  splitStored,
} from '@linksmyevent/renderer'
import { checkUpload, uploadProblem } from '@linksmyevent/template-kit/server'
import type { Context, Hono } from 'hono'
import type { AppEnv, StaffContext } from '../app'
import type { Env } from '../env'
import { apiError } from '../errors'
import { signPreview } from '../signed'
import { accessTestDoor, verifyAccessJwt } from './access'
import { mergeDesignerReport, type MergedCheck } from './designer-report'
import { LIMITS as UPLOAD_LIMITS, TOO_BIG, unzipDesign } from './unzip'
import { open, seal } from './secrets'
import { newTotpSecret, otpauthUri, verifyTotp } from './totp'

import { pageRemovedEmail, pageRestoredEmail, type Email, type SendEmail } from '../email'
import { eventUrl } from '../routes/events'
import { OPS_KEYS } from '../ops'
import { registerBlogRoutes } from './blog'
import { registerAdminSupportRoutes } from './support'
import { registerAdminBuildRoutes } from './builds'
import { registerAdminBillingRoutes } from './billing-routes'
import { registerLookRoutes } from './looks'
import { registerTeamRoutes, TEAM_ACCEPT_PATH } from './team'
import { registerStaffAndFlagRoutes } from './team-admin'
import { showsFor, writeDesignMeta } from '../designs'
import { registerOfferRoutes } from './offers'
import { registerSiteMediaRoutes } from './site-media'
import { registerWebsiteRoutes } from './website'
import { tellSearchEnginesLater, type TellSearchEngines } from '../indexnow'
type C = Context<AppEnv>
type Role = StaffContext['role']

/** Who may do what (phase 1: admin + moderation). Anything not listed is super_admin only. */
const PERMISSIONS: Record<string, readonly Role[]> = {
  'overview.read': ['super_admin', 'support', 'moderator', 'designer', 'lead_reviewer', 'finance'],
  'users.read': ['super_admin', 'support', 'moderator'],
  'users.suspend': ['super_admin', 'support'],
  'users.view_as': ['super_admin', 'support'],
  'events.read': ['super_admin', 'support', 'moderator'],
  'events.unpublish': ['super_admin', 'support', 'moderator'],
  'events.take_down': ['super_admin', 'moderator'],
  'events.restore': ['super_admin', 'moderator'],
  'events.transfer': ['super_admin', 'support'],
  // The design team (build roadmap Part 8, board StudioTeam): designers upload and edit looks; lead
  // reviewers also publish.
  'templates.read': ['super_admin', 'designer', 'lead_reviewer'],
  'templates.upload': ['super_admin', 'designer', 'lead_reviewer'],
  'templates.look': ['super_admin', 'designer', 'lead_reviewer'],
  'templates.publish': ['super_admin', 'lead_reviewer'],
  'reports.read': ['super_admin', 'moderator', 'support'],
  'reports.action': ['super_admin', 'moderator'],
  'audit.read': ['super_admin'],
  // Invite, change and remove designers and lead reviewers (build roadmap Part 8, board StudioTeam).
  'team.manage': ['super_admin'],
  // The whole team (any role) and the switches (team-admin.ts)
  'staff.manage': ['super_admin'],
  'flags.manage': ['super_admin'],
  'feedback.read': ['super_admin', 'support', 'designer', 'lead_reviewer'],
  'feedback.action': ['super_admin', 'support'],
  // The website, its media and offers (build roadmap Part 2)
  'site.edit': ['super_admin'],
  // The support inbox (build roadmap Part 7)
  'support.read': ['super_admin', 'support'],
  'support.reply': ['super_admin', 'support'],
  // Built for you (build roadmap Part 8d): the people who build couples' pages
  'builds.manage': BUILD_ROLES,
  // Payments and coupons (build roadmap Part 9)
  'payments.read': ['super_admin', 'finance', 'support'],
  'payments.refund': ['super_admin', 'finance'],
  'payments.extend': ['super_admin', 'finance'],
  'coupons.write': ['super_admin', 'finance'],
}
export type Permission = keyof typeof PERMISSIONS

const can = (role: Role, action: Permission) => PERMISSIONS[action]?.includes(role) ?? role === 'super_admin'

const VERIFIED_TTL = 12 * 60 * 60 // a staff 2-step check lasts 12 hours
const verifiedKey = (sessionId: string) => `staff2fa:${sessionId}`
const staffKey = (env: Env) => env.STAFF_SECRET_KEY || env.BETTER_AUTH_SECRET
const accessConfigured = (env: Env) =>
  Boolean(env.ACCESS_TEAM_DOMAIN && env.ACCESS_AUD && !env.ACCESS_TEAM_DOMAIN.startsWith('REPLACE'))

async function audit(
  c: C,
  action: string,
  targetType: string,
  targetId: string,
  details: Record<string, unknown> = {},
) {
  await writeAudit(createDb(c.env.DB), {
    staffId: c.get('staff').id,
    action,
    targetType,
    targetId,
    details,
    ip: c.req.header('cf-connecting-ip') ?? undefined,
  })
}

async function body<T extends Record<string, unknown>>(c: C): Promise<Partial<T>> {
  return ((await c.req.json().catch(() => ({}))) ?? {}) as Partial<T>
}

const reasonOf = (raw: unknown) => (typeof raw === 'string' ? raw.trim().slice(0, 500) : '')

async function snapshotOf(env: Env, eventId: string) {
  return env.KV.get<PublishedSnapshot>(kvKeys.published(eventId), 'json')
}

/** Photos live under the workspace that uploaded them; moving an event moves its photos too. */
async function movePhotos(env: Env, db: DB, eventId: string, toWorkspace: string) {
  const rows = await eventMedia(db, eventId)
  for (const m of rows) {
    const next = `media/${toWorkspace}/${eventId}/${m.id}`
    for (const size of [400, 800, 1600]) {
      const obj = await env.MEDIA.get(`${m.r2Key}/${size}.webp`)
      if (!obj) continue
      await env.MEDIA.put(`${next}/${size}.webp`, await obj.arrayBuffer(), { httpMetadata: obj.httpMetadata })
      await env.MEDIA.delete(`${m.r2Key}/${size}.webp`)
    }
    await setMediaLocation(db, m.id, next, toWorkspace)
  }
}

export function registerAdminRoutes(
  app: Hono<AppEnv>,
  {
    accessFetch,
    sendEmail,
    billingFetch = fetch,
    searchFetch = fetch,
  }: {
    accessFetch?: typeof fetch
    sendEmail: SendEmail
    billingFetch?: typeof fetch
    searchFetch?: typeof fetch
  },
) {
  /** Tell search engines a website page changed (IndexNow, production only), after the answer is sent. */
  const tell: TellSearchEngines = (c, paths) => tellSearchEnginesLater(c, paths, searchFetch)
  const designPages = (slug: string) => [`/templates/${slug}`, '/templates']

  /** Tell the page's owner. A failed email never undoes the action; staff are told to write instead. */
  async function emailOwner(c: C, eventId: string, make: (to: string, title: string) => Email) {
    const owner = await getEventAdmin(createDb(c.env.DB), eventId)
    if (!owner) return false
    try {
      await sendEmail(c.env, make(owner.ownerEmail, owner.title))
      return true
    } catch {
      console.error('owner_email_failed', eventId)
      return false
    }
  }

  // ---------------------------------------------------------------- guard
  app.use('/v1/admin/*', async (c, next) => {
    const user = c.get('user')
    // 1. Cloudflare Access (production): the admin site's Worker forwards Access's signed token.
    if (accessConfigured(c.env)) {
      const id = await verifyAccessJwt(c.req.header('cf-access-jwt-assertion'), {
        teamDomain: c.env.ACCESS_TEAM_DOMAIN!,
        audience: c.env.ACCESS_AUD!,
        fetcher: accessFetch,
        testDoor: accessTestDoor(c.env),
      })
      if (!id || id.email !== user.email.toLowerCase()) {
        return apiError(c, 403, 'access_required', 'Open the admin panel through admin.linksmyevent.com.')
      }
    }
    // Joining the design team: the invite itself is the check (team.ts).
    if (c.req.path === TEAM_ACCEPT_PATH && c.req.method === 'POST') return next()
    // 2. A staff member, and 3. who has passed 2-step login in this session (except to set it up or pass it).
    // Both are read at once: one wait instead of two on every admin request.
    const path = c.req.path
    const needsTwoStep = path !== '/v1/admin/me' && !path.startsWith('/v1/admin/2fa/')
    const [staff, passed] = await Promise.all([
      getStaffRow(createDb(c.env.DB), user.id),
      needsTwoStep ? c.env.KV.get(verifiedKey(c.get('sessionId'))) : null,
    ])
    if (!staff) return apiError(c, 403, 'not_staff', 'This account isn’t on the Linksmyevent team.')
    c.set('staff', { id: staff.id, role: staff.role })
    if (needsTwoStep) {
      const verified = staff.twoFactorEnabled && passed
      if (!verified)
        return apiError(c, 403, 'two_step_required', 'Enter the code from your authenticator app first.')
    }
    await next()
  })

  const guard = (action: Permission) => (c: C) =>
    can(c.get('staff').role, action)
      ? null
      : apiError(c, 403, 'not_allowed', 'Your role can’t do this. Ask a super admin.')

  // ---------------------------------------------------------------- me + 2-step
  app.get('/v1/admin/me', async (c) => {
    const staff = await getStaffRow(createDb(c.env.DB), c.get('user').id)
    const verified = Boolean(staff?.twoFactorEnabled && (await c.env.KV.get(verifiedKey(c.get('sessionId')))))
    const role = c.get('staff').role
    return c.json({
      user: c.get('user'),
      staff: { role, twoFactorEnabled: Boolean(staff?.twoFactorEnabled) },
      verified,
      can: Object.fromEntries(Object.keys(PERMISSIONS).map((p) => [p, can(role, p as Permission)])),
    })
  })

  app.post('/v1/admin/2fa/setup', async (c) => {
    const db = createDb(c.env.DB)
    const staff = (await getStaffRow(db, c.get('user').id))!
    if (staff.twoFactorEnabled) return apiError(c, 409, 'already_set_up', '2-step login is already set up.')
    const secret = newTotpSecret()
    await setStaffTotp(db, staff.id, await seal(staffKey(c.env), secret), false)
    return c.json({ secret, uri: otpauthUri(c.get('user').email, secret, c.env.ENVIRONMENT) })
  })

  async function check(c: C, enabling: boolean) {
    const db = createDb(c.env.DB)
    const staff = (await getStaffRow(db, c.get('user').id))!
    if (enabling === staff.twoFactorEnabled) {
      return apiError(
        c,
        409,
        'wrong_step',
        enabling ? '2-step login is already set up.' : 'Set up 2-step login first.',
      )
    }
    // Every try is counted first, in the database, so many tries at once cannot slip past the limit.
    if (!(await claimCodeTry(db, staff.id)))
      return apiError(c, 429, 'too_many', 'Too many wrong codes. Wait 15 minutes and try again.')
    const secret = staff.totpSecret ? await open(staffKey(c.env), staff.totpSecret) : null
    const code = String((await body<{ code: string }>(c)).code ?? '')
    const step = secret ? await verifyTotp(secret, code, staff.totpLastStep) : null
    if (step === null) {
      return apiError(
        c,
        400,
        'wrong_code',
        'That code didn’t work. Use the newest code in your authenticator app.',
      )
    }
    if (enabling) await setStaffTotp(db, staff.id, staff.totpSecret, true)
    await setStaffLastStep(db, staff.id, step)
    await clearCodeTries(db, staff.id)
    await c.env.KV.put(verifiedKey(c.get('sessionId')), '1', { expirationTtl: VERIFIED_TTL })
    if (enabling) await audit(c, 'staff.two_step_enabled', 'staff', staff.id)
    return c.json({ ok: true })
  }
  app.post('/v1/admin/2fa/enable', (c) => check(c, true))
  app.post('/v1/admin/2fa/verify', (c) => check(c, false))

  // ---------------------------------------------------------------- overview
  app.get('/v1/admin/overview', async (c) => {
    const db = createDb(c.env.DB)
    const role = c.get('staff').role
    const [stats, extras, money, users, reports] = await Promise.all([
      overviewStats(db),
      overviewExtras(db),
      // Money is for the people who may see payments; everyone else gets none.
      can(role, 'payments.read') ? moneyStats(db) : null,
      can(role, 'users.read') ? searchUsers(db, '', 8) : [],
      can(role, 'reports.read') ? listReports(db, 'open', 5) : [],
    ])
    // How the nightly backup and the event page check went (task 1.24; src/ops.ts).
    const [backup, pages] = await Promise.all([
      c.env.KV.get(OPS_KEYS.backup, 'json'),
      c.env.KV.get(OPS_KEYS.pages, 'json'),
    ])
    return c.json({
      stats,
      ...extras,
      money,
      recentUsers: users,
      openReports: reports,
      ops: { backup, pages },
    })
  })

  // ---------------------------------------------------------------- users
  app.get('/v1/admin/users', async (c) => {
    const denied = guard('users.read')(c)
    if (denied) return denied
    const plan = c.req.query('plan') || undefined
    if (plan && !ACCOUNT_PLANS.includes(plan as AccountPlan))
      return apiError(c, 400, 'invalid', 'We don’t know that plan.')
    return c.json({
      users: await searchUsers(
        createDb(c.env.DB),
        c.req.query('q') ?? '',
        50,
        plan as AccountPlan | undefined,
      ),
    })
  })

  app.get('/v1/admin/users/:id', async (c) => {
    const denied = guard('users.read')(c)
    if (denied) return denied
    const db = createDb(c.env.DB)
    const user = await getUser(db, c.req.param('id'))
    if (!user) return apiError(c, 404, 'not_found', 'No such person.')
    const [events, staff, history] = await Promise.all([
      userEvents(db, user.id),
      getStaffRow(db, user.id),
      can(c.get('staff').role, 'audit.read')
        ? listAudit(db, { targetType: 'user', targetId: user.id, limit: 20 })
        : [],
    ])
    return c.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        createdAt: user.createdAt,
        lastLoginAt: user.lastLoginAt,
        suspendedAt: user.suspendedAt,
        suspendedReason: user.suspendedReason,
        staffRole: staff?.role ?? null,
      },
      events,
      history,
    })
  })

  app.post('/v1/admin/users/:id/suspend', async (c) => {
    const denied = guard('users.suspend')(c)
    if (denied) return denied
    const db = createDb(c.env.DB)
    const target = await getUser(db, c.req.param('id'))
    if (!target) return apiError(c, 404, 'not_found', 'No such person.')
    if (target.id === c.get('user').id) return apiError(c, 400, 'self', 'You can’t suspend yourself.')
    if ((await getStaffRow(db, target.id)) && c.get('staff').role !== 'super_admin') {
      return apiError(c, 403, 'not_allowed', 'Only a super admin can suspend a team member.')
    }
    const reason = reasonOf((await body(c)).reason)
    if (!reason) return apiError(c, 400, 'reason_needed', 'Write why, for the audit log.')
    await setSuspended(db, target.id, reason)
    await audit(c, 'user.suspend', 'user', target.id, { reason })
    return c.json({ ok: true })
  })

  app.post('/v1/admin/users/:id/restore', async (c) => {
    const denied = guard('users.suspend')(c)
    if (denied) return denied
    const db = createDb(c.env.DB)
    if (!(await getUser(db, c.req.param('id')))) return apiError(c, 404, 'not_found', 'No such person.')
    if ((await getStaffRow(db, c.req.param('id'))) && c.get('staff').role !== 'super_admin') {
      return apiError(c, 403, 'not_allowed', 'Only a super admin can restore a team member.')
    }
    await setSuspended(db, c.req.param('id'), null)
    await audit(c, 'user.restore', 'user', c.req.param('id'))
    return c.json({ ok: true })
  })

  // Read-only "view as": what the person sees in the app, for support. Every view is audited.
  app.get('/v1/admin/users/:id/view', async (c) => {
    const denied = guard('users.view_as')(c)
    if (denied) return denied
    const db = createDb(c.env.DB)
    const user = await getUser(db, c.req.param('id'))
    if (!user) return apiError(c, 404, 'not_found', 'No such person.')
    const events = await Promise.all(
      (await userEvents(db, user.id)).map(async (e) => {
        const row = await getEventRow(db, e.id)
        const content = row!.draftContent as EventContent
        return {
          ...e,
          functions: content.functions.map((f) => ({
            name: f.name,
            startsAt: f.startsAt,
            venueName: f.venueName,
            hasMap: Boolean(f.mapPlace),
          })),
          sections: content.sections,
          template: content.look.templateId,
          photos: content.album.photos.length,
          replies: await rsvpSummary(db, e.id),
          guests: await guestCount(db, e.id),
        }
      }),
    )
    await audit(c, 'user.view_as', 'user', user.id)
    return c.json({ user: { id: user.id, email: user.email, name: user.name }, events })
  })

  // ---------------------------------------------------------------- events
  app.get('/v1/admin/events', async (c) => {
    const denied = guard('events.read')(c)
    if (denied) return denied
    return c.json({
      events: await searchEvents(
        createDb(c.env.DB),
        c.req.query('q') ?? '',
        c.req.query('status') || undefined,
      ),
    })
  })

  app.get('/v1/admin/events/:id', async (c) => {
    const denied = guard('events.read')(c)
    if (denied) return denied
    const db = createDb(c.env.DB)
    const event = await getEventAdmin(db, c.req.param('id'))
    if (!event) return apiError(c, 404, 'not_found', 'No such page.')
    const [snapshot, reports, history] = await Promise.all([
      snapshotOf(c.env, event.id),
      reportsForEvent(db, event.id),
      can(c.get('staff').role, 'audit.read')
        ? listAudit(db, { targetType: 'event', targetId: event.id, limit: 20 })
        : [],
    ])
    const url = eventUrl(c.env, event.slug)
    const design = snapshot?.templateId ? await getTemplateBySlug(db, snapshot.templateId) : undefined
    return c.json({
      event: {
        ...event,
        url,
        live: snapshot?.status ?? null,
        publishedTemplate: snapshot?.templateId ?? null,
        // the design's name as staff know it ("Céleste"), not its id
        publishedTemplateName: design?.name ?? null,
      },
      reports,
      history,
    })
  })

  app.post('/v1/admin/events/:id/unpublish', async (c) => {
    const denied = guard('events.unpublish')(c)
    if (denied) return denied
    const db = createDb(c.env.DB)
    const event = await getEventRow(db, c.req.param('id'))
    if (!event) return apiError(c, 404, 'not_found', 'No such page.')
    // Unpublishing would let the couple publish again; only Restore lifts a takedown.
    if (event.status === 'taken_down')
      return apiError(c, 409, 'taken_down', 'This page is taken down. Use Restore to lift it.')
    const reason = reasonOf((await body(c)).reason)
    if (!reason) return apiError(c, 400, 'reason_needed', 'Write why, for the audit log.')
    await removeSnapshot(c.env.KV, event.id, event.slug)
    await setEventStatus(db, event.id, 'unpublished')
    await audit(c, 'event.unpublish', 'event', event.id, { reason, slug: event.slug })
    return c.json({ ok: true })
  })

  // Take down: the link shows "This page has been removed" and the couple can't publish it again.
  app.post('/v1/admin/events/:id/take-down', async (c) => {
    const denied = guard('events.take_down')(c)
    if (denied) return denied
    const db = createDb(c.env.DB)
    const event = await getEventRow(db, c.req.param('id'))
    if (!event) return apiError(c, 404, 'not_found', 'No such page.')
    const input = await body<{ reason: string; reportId: string; rule: string }>(c)
    if (!isPageRule(input.rule))
      return apiError(c, 400, 'rule_needed', 'Choose which rule the page broke. The couple’s email says it.')
    const reason = reasonOf(input.reason)
    if (!reason) return apiError(c, 400, 'reason_needed', 'Write why, for the audit log.')
    const snap = await snapshotOf(c.env, event.id)
    if (snap) await writeSnapshot(c.env.KV, { ...snap, status: 'taken_down' })
    await setEventStatus(db, event.id, 'taken_down')
    await closeReports(db, event.id, 'actioned', c.get('staff').id)
    // Our terms promise to say why: the rule goes to the couple, the team's note stays inside.
    const rule = input.rule
    const emailed = await emailOwner(c, event.id, (to, title) =>
      pageRemovedEmail(to, title, PAGE_RULES[rule]),
    )
    await audit(c, 'event.take_down', 'event', event.id, {
      reason,
      rule,
      emailed,
      slug: event.slug,
      reportId: input.reportId ?? null,
    })
    return c.json({ ok: true, emailed })
  })

  app.post('/v1/admin/events/:id/restore', async (c) => {
    const denied = guard('events.restore')(c)
    if (denied) return denied
    const db = createDb(c.env.DB)
    const event = await getEventRow(db, c.req.param('id'))
    if (!event) return apiError(c, 404, 'not_found', 'No such page.')
    if (event.status !== 'taken_down')
      return apiError(c, 400, 'not_taken_down', 'This page isn’t taken down.')
    const snap = await snapshotOf(c.env, event.id)
    if (snap) {
      await writeSnapshot(c.env.KV, { ...snap, status: 'live' })
      await setEventStatus(db, event.id, 'live', new Date(snap.publishedAt))
    } else {
      await setEventStatus(db, event.id, 'unpublished')
    }
    const live = Boolean(snap)
    const emailed = await emailOwner(c, event.id, (to, title) => pageRestoredEmail(to, title, live))
    await audit(c, 'event.restore', 'event', event.id, { slug: event.slug, live, emailed })
    return c.json({ ok: true, live, emailed })
  })

  app.post('/v1/admin/events/:id/transfer', async (c) => {
    const denied = guard('events.transfer')(c)
    if (denied) return denied
    const db = createDb(c.env.DB)
    const event = await getEventRow(db, c.req.param('id'))
    if (!event) return apiError(c, 404, 'not_found', 'No such page.')
    const email = String((await body(c)).email ?? '').trim()
    const target = email ? await getUserByEmail(db, email) : null
    if (!target)
      return apiError(
        c,
        404,
        'no_account',
        'Nobody has signed in with that email yet. Ask them to sign in once first.',
      )
    const workspace = await ensurePersonalWorkspace(db, { id: target.id, name: target.name })
    if (workspace === event.workspaceId)
      return apiError(c, 400, 'same_owner', 'That person already owns this page.')
    // One account, one page (owner, 26 Dec 2026).
    const has = await pageOfWorkspace(db, workspace)
    if (has)
      return apiError(
        c,
        409,
        'one_page',
        `That person already has a page (${has.slug}), and an account has only one. If they don’t need it, ask them to delete their account in More, Your data, and sign in again. Then move this page.`,
      )
    await movePhotos(c.env, db, event.id, workspace)
    await moveEvent(db, event.id, workspace)
    const snap = await snapshotOf(c.env, event.id)
    if (snap) await writeSnapshot(c.env.KV, { ...snap, workspaceId: workspace })
    await audit(c, 'event.transfer', 'event', event.id, {
      from: event.workspaceId,
      to: workspace,
      toUser: target.id,
    })
    return c.json({ ok: true })
  })

  // ---------------------------------------------------------------- templates
  app.get('/v1/admin/templates', async (c) => {
    const denied = guard('templates.read')(c)
    if (denied) return denied
    const db = createDb(c.env.DB)
    const rows = await listAllTemplates(db)
    const ready = async (slug: string, version: string | null) =>
      version ? Boolean(await c.env.KV.get(kvKeys.template(slug, version), { cacheTtl: 60 })) : false
    const templates = await Promise.all(
      rows.map(async ({ latestVersion, ...t }) => {
        // A new version uploaded behind a live one waits here until someone publishes it.
        const pendingVersion =
          t.status === 'published' && latestVersion && latestVersion !== t.currentVersion
            ? latestVersion
            : null
        return {
          ...t,
          shows: await showsFor(c.env, db, { ...t, version: t.currentVersion }),
          bundleReady: await ready(t.slug, t.currentVersion),
          pendingVersion,
          pendingReady: await ready(t.slug, pendingVersion),
          // Live pages still on an older version: a fix reaches them only when someone updates them.
          olderLivePages:
            t.status === 'published' && t.currentVersion
              ? await countLivePagesOnOtherVersion(db, t.slug, t.currentVersion)
              : 0,
        }
      }),
    )
    return c.json({ templates })
  })

  app.post('/v1/admin/templates/:slug/publish', async (c) => {
    const denied = guard('templates.publish')(c)
    if (denied) return denied
    const db = createDb(c.env.DB)
    const template = await getTemplateBySlug(db, c.req.param('slug'))
    if (!template) return apiError(c, 404, 'not_found', 'No such design.')
    const version = String((await body(c)).version ?? template.currentVersion ?? '')
    if (!version || !(await c.env.KV.get(kvKeys.template(template.slug, version)))) {
      return apiError(
        c,
        409,
        'not_uploaded',
        `Version ${version || '?'} isn’t uploaded yet. Run the checker and upload it first.`,
      )
    }
    await setTemplateStatus(db, template.slug, 'published', version)
    await audit(c, 'template.publish', 'template', template.slug, { version })
    await writeDesignMeta(c.env)
    await tell(c, designPages(template.slug))
    return c.json({ ok: true })
  })

  // A fix version reaches pages that are already live (docs/03-template-spec.md, Publishing): each live page
  // on an older version of this design now shows the published one. Words, photos and the publish time stay;
  // the page server's cache follows the design version, so guests see the fix straight away.
  app.post('/v1/admin/templates/:slug/update-live-pages', async (c) => {
    const denied = guard('templates.publish')(c)
    if (denied) return denied
    const db = createDb(c.env.DB)
    const template = await getTemplateBySlug(db, c.req.param('slug'))
    if (!template) return apiError(c, 404, 'not_found', 'No such design.')
    const version = template.currentVersion
    if (
      template.status !== 'published' ||
      !version ||
      !(await c.env.KV.get(kvKeys.template(template.slug, version)))
    ) {
      return apiError(c, 409, 'not_published', 'Publish the design first, then update the live pages.')
    }
    let moved = 0
    for (const { eventId } of await livePagesOnOtherVersion(db, template.slug, version)) {
      const snap = await snapshotOf(c.env, eventId)
      if (!snap || snap.status !== 'live' || snap.templateId !== template.slug) continue
      if (snap.templateVersion !== version) {
        await writeSnapshot(c.env.KV, { ...snap, templateVersion: version })
        moved++
      }
      // Page history follows, so a page that goes offline and comes back keeps the fix.
      await addPageVersion(db, {
        eventId,
        content: snap.content,
        templateId: template.slug,
        templateVersion: version,
        summary: `Design updated to ${template.name} ${version} by Linksmyevent (a fix)`,
        publishedBy: null,
      })
    }
    const left = await countLivePagesOnOtherVersion(db, template.slug, version)
    if (moved) await audit(c, 'template.update_live_pages', 'template', template.slug, { version, moved })
    return c.json({ moved, left, version })
  })

  app.post('/v1/admin/templates/:slug/retire', async (c) => {
    const denied = guard('templates.publish')(c)
    if (denied) return denied
    const db = createDb(c.env.DB)
    const template = await getTemplateBySlug(db, c.req.param('slug'))
    if (!template) return apiError(c, 404, 'not_found', 'No such design.')
    await setTemplateStatus(db, template.slug, 'retired')
    await audit(c, 'template.retire', 'template', template.slug)
    await writeDesignMeta(c.env)
    await tell(c, designPages(template.slug))
    return c.json({ ok: true })
  })

  // ---------------------------------------------------------------- design uploads (the studio)
  // Spec 2026-11-29-studio-upload: the server runs checks 1-6 and 8; 7, 9 and 10 come from the designer's
  // own pnpm check (check-report.json in the zip). Nothing is saved unless all ten pass.
  app.post('/v1/admin/designs/upload', async (c) => {
    const denied = guard('templates.upload')(c)
    if (denied) return denied
    const form = await c.req.formData().catch(() => null)
    const file = form?.get('file')
    if (!(file instanceof File)) return apiError(c, 400, 'bad_zip', 'Choose the design’s zip file.')
    if (file.size > UPLOAD_LIMITS.zipBytes) return apiError(c, 400, 'bad_zip', TOO_BIG)
    const unzipped = unzipDesign(new Uint8Array(await file.arrayBuffer()))
    if ('problem' in unzipped) return apiError(c, 400, 'bad_zip', unzipped.problem)
    const server = await checkUpload(unzipped.files)
    const manifest = server.bundle?.manifest
    const merged = manifest
      ? mergeDesignerReport(server.checks, unzipped.files['check-report.json'], manifest)
      : { checks: server.checks as MergedCheck[], passed: false }
    if ('problem' in merged) return apiError(c, 422, merged.problem.code, merged.problem.message)
    const report = {
      passed: merged.passed,
      generatedAt: new Date().toISOString(),
      ...(server.weightKb !== undefined ? { weightKb: server.weightKb } : {}),
      checks: merged.checks.map((ch) => ({ ...ch, messages: ch.messages.slice(0, 10) })),
    }
    if (!server.bundle || !manifest || !merged.passed) {
      return c.json(
        {
          error: {
            code: 'checks_failed',
            message: 'Some checks didn’t pass. Fix them, run pnpm check, then upload again.',
          },
          report,
        },
        422,
      )
    }
    const db = createDb(c.env.DB)
    const existing = await getTemplateBySlug(db, manifest.id)
    const problem = uploadProblem(
      server.bundle,
      existing ? { status: existing.status, current_version: existing.currentVersion } : undefined,
      report,
    )
    if (problem) return c.json({ error: { code: 'cannot_upload', message: problem }, report }, 409)
    // Films go to file storage; the bundle keeps only where they are (packages/renderer stored.ts).
    const split = splitStored(server.bundle)
    for (const film of split.stored)
      await c.env.MEDIA.put(film.key, film.bytes, { httpMetadata: { contentType: film.mime } })
    await c.env.KV.put(kvKeys.template(manifest.id, manifest.version), JSON.stringify(split.bundle))
    const saved = await saveDesignVersion(db, manifest, report, { by: c.get('staff').id })
    await audit(c, 'template.upload', 'template', manifest.id, { version: manifest.version })
    return c.json({
      design: { id: manifest.id, name: saved.name, version: manifest.version, status: saved.status },
      report,
    })
  })

  // A private link to see any uploaded version on the page server, valid for an hour.
  app.post('/v1/admin/designs/:slug/preview-link', async (c) => {
    const denied = guard('templates.read')(c)
    if (denied) return denied
    const slug = c.req.param('slug')
    const version = String((await body(c)).version ?? '')
    const template = await getTemplateBySlug(createDb(c.env.DB), slug)
    const bundle =
      template && version
        ? await c.env.KV.get<{ manifest: { palettes: { id: string; name: string }[] } }>(
            kvKeys.template(slug, version),
            'json',
          )
        : null
    if (!bundle) return apiError(c, 404, 'not_found', 'That version isn’t uploaded.')
    const exp = Math.floor(Date.now() / 1000) + 3600
    const sig = await signPreview(c.env.BETTER_AUTH_SECRET, slug, version, exp)
    const query = new URLSearchParams({ version, exp: String(exp), sig })
    return c.json({
      url: `${c.env.RENDER_ORIGIN}/_demo/${slug}?${query}`,
      palettes: bundle.manifest.palettes.map(({ id, name }) => ({ id, name })),
    })
  })

  app.patch('/v1/admin/templates/:slug', async (c) => {
    const denied = guard('templates.publish')(c)
    if (denied) return denied
    const raw = await body<{ name?: unknown; occasions?: unknown; newUntil?: unknown }>(c)
    const { name, occasions } = raw
    const db = createDb(c.env.DB)
    const template = await getTemplateBySlug(db, c.req.param('slug'))
    if (!template) return apiError(c, 404, 'not_found', 'No such design.')
    // The New badge's last day (build roadmap Part 7, board AdminDesigns).
    if ('newUntil' in raw) {
      const until = raw.newUntil
      if (until !== null && (typeof until !== 'string' || !DAY_PATTERN.test(until)))
        return apiError(c, 400, 'invalid', 'Pick the last day the New badge shows, or clear it.')
      await setTemplateNewUntil(db, template.slug, until as string | null)
      await audit(c, 'template.new_until', 'template', template.slug, { newUntil: until })
      await writeDesignMeta(c.env)
      if (name === undefined && occasions === undefined) return c.json({ ok: true })
    }
    const details: { name?: string; occasions?: string[] } = {}
    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim() || name.trim().length > 40)
        return apiError(c, 400, 'invalid', 'Give the design a name of up to 40 letters.')
      details.name = name.trim()
    }
    if (occasions !== undefined) {
      if (
        !Array.isArray(occasions) ||
        !occasions.length ||
        !occasions.every((o) => (OCCASIONS as readonly unknown[]).includes(o))
      )
        return apiError(c, 400, 'invalid', 'Pick at least one occasion.')
      details.occasions = occasions as string[]
    }
    await updateTemplateDetails(db, template.slug, details)
    await audit(c, 'template.details', 'template', template.slug, details)
    if (template.status === 'published') await tell(c, designPages(template.slug))
    return c.json({ ok: true })
  })

  app.post('/v1/admin/templates/:slug/tier', async (c) => {
    const denied = guard('templates.publish')(c)
    if (denied) return denied
    const { tier } = await body<{ tier: unknown }>(c)
    if (tier !== 'free' && tier !== 'premium') return apiError(c, 400, 'invalid', 'Choose Free or Premium.')
    const db = createDb(c.env.DB)
    const template = await getTemplateBySlug(db, c.req.param('slug'))
    if (!template) return apiError(c, 404, 'not_found', 'No such design.')
    if (template.tier !== tier) {
      await setTemplateTier(db, template.slug, tier)
      await audit(c, 'template.tier', 'template', template.slug, { from: template.tier, to: tier })
      if (template.status === 'published') await tell(c, designPages(template.slug))
    }
    return c.json({ ok: true })
  })

  // ---------------------------------------------------------------- reports
  app.get('/v1/admin/reports', async (c) => {
    const denied = guard('reports.read')(c)
    if (denied) return denied
    const status =
      (['open', 'actioned', 'dismissed'] as const).find((s) => s === c.req.query('status')) ?? 'open'
    return c.json({ reports: await listReports(createDb(c.env.DB), status), reasons: REPORT_REASONS })
  })

  app.post('/v1/admin/reports/:id/dismiss', async (c) => {
    const denied = guard('reports.action')(c)
    if (denied) return denied
    const db = createDb(c.env.DB)
    const report = await getReport(db, c.req.param('id'))
    if (!report) return apiError(c, 404, 'not_found', 'No such report.')
    await closeReports(db, report.eventId, 'dismissed', c.get('staff').id, report.id)
    await audit(c, 'report.dismiss', 'report', report.id, { eventId: report.eventId })
    return c.json({ ok: true })
  })

  // ---------------------------------------------------------------- beta feedback (task 1.25)
  app.get('/v1/admin/feedback', async (c) => {
    const denied = guard('feedback.read')(c)
    if (denied) return denied
    const status = c.req.query('status') === 'done' ? 'done' : 'new'
    const db = createDb(c.env.DB)
    const [items, ratings] = await Promise.all([listFeedback(db, status), feedbackRatings(db)])
    return c.json({ feedback: items, ratings })
  })

  app.post('/v1/admin/feedback/:id/:to{done|new}', async (c) => {
    const denied = guard('feedback.action')(c)
    if (denied) return denied
    const to = c.req.param('to') as 'done' | 'new'
    if (!(await setFeedbackStatus(createDb(c.env.DB), c.req.param('id'), to)))
      return apiError(c, 404, 'not_found', 'No such note.')
    await audit(c, to === 'done' ? 'feedback.done' : 'feedback.reopen', 'feedback', c.req.param('id'))
    return c.json({ ok: true })
  })

  // ---------------------------------------------------------------- audit log
  app.get('/v1/admin/audit', async (c) => {
    const denied = guard('audit.read')(c)
    if (denied) return denied
    // newest first, a page at a time (100 unless asked for fewer); one more is read to know if older ones wait
    const size = Math.min(100, Math.max(1, Number.parseInt(c.req.query('size') ?? '100', 10) || 100))
    const page = Math.max(0, Number.parseInt(c.req.query('page') ?? '0', 10) || 0)
    const rows = await listAudit(createDb(c.env.DB), {
      targetType: c.req.query('targetType') || undefined,
      targetId: c.req.query('targetId') || undefined,
      limit: size + 1,
      offset: page * size,
    })
    return c.json({ entries: rows.slice(0, size), more: rows.length > size })
  })

  // ---------------------------------------------------------------- website (Part 2)
  registerWebsiteRoutes(app, { guard, audit, tell })
  registerSiteMediaRoutes(app, { guard, audit })
  registerOfferRoutes(app, { guard, audit })
  registerBlogRoutes(app, { guard, audit, tell })
  registerAdminSupportRoutes(app, { guard, audit, sendEmail })
  registerAdminBuildRoutes(app, { guard, audit, sendEmail })
  registerLookRoutes(app, { guard, audit })
  registerTeamRoutes(app, { guard, audit, sendEmail })
  registerStaffAndFlagRoutes(app, { guard, audit })
  registerAdminBillingRoutes(app, { guard, audit, deps: { fetch: billingFetch, sendEmail } })
}
