import { schema } from '@linksmyevent/db'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { testApi } from './helpers'

/** Free's 2 functions and the password page (plan 2026-12-03-plan-limits, Task 3). */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
let couple: Client

async function setPlan(planId: string, beta = false) {
  await api.db.update(schema.workspaces).set({ planId })
  await api.db.update(schema.featureFlags).set({ enabled: beta })
}

const fn = (n: number) => ({
  id: `fn_function000${n}`,
  name: `Function ${n}`,
  startsAt: `2027-02-1${n}T10:30:00+05:30`,
  venueName: 'Bolgatty Palace',
  rsvpEnabled: true,
})

async function newPage(functions: number) {
  const created = await json(
    await couple.addPage({
      occasion: 'wedding',
      primary: 'Anu',
      secondary: 'Rahul',
      mainDate: '2027-02-14',
    }),
  )
  const content = created.event.content
  content.functions = Array.from({ length: functions }, (_, i) => fn(i + 1))
  const saved = await json(await couple.put(`/v1/events/${created.event.id}/content`, { content }))
  return saved.event as { id: string; content: any }
}
const publish = (id: string) => couple.post(`/v1/events/${id}/publish`)
const view = async (who: Client, id: string) => (await json(await who.get(`/v1/events/${id}`))).event

beforeAll(async () => {
  api = await testApi()
  couple = await api.signIn('anu@example.com')
})
afterAll(() => api.dispose())
beforeEach(async () => {
  // One live page on Free: start each test with none live.
  await api.db.update(schema.events).set({ status: 'draft' })
  await setPlan('free')
})

describe('Free pages have 2 functions', () => {
  it('refuses to publish a Free page with 3 functions', async () => {
    const page = await newPage(3)
    const res = await publish(page.id)
    expect(res.status).toBe(403)
    expect((await json(res)).error).toEqual({
      code: 'limit_reached',
      message: 'Free pages have 2 functions. Remove one, or choose Plus to keep them all.',
    })
    expect((await view(couple, page.id)).status).toBe('draft')
  })

  it('publishes a Free page with 2 functions', async () => {
    expect((await publish((await newPage(2)).id)).status).toBe(200)
  })

  it('publishes a Plus page with 5 functions', async () => {
    await setPlan('plus')
    expect((await publish((await newPage(5)).id)).status).toBe(200)
  })

  it('still saves the draft of a live Free page that has 3 functions', async () => {
    await setPlan('free', true)
    const page = await newPage(3)
    expect((await publish(page.id)).status).toBe(200)
    await setPlan('free')
    const content = { ...page.content, story: { text: 'We met at a wedding.' } }
    expect((await couple.put(`/v1/events/${page.id}/content`, { content })).status).toBe(200)
    expect((await publish(page.id)).status).toBe(403)
    expect((await view(couple, page.id)).status).toBe('live')
  })

  it('publishes 3 functions on Free while the beta switch is on', async () => {
    await setPlan('free', true)
    expect((await publish((await newPage(3)).id)).status).toBe(200)
  })
})

describe('the password page comes with Plus', () => {
  const setPassword = (id: string, password: string | null) =>
    couple.put(`/v1/events/${id}/password`, { password })

  it('refuses a password on Free', async () => {
    const page = await newPage(1)
    const res = await setPassword(page.id, 'marigold')
    expect(res.status).toBe(403)
    expect((await json(res)).error).toEqual({
      code: 'plan',
      message: 'A password page comes with a paid plan.',
    })
    expect((await view(couple, page.id)).hasPassword).toBe(false)
  })

  it('sets a password on Plus', async () => {
    await setPlan('plus')
    const page = await newPage(1)
    const res = await setPassword(page.id, 'marigold')
    expect(res.status).toBe(200)
    expect((await json(res)).event.hasPassword).toBe(true)
  })

  it('lets Free remove a password it already has', async () => {
    await setPlan('plus')
    const page = await newPage(1)
    await setPassword(page.id, 'marigold')
    await setPlan('free')
    const res = await setPassword(page.id, null)
    expect(res.status).toBe(200)
    expect((await json(res)).event.hasPassword).toBe(false)
  })
})

describe('the account is told its limits', () => {
  it('shows Free its limits, and none while the beta switch is on', async () => {
    const page = await newPage(1)
    expect((await view(couple, page.id)).limits).toEqual({
      functions: 2,
      passwordPage: false,
      replies: 50,
      badge: true,
    })
    await setPlan('free', true)
    expect((await view(couple, page.id)).limits).toEqual({
      functions: null,
      passwordPage: true,
      replies: null,
      // The badge follows the plan, even while the beta switch is on.
      badge: true,
    })
  })

  it('shows a helper the limits of the account the page belongs to', async () => {
    await setPlan('plus')
    const page = await newPage(1)
    await couple.post(`/v1/events/${page.id}/helpers`, { email: 'meera@example.com', role: 'editor' })
    const token =
      api.outbox
        .filter((m) => m.to === 'meera@example.com')
        .at(-1)
        ?.text.match(/\/account\/join\?t=([A-Za-z0-9_-]+)/)?.[1] ?? ''
    const helper = await api.signIn('meera@example.com')
    await helper.post('/v1/invites/accept', { token })
    // Only the owner's account is on Plus; the helper's own account is Free.
    await api.db.update(schema.workspaces).set({ planId: 'free' })
    const all = await api.db.select().from(schema.events).all()
    const ownerWs = all.find((e) => e.id === page.id)!.workspaceId
    await api.d1.prepare("UPDATE workspaces SET plan_id = 'plus' WHERE id = ?").bind(ownerWs).run()
    expect((await view(helper, page.id)).limits).toEqual({
      functions: null,
      passwordPage: true,
      replies: null,
      badge: false,
    })
  })
})
