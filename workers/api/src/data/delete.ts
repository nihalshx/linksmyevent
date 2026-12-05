import { todayInIndia } from '@linksmyevent/content'
import {
  accountFootprint,
  createDb,
  oldLinksOf,
  eraseAccount,
  photoExportKeys,
  updateSubscription,
} from '@linksmyevent/db'
import { kvKeys, removeSnapshot } from '@linksmyevent/renderer'
import { razorpayFor } from '../billing/razorpay'
import { accountDeletedEmail, type SendEmail } from '../email'
import type { Env } from '../env'
import { clientFor } from '../routes/domains'

/** Staff accounts are removed by the super admin (their audit trail points at them). */
export class StaffAccountError extends Error {}

async function deletePrefix(bucket: R2Bucket, prefix: string) {
  let cursor: string | undefined
  do {
    const page = await bucket.list({ prefix, cursor })
    if (page.objects.length) await bucket.delete(page.objects.map((o) => o.key))
    cursor = page.truncated ? page.cursor : undefined
  } while (cursor)
}

async function deleteKvPrefix(kv: KVNamespace, prefix: string) {
  let cursor: string | undefined
  do {
    const page = await kv.list({ prefix, cursor })
    for (const key of page.keys) await kv.delete(key.name)
    cursor = page.list_complete ? undefined : page.cursor
  } while (cursor)
}

/**
 * Delete my account (build roadmap Part 7). Things outside the database go first (Cloudflare hostnames, KV,
 * R2), so a failure there stops before any row is touched and trying again finishes the job. Then every row
 * in one batch, then a last email. Only counts are kept; nothing about the person is logged.
 *
 * A monthly plan is stopped at Razorpay before anything else (payments plan, Task 9): an account that is gone
 * must never be charged again. If Razorpay cannot be told, nothing is deleted and the person tries again.
 * Receipts stay, without the account link (see `eraseAccount`).
 */
export async function deleteAccount(
  env: Env,
  deps: { fetch: typeof fetch; sendEmail: SendEmail; billingFetch?: typeof fetch },
  userId: string,
  now = new Date(),
) {
  const db = createDb(env.DB)
  const f = await accountFootprint(db, userId)
  if (!f) return { pages: 0, guests: 0, replies: 0, photos: 0 }
  if (f.isStaff) throw new StaffAccountError()

  for (const sub of f.autoRenew) {
    const razorpay = razorpayFor(env, deps.billingFetch ?? fetch)
    if (!razorpay) throw new Error('auto-renew cannot be stopped: Razorpay is not set up')
    await razorpay.cancelSubscription(sub.razorpaySubscriptionId!, false)
    // Remembered, so trying again after a later step failed does not ask Razorpay twice.
    await updateSubscription(db, sub.workspaceId, { cancelAtEnd: true })
  }

  if (f.domains.length) {
    const client = clientFor(env, deps.fetch)
    // A 404 from Cloudflare counts as already gone.
    for (const d of f.domains) if (client) await client.remove(d.cfHostnameId)
    for (const d of f.domains) await env.KV.delete(kvKeys.host(d.hostname))
  }
  for (const e of f.events) await removeSnapshot(env.KV, e.id, e.slug)
  // Old links that forwarded to these pages (easy link change): their names are free again.
  for (const name of await oldLinksOf(
    db,
    f.events.map((e) => e.id),
  ))
    await env.KV.delete(kvKeys.slug(name))
  for (const ws of f.workspaceIds) {
    await deleteKvPrefix(env.KV, `invite-sends:${ws}:`)
    await deletePrefix(env.MEDIA, `media/${ws}/`)
  }
  await deletePrefix(env.MEDIA, `exports/${userId}/`)
  // Helpers' "Download all photos" ZIPs of these pages live under their own folder (Part 8).
  const zips = await photoExportKeys(
    db,
    f.events.map((e) => e.id),
  )
  if (zips.length) await env.MEDIA.delete(zips)

  await eraseAccount(db, f, todayInIndia(now))
  console.log('account_deleted', f.counts.pages, f.counts.guests, f.counts.replies, f.counts.photos)
  await deps
    .sendEmail(env, accountDeletedEmail(f.user.email))
    .catch(() => console.log('account_deleted_email_failed'))
  return f.counts
}
