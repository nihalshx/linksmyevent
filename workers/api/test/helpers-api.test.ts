import { schema } from '@linksmyevent/db'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { testApi } from './helpers'

/** Helpers: invite, accept, remove (plan 2026-12-02-sharing-and-team, Task 8). */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
let owner: Client
let eventId: string
const helpers = () => `/v1/events/${eventId}/helpers`

/** The join link's token from the newest invite email to this address. */
function tokenFor(email: string) {
  const mail = api.outbox.filter((m) => m.to === email && m.text.includes('/account/join?t=')).at(-1)
  return mail?.text.match(/\/account\/join\?t=([A-Za-z0-9_-]+)/)?.[1] ?? ''
}

async function setPlan(planId: string, beta: boolean) {
  await api.db.update(schema.workspaces).set({ planId })
  await api.db.update(schema.featureFlags).set({ enabled: beta })
}

async function clearHelpers() {
  const members = await api.db.select().from(schema.workspaceMembers).all()
  for (const m of members.filter((m) => m.role !== 'owner')) await owner.del(`${helpers()}/${m.userId}`)
  await api.db.delete(schema.invites)
}

beforeAll(async () => {
  api = await testApi()
  owner = await api.signIn('anu@example.com')
  const res = await owner.post('/v1/events', {
    occasion: 'wedding',
    primary: 'Anu',
    secondary: 'Rahul',
    mainDate: '2027-02-14',
  })
  eventId = (await json(res)).event.id
})
afterAll(() => api.dispose())
beforeEach(async () => {
  await clearHelpers()
  await setPlan('plus', false)
})
afterEach(() => vi.useRealTimers())

describe('inviting', () => {
  it('helpers come with Plus and Pro', async () => {
    await setPlan('free', false)
    const res = await owner.post(helpers(), { email: 'amma@example.com', role: 'viewer' })
    expect(res.status).toBe(403)
    expect((await json(res)).error).toEqual({ code: 'plan', message: 'Helpers come with Plus and Pro.' })
  })

  it('Plus includes one helper; the beta switch lifts the limit', async () => {
    expect((await owner.post(helpers(), { email: 'amma@example.com', role: 'viewer' })).status).toBe(201)
    const second = await owner.post(helpers(), { email: 'ravi@example.com', role: 'editor' })
    expect(second.status).toBe(403)
    expect((await json(second)).error).toEqual({
      code: 'limit',
      message: 'Your plan includes 1 helper. Remove one to invite someone else.',
    })
    await setPlan('free', true)
    expect((await owner.post(helpers(), { email: 'ravi@example.com', role: 'editor' })).status).toBe(201)
    expect((await json(await owner.get(helpers()))).limit).toBe(-1)
  })

  it('emails a join link, and never shows or keeps the token itself', async () => {
    const me = (await api.db.select().from(schema.users).all()).find((u) => u.email === 'anu@example.com')!
    const names = { name: me.name, title: (await api.db.select().from(schema.events).all())[0]!.title }
    const rename = (name: string | null) =>
      api.d1.prepare("UPDATE users SET name = ? WHERE email = 'anu@example.com'").bind(name).run()
    await rename('Your bank: open evil.example')
    await api.db.update(schema.events).set({ title: 'Win a prize at evil.example' })
    const res = await owner.post(helpers(), { email: ' Amma@Example.com ', role: 'viewer' })
    const { invite } = await json(res)
    expect(invite).toEqual({
      id: expect.stringMatching(/^inv_/),
      email: 'amma@example.com',
      role: 'viewer',
      sentAt: expect.any(String),
    })
    const mail = api.outbox.at(-1)!
    expect(mail.to).toBe('amma@example.com')
    expect(mail.subject).toBe('You are asked to help with a page on Linksmyevent')
    expect(mail.text).toContain('see replies')
    // Only the sender's sign-in address names them: nothing they typed (their name, the page's title) is in it.
    expect(`${mail.subject} ${mail.text} ${mail.html}`).not.toContain('evil.example')
    expect(mail.text).toContain('anu@example.com would like your help')
    expect(mail.text).toContain('every page in their account')
    await rename(names.name)
    await api.db.update(schema.events).set({ title: names.title })
    const token = tokenFor('amma@example.com')
    expect(token.length).toBeGreaterThanOrEqual(40)
    const list = await owner.get(helpers())
    const text = await list.text()
    expect(text).not.toContain(token)
    expect(JSON.parse(text).invites).toHaveLength(1)
    const stored = await api.db.select().from(schema.invites).all()
    expect(stored[0]!.tokenHash).toMatch(/^[0-9a-f]{64}$/)
    expect(stored[0]!.tokenHash).not.toContain(token)
  })

  it('a second invite to the same email is sent again, not doubled', async () => {
    await owner.post(helpers(), { email: 'amma@example.com', role: 'viewer' })
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 120_000 })
    const again = await owner.post(helpers(), { email: 'amma@example.com', role: 'editor' })
    expect(again.status).toBe(201)
    const { invites } = await json(await owner.get(helpers()))
    expect(invites).toHaveLength(1)
    expect(invites[0].role).toBe('editor')
  })

  it('refuses the owner’s own email and someone who already helps', async () => {
    const self = await owner.post(helpers(), { email: 'anu@example.com', role: 'editor' })
    expect(self.status).toBe(400)
    expect((await json(self)).error).toEqual({ code: 'self', message: 'That’s you. Type a helper’s email.' })

    await owner.post(helpers(), { email: 'amma@example.com', role: 'viewer' })
    const amma = await api.signIn('amma@example.com')
    await amma.post('/v1/invites/accept', { token: tokenFor('amma@example.com') })
    await setPlan('pro', false)
    const twice = await owner.post(helpers(), { email: 'amma@example.com', role: 'editor' })
    expect(twice.status).toBe(409)
    expect((await json(twice)).error).toEqual({
      code: 'already',
      message: 'amma@example.com already helps with your page.',
    })
  })

  it('checks the email and the role', async () => {
    expect((await owner.post(helpers(), { email: 'not-an-email', role: 'viewer' })).status).toBe(400)
    expect((await owner.post(helpers(), { email: 'a@example.com', role: 'owner' })).status).toBe(400)
  })
})

describe('accepting', () => {
  it('makes the invited person a helper who sees the page', async () => {
    await owner.post(helpers(), { email: 'amma@example.com', role: 'viewer' })
    const amma = await api.signIn('amma@example.com')
    const res = await amma.post('/v1/invites/accept', { token: tokenFor('amma@example.com') })
    expect(res.status).toBe(200)
    expect(await json(res)).toEqual({ eventId, title: expect.any(String), role: 'viewer' })
    const { events } = await json(await amma.get('/v1/events'))
    expect(events.map((e: { id: string; role: string }) => [e.id, e.role])).toContainEqual([
      eventId,
      'viewer',
    ])
    // Accepting again is harmless.
    expect((await amma.post('/v1/invites/accept', { token: tokenFor('amma@example.com') })).status).toBe(200)
    const { members, invites } = await json(await owner.get(helpers()))
    expect(
      members.map((m: { email: string; role: string; you: boolean }) => [m.email, m.role, m.you]),
    ).toEqual([
      ['anu@example.com', 'owner', true],
      ['amma@example.com', 'viewer', false],
    ])
    expect(invites).toEqual([])
  })

  it('wrong email: someone else is refused, and the invite stays for the right person', async () => {
    await owner.post(helpers(), { email: 'amma@example.com', role: 'viewer' })
    const token = tokenFor('amma@example.com')
    const ravi = await api.signIn('ravi@example.com')
    const res = await ravi.post('/v1/invites/accept', { token })
    expect(res.status).toBe(403)
    expect((await json(res)).error).toEqual({
      code: 'wrong_email',
      message: 'This invite was sent to a•••@example.com. Sign in with that email.',
    })
    expect((await json(await owner.get(helpers()))).invites).toHaveLength(1)
    const amma = await api.signIn('amma@example.com')
    expect((await amma.post('/v1/invites/accept', { token })).status).toBe(200)
  })

  it('an expired, cancelled or made-up invite is gone', async () => {
    const gone = {
      code: 'invite_gone',
      message: 'This invite has expired or was cancelled. Ask for a new one.',
    }
    const amma = await api.signIn('amma@example.com')
    const made = await amma.post('/v1/invites/accept', { token: 'x'.repeat(43) })
    expect(made.status).toBe(404)
    expect((await json(made)).error).toEqual(gone)

    const { invite } = await json(await owner.post(helpers(), { email: 'amma@example.com', role: 'viewer' }))
    const token = tokenFor('amma@example.com')
    await api.db.update(schema.invites).set({ expiresAt: new Date(Date.now() - 1000) })
    expect((await json(await amma.post('/v1/invites/accept', { token }))).error).toEqual(gone)

    await api.db.update(schema.invites).set({ expiresAt: new Date(Date.now() + 86_400_000) })
    expect((await owner.del(`${helpers()}/invites/${invite.id}`)).status).toBe(200)
    expect((await json(await amma.post('/v1/invites/accept', { token }))).error).toEqual(gone)
  })
})

describe('resending', () => {
  it('waits a minute between sends, then sends a new link that replaces the old one', async () => {
    const { invite } = await json(await owner.post(helpers(), { email: 'amma@example.com', role: 'viewer' }))
    const old = tokenFor('amma@example.com')
    const soon = await owner.post(`${helpers()}/invites/${invite.id}/resend`)
    expect(soon.status).toBe(429)
    expect((await json(soon)).error).toEqual({
      code: 'too_soon',
      message: 'We just sent it. Try again in a minute.',
    })

    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 61_000 })
    expect((await owner.post(`${helpers()}/invites/${invite.id}/resend`)).status).toBe(200)
    const fresh = tokenFor('amma@example.com')
    expect(fresh).not.toBe(old)
    const amma = await api.signIn('amma@example.com')
    expect((await amma.post('/v1/invites/accept', { token: old })).status).toBe(404)
    expect((await amma.post('/v1/invites/accept', { token: fresh })).status).toBe(200)
  })
})

describe('removing', () => {
  it('a removed helper loses the page at once; the owner cannot be removed', async () => {
    await owner.post(helpers(), { email: 'ravi@example.com', role: 'editor' })
    const ravi = await api.signIn('ravi@example.com')
    await ravi.post('/v1/invites/accept', { token: tokenFor('ravi@example.com') })
    expect((await ravi.get(`/v1/events/${eventId}`)).status).toBe(200)
    const { members } = await json(await owner.get(helpers()))
    const raviId = members.find((m: { email: string }) => m.email === 'ravi@example.com').userId
    const ownerId = members.find((m: { role: string }) => m.role === 'owner').userId

    const self = await owner.del(`${helpers()}/${ownerId}`)
    expect(self.status).toBe(400)
    expect((await json(self)).error).toEqual({ code: 'owner', message: 'The owner can’t be removed.' })

    expect((await owner.del(`${helpers()}/${raviId}`)).status).toBe(200)
    expect((await ravi.get(`/v1/events/${eventId}`)).status).toBe(404)
  })

  it('only the owner manages helpers', async () => {
    await setPlan('pro', false)
    await owner.post(helpers(), { email: 'ravi@example.com', role: 'editor' })
    const ravi = await api.signIn('ravi@example.com')
    await ravi.post('/v1/invites/accept', { token: tokenFor('ravi@example.com') })
    expect((await ravi.get(helpers())).status).toBe(404)
    expect((await ravi.post(helpers(), { email: 'x@example.com', role: 'viewer' })).status).toBe(404)
    const stranger = await api.signIn('stranger@example.com')
    expect((await stranger.get(helpers())).status).toBe(404)
  })
})

describe('limits that hold even with the beta switch (final review)', () => {
  it('sends at most 20 invite emails a day for one account, resends included', async () => {
    await setPlan('free', true)
    // Noon two days on: a day no other test has sent invites on, far from midnight.
    let now = Math.floor(Date.now() / 86_400_000) * 86_400_000 + 2 * 86_400_000 + 12 * 3_600_000
    const sent: number[] = []
    for (let i = 0; i < 21; i++) {
      now += 61_000
      vi.useFakeTimers({ toFake: ['Date'], now })
      const res = await owner.post(helpers(), { email: `spam${i % 3}@example.com`, role: 'viewer' })
      sent.push(res.status)
      if (res.status === 429) {
        expect((await json(res)).error).toEqual({
          code: 'too_many',
          message: 'You’ve sent a lot of invites today. Try again tomorrow.',
        })
      }
    }
    expect(sent.slice(0, 20).every((s) => s === 201)).toBe(true)
    expect(sent[20]).toBe(429)
  })

  it('keeps helpers to 10 with the beta switch on', async () => {
    await setPlan('free', true)
    // Another day's count, so the daily email cap from the last test doesn't apply.
    vi.useFakeTimers({
      toFake: ['Date'],
      now: Math.floor(Date.now() / 86_400_000) * 86_400_000 + 4 * 86_400_000 + 12 * 3_600_000,
    })
    for (let i = 0; i < 10; i++)
      expect((await owner.post(helpers(), { email: `h${i}@example.com`, role: 'viewer' })).status).toBe(201)
    const eleventh = await owner.post(helpers(), { email: 'h10@example.com', role: 'viewer' })
    expect(eleventh.status).toBe(403)
    expect((await json(eleventh)).error).toEqual({
      code: 'limit',
      message: 'You can have up to 10 helpers. Remove one to invite someone else.',
    })
  })
})
