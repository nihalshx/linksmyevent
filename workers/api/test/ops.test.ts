import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { nightlyBackup, OPS_KEYS, type BackupStatus } from '../src/ops'
import { APP, ADMIN, testApi } from './helpers'

type Api = Awaited<ReturnType<typeof testApi>>
let api: Api
beforeAll(async () => {
  api = await testApi()
})
afterAll(() => api.dispose())
afterEach(() => vi.unstubAllGlobals())

describe('nightly backup job', () => {
  it('backs up to the BACKUPS bucket and records how it went', async () => {
    const env = { ...api.env, BACKUPS: api.r2 }
    const status = await nightlyBackup(env, new Date('2026-11-27T20:17:00Z'))
    expect(status).toMatchObject({ ok: true, key: 'd1/2026-11-27T20-17-00-000Z.sql.gz', removed: 0 })
    expect(await api.r2.head('d1/2026-11-27T20-17-00-000Z.sql.gz')).not.toBeNull()
    expect(await api.kv.get(OPS_KEYS.backup, 'json')).toEqual(status)
  })

  it('records a failure, keeps the last good backup, and throws so Sentry hears', async () => {
    await expect(
      nightlyBackup({ ...api.env, BACKUPS: undefined }, new Date('2026-11-28T20:17:00Z')),
    ).rejects.toThrow('BACKUPS bucket is not bound')
    const status = (await api.kv.get<BackupStatus>(OPS_KEYS.backup, 'json'))!
    expect(status).toMatchObject({ ok: false, at: '2026-11-28T20:17:00.000Z', lastGood: { ok: true } })
  })
})

describe('error reports from the apps (POST /v1/errors)', () => {
  const DSN = 'https://publickey@o123.ingest.sentry.io/456'
  const envelope = (dsn: string) =>
    `${JSON.stringify({ dsn, sent_at: new Date().toISOString() })}\n${JSON.stringify({ type: 'event' })}\n${JSON.stringify({ message: 'x' })}`
  const send = (body: string, env = api.env, origin = APP) =>
    api.app.request(
      'http://localhost:8787/v1/errors',
      {
        method: 'POST',
        headers: {
          origin,
          'content-type': 'text/plain;charset=UTF-8',
          'content-length': String(body.length),
        },
        body,
      },
      env,
    )

  it('drops reports quietly when Sentry is not set up', async () => {
    expect((await send(envelope(DSN))).status).toBe(204)
  })

  it('passes our own project’s reports to Sentry, from the app and the admin panel', async () => {
    const forwarded: string[] = []
    vi.stubGlobal(
      'fetch',
      async (url: string) => (forwarded.push(String(url)), new Response('{}', { status: 200 })),
    )
    const env = { ...api.env, SENTRY_DSN: DSN }
    expect((await send(envelope(DSN), env)).status).toBe(200)
    expect((await send(envelope(DSN), env, ADMIN)).status).toBe(200)
    expect(forwarded).toHaveLength(2)
    expect(forwarded[0]).toContain('https://o123.ingest.sentry.io/api/456/envelope/')
  })

  it('refuses reports for any other Sentry project, and other sites', async () => {
    const env = { ...api.env, SENTRY_DSN: DSN }
    const res = await send(envelope('https://other@o9.ingest.sentry.io/9'), env)
    expect(res.status).toBeGreaterThanOrEqual(400)
    expect((await send(envelope(DSN), env, 'https://evil.example')).status).toBe(403)
  })

  it('limits how many reports one network can send', async () => {
    const env = { ...api.env, SENTRY_DSN: DSN, ERRORS_LIMITER: { limit: async () => ({ success: false }) } }
    expect((await send(envelope(DSN), env)).status).toBe(429)
  })
})
