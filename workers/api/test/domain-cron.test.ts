import { createDb, insertDomain, updateDomain } from '@linksmyevent/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { checkPendingDomains, DOMAIN_CRON } from '../src/domains/cron'
import { testApi } from './helpers'

/** The 10-minute check of own domains (plan 2026-12-02-sharing-and-team, Task 5). */

let api: Awaited<ReturnType<typeof testApi>>
const asked: string[] = []
const cfFetch = (async (input: RequestInfo | URL) => {
  const id = String(input).split('/').pop()!
  asked.push(id)
  if (id === 'cf_broken') return Response.json({ success: false, errors: [{ code: 10000 }] }, { status: 500 })
  return Response.json({
    success: true,
    errors: [],
    result: { id, status: 'active', ssl: { status: 'active' } },
  })
}) as typeof fetch

beforeAll(async () => {
  api = await testApi()
  api.env.CF_SAAS_TOKEN = 't'
  api.env.CF_ZONE_ID = 'zone1'
  const owner = await api.signIn('cron@example.com')
  const ids: string[] = []
  for (const primary of ['Anu', 'Meera', 'Devi']) {
    const res = await owner.post('/v1/events', { occasion: 'wedding', primary, mainDate: '2027-02-14' })
    ids.push(((await res.json()) as { event: { id: string } }).event.id)
  }
  const db = createDb(api.env.DB)
  await insertDomain(db, { eventId: ids[0]!, hostname: 'www.broken.in', cfHostnameId: 'cf_broken' })
  await insertDomain(db, { eventId: ids[1]!, hostname: 'www.meera.in', cfHostnameId: 'cf_meera' })
  const live = await insertDomain(db, { eventId: ids[2]!, hostname: 'www.devi.in', cfHostnameId: 'cf_devi' })
  await updateDomain(db, live.id, { status: 'active' })
})
afterAll(() => api.dispose())

describe('checkPendingDomains', () => {
  it('runs every 10 minutes', () => {
    expect(DOMAIN_CRON).toBe('*/10 * * * *')
  })

  it('checks the waiting addresses, skips live ones, and one failure does not stop the rest', async () => {
    const result = await checkPendingDomains(api.env, { fetch: cfFetch, sendEmail: async () => {} })
    expect(result).toEqual({ checked: 1, failed: 1 })
    expect(asked.sort()).toEqual(['cf_broken', 'cf_meera'])
    expect(await api.kv.get('host:www.meera.in')).not.toBeNull()
  })

  it('without the token, checks nothing', async () => {
    delete api.env.CF_SAAS_TOKEN
    expect(await checkPendingDomains(api.env, { fetch: cfFetch, sendEmail: async () => {} })).toEqual({
      checked: 0,
      failed: 0,
    })
  })
})
