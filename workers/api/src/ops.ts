import { handleTunnelRequest } from '@sentry/cloudflare'
import {
  exportFiles,
  backupDatabase,
  clearExportFile,
  createDb,
  deleteOldSignIns,
  expiredExports,
  markExportFailed,
  pruneBackups,
  stuckAlbumExports,
  type BackupResult,
} from '@linksmyevent/db'
import type { Hono } from 'hono'
import type { AppEnv } from './app'
import { removeAlbumFiles } from './data/export'
import type { Env } from './env'
import { apiError } from './errors'

/** KV keys the admin Overview reads: when the last backup and the last event page check ran. */
export const OPS_KEYS = { backup: 'ops:backup', pages: 'ops:pages' } as const

export type BackupStatus =
  | ({ ok: true; at: string; removed: number } & BackupResult)
  | { ok: false; at: string; error: string; lastGood?: BackupStatus }

/**
 * Back up the database to R2 and forget backups older than 30 days (task 1.24). The result goes to
 * KV for the admin Overview. A failure is thrown, so Sentry hears about it (index.ts).
 */
export async function nightlyBackup(env: Env, now = new Date()): Promise<BackupStatus> {
  const previous = await env.KV.get<BackupStatus>(OPS_KEYS.backup, 'json')
  try {
    if (!env.BACKUPS) throw new Error('The BACKUPS bucket is not bound (workers/api/wrangler.toml).')
    const result = await backupDatabase(env.DB, env.BACKUPS, { now })
    const removed = await pruneBackups(env.BACKUPS, { now })
    const status: BackupStatus = { ok: true, at: result.finishedAt, removed, ...result }
    await env.KV.put(OPS_KEYS.backup, JSON.stringify(status))
    console.log('backup_done', result.key, result.bytes, result.rows)
    return status
  } catch (error) {
    const lastGood = previous?.ok ? previous : previous?.ok === false ? previous.lastGood : undefined
    const status: BackupStatus = {
      ok: false,
      at: now.toISOString(),
      error: error instanceof Error ? error.message : 'Unknown error',
      lastGood,
    }
    await env.KV.put(OPS_KEYS.backup, JSON.stringify(status))
    throw error
  }
}

/** "Download everything" ZIPs are kept 7 days (build roadmap Part 7): the nightly job removes older ones. */
export async function cleanExports(env: Env, now = new Date()): Promise<number> {
  const db = createDb(env.DB)
  const rows = await expiredExports(db, now)
  for (const row of rows) {
    await env.MEDIA.delete(exportFiles({ ...row, r2Key: row.r2Key! }))
    await clearExportFile(db, row.id)
  }
  // An album download that stopped half way (a lost job): its first files and its list go, and it counts as failed.
  for (const row of await stuckAlbumExports(db, new Date(now.getTime() - 6 * 60 * 60 * 1000))) {
    await removeAlbumFiles(env, row.userId, row.id)
    await markExportFailed(db, row.id)
  }
  if (rows.length) console.log('exports_removed', rows.length)
  return rows.length
}

/** Sign-in records older than a year after they ended are deleted (privacy page). */
export async function cleanSignIns(env: Env, now = new Date()): Promise<number> {
  const removed = await deleteOldSignIns(createDb(env.DB), now)
  if (removed) console.log('signins_removed', removed)
  return removed
}

/**
 * The couple app's and admin's error reports come here and go on to Sentry (task 1.24): ad blockers
 * don't stop them, and our pages' security rules only need to allow our own API. Only envelopes for
 * our own Sentry project are passed on, and each network can send 30 a minute.
 */
export function registerErrorTunnel(app: Hono<AppEnv>) {
  app.post('/v1/errors', async (c) => {
    const dsn = c.env.SENTRY_DSN
    if (!dsn) return c.body(null, 204)
    const ip = c.req.header('cf-connecting-ip') ?? 'unknown'
    if (c.env.ERRORS_LIMITER && !(await c.env.ERRORS_LIMITER.limit({ key: ip })).success) {
      return apiError(c, 429, 'too_many', 'Too many error reports.')
    }
    if (Number(c.req.header('content-length') ?? 0) > 256_000) {
      return apiError(c, 413, 'too_large', 'That error report is too large.')
    }
    return handleTunnelRequest(c.req.raw, { allowedDsns: [dsn] })
  })
}
