import { freeDaysLeft, freeUntil, isPlanId, planLimits } from '@linksmyevent/content'
import {
  createDb,
  getWorkspace,
  isFlagOn,
  liveEventsWithWorkspace,
  ownerEmail,
  setFreeReminded,
  startFreeCount,
  type DB,
} from '@linksmyevent/db'
import { kvKeys, type PublishedSnapshot } from '@linksmyevent/renderer'
import { accountLink, freeEndingEmail, type SendEmail } from '../email'
import type { Env } from '../env'

/**
 * Free is open to guests for 14 days (owner, 14 Dec 2026; it was 30. Spec 2026-12-03, section 7). The count starts once
 * for an account, the day its first page goes live while limits apply, and never starts again. The end date
 * is copied into each live page's snapshot (`freeUntil`), so the page server pauses the page with no database.
 * Nothing is deleted: the couple and their helpers still open and change the page.
 */

type Workspace = { planId: string; freeStartedAt: string | null; paidUntil?: string | null }

/** What the account shows about the 14 days, or null when they do not apply (a paid plan, or limits off). */
export function freeView(workspace: Workspace | undefined, limitsOff: boolean, now = new Date()) {
  if (
    !workspace ||
    planLimits(workspace.planId, limitsOff, Boolean(workspace.paidUntil)).openDays === null ||
    !workspace.freeStartedAt
  )
    return null
  const until = freeUntil(workspace.freeStartedAt)
  const daysLeft = freeDaysLeft(until, now)
  return { until, daysLeft, paused: now.getTime() > new Date(until).getTime() }
}

/** At publish: starts the count if it has not started. The page's end date, or null when none applies. */
export async function startFreeDays(db: DB, workspaceId: string, now = new Date()): Promise<string | null> {
  const workspace = await getWorkspace(db, workspaceId)
  const limits = planLimits(
    workspace?.planId,
    await isFlagOn(db, 'beta_unlimited'),
    Boolean(workspace?.paidUntil),
  )
  if (!workspace || limits.openDays === null) return null
  return freeUntil(await startFreeCount(db, workspaceId, now))
}

const dayMonth = (iso: string) =>
  new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }).format(
    new Date(iso),
  )

/**
 * The daily check: every live page carries the right end date (or none), its plan is current, and the owner
 * hears 5 days and 1 day before, once each. Returns counts only; only workspace ids are logged.
 */
export async function syncFreePages(env: Env, deps: { sendEmail: SendEmail }, now = new Date()) {
  const db = createDb(env.DB)
  const limitsOff = await isFlagOn(db, 'beta_unlimited')
  const pages = await liveEventsWithWorkspace(db)
  const byWorkspace = new Map<string, typeof pages>()
  for (const p of pages) byWorkspace.set(p.workspaceId, [...(byWorkspace.get(p.workspaceId) ?? []), p])
  let paused = 0
  let reminded = 0
  for (const [workspaceId, rows] of byWorkspace) {
    try {
      const w = rows[0]!
      // An account that once had a plan is in memory mode: its page is never paused.
      const applies = planLimits(w.planId, limitsOff, Boolean(w.paidUntil)).openDays !== null
      const plan: PublishedSnapshot['plan'] = isPlanId(w.planId) ? w.planId : 'free'
      const until = applies
        ? freeUntil(w.freeStartedAt ?? (await startFreeCount(db, workspaceId, now)))
        : undefined
      for (const row of rows) {
        const snap = await env.KV.get<PublishedSnapshot>(kvKeys.published(row.eventId), 'json')
        if (!snap || snap.status !== 'live') continue
        if (snap.freeUntil !== until || snap.plan !== plan) {
          const { freeUntil: _old, ...rest } = snap
          const next = {
            ...rest,
            plan,
            ...(until ? { freeUntil: until } : {}),
          }
          // publishedAt stays: a paused page is never cached, and an open one is the page that was cached.
          await env.KV.put(kvKeys.published(row.eventId), JSON.stringify(next))
        }
        if (until && now.getTime() > new Date(until).getTime()) paused++
      }
      if (!until) continue
      const left = freeDaysLeft(until, now)
      const due = left === 0 ? 0 : left <= 1 ? 1 : left <= 5 ? 5 : 0
      // 5 then 1: the 5-day email is never sent after the 1-day one.
      if (due && w.freeReminded !== due && w.freeReminded !== 1) {
        const to = await ownerEmail(db, workspaceId)
        if (to) {
          await deps.sendEmail(
            env,
            freeEndingEmail(to, left, dayMonth(until), {
              pricing: `${env.APP_ORIGIN}/pricing`,
              account: accountLink(env),
            }),
          )
          reminded++
        }
        await setFreeReminded(db, workspaceId, due)
      }
    } catch {
      // One account's failure never stops the others.
      console.error('free_days_failed', workspaceId)
    }
  }
  return { paused, reminded }
}
