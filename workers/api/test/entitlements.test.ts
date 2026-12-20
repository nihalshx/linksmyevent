import { PLAN_LIMITS } from '@linksmyevent/content'
import { schema } from '@linksmyevent/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { limitsFor } from '../src/entitlements'
import { testApi } from './helpers'

/** Every plan check asks one helper (plan 2026-12-03-plan-limits, Task 2). */

type Api = Awaited<ReturnType<typeof testApi>>
let api: Api
let ws: string

async function setPlan(planId: string, beta: boolean) {
  await api.db.update(schema.workspaces).set({ planId })
  await api.db.update(schema.featureFlags).set({ enabled: beta })
}

beforeAll(async () => {
  api = await testApi()
  await api.signIn('anu@example.com')
  ws = (await api.db.select().from(schema.workspaces).all())[0]!.id
})
afterAll(() => api.dispose())

describe('limitsFor', () => {
  it('gives the limits of the account’s plan', async () => {
    await setPlan('plus', false)
    expect(await limitsFor(api.db, ws)).toEqual(PLAN_LIMITS.plus)
  })

  it('is Free for an account whose plan we do not know', async () => {
    await setPlan('business', false)
    expect(await limitsFor(api.db, ws)).toEqual(PLAN_LIMITS.free)
    // Pro is gone (owner, Dec 2026): a row that still says it gets Free's limits.
    await setPlan('pro', false)
    expect(await limitsFor(api.db, ws)).toEqual(PLAN_LIMITS.free)
  })

  it('is Free for an account that does not exist', async () => {
    await setPlan('plus', false)
    expect(await limitsFor(api.db, 'wsp_missing')).toEqual(PLAN_LIMITS.free)
  })

  it('lifts the limits while the beta switch is on', async () => {
    await setPlan('free', true)
    const limits = await limitsFor(api.db, ws)
    expect(limits.livePages).toBeNull()
    expect(limits.passwordPage).toBe(true)
    expect(limits.badge).toBe(true)
  })
})
