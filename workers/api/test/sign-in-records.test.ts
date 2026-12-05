import { beforeAll, describe, expect, it } from 'vitest'
import { cleanSignIns } from '../src/ops'
import { testApi } from './helpers'

/**
 * Sign-in records (the device's internet address and browser, kept to keep accounts safe) are kept for one
 * year after they end, as the privacy page says (legal review, 5 Dec 2026), then deleted by the nightly job.
 */
let api: Awaited<ReturnType<typeof testApi>>
const DAY = 86_400_000

beforeAll(async () => {
  api = await testApi()
})

describe('sign-in records', () => {
  it('deletes the ones that ended more than a year ago and keeps the rest', async () => {
    const now = new Date('2027-06-01T00:00:00Z')
    await api.d1
      .prepare(
        "INSERT INTO users (id, email, name, email_verified, created_at, updated_at) VALUES ('usr_old1', 'old@example.com', '', 1, ?1, ?1)",
      )
      .bind(new Date(now.getTime() - 800 * DAY).toISOString())
      .run()
    const add = (id: string, endedDaysAgo: number) =>
      api.d1
        .prepare(
          "INSERT INTO sessions (id, token, user_id, expires_at, ip_address, user_agent, created_at, updated_at) VALUES (?1, ?1, 'usr_old1', ?2, '203.0.113.7', 'test', ?2, ?2)",
        )
        .bind(id, new Date(now.getTime() - endedDaysAgo * DAY).toISOString())
        .run()
    await add('ses_old', 366)
    await add('ses_recent', 30)
    await add('ses_open', -10)

    expect(await cleanSignIns(api.env, now)).toBe(1)
    const left = await api.d1
      .prepare("SELECT id FROM sessions WHERE user_id = 'usr_old1' ORDER BY id")
      .all<{ id: string }>()
    expect(left.results.map((r) => r.id)).toEqual(['ses_open', 'ses_recent'])
  })
})
