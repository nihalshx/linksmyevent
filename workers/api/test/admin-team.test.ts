import { schema } from '@linksmyevent/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ADMIN, staffClient, testApi } from './helpers'

/** Design team accounts (plan 2026-12-02-studio-editor-and-team, Task 6; board StudioTeam). */

type Api = Awaited<ReturnType<typeof testApi>>
type Staff = Awaited<ReturnType<typeof staffClient>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
let owner: Staff
let designer: Staff

const staffOf = async (email: string) => {
  const user = (await api.db.select().from(schema.users).all()).find((u) => u.email === email)
  return user ? (await api.db.select().from(schema.staff).all()).find((s) => s.userId === user.id) : undefined
}

/** Invites someone and returns the token from the email's link. */
async function invite(email: string, role: 'designer' | 'lead_reviewer' = 'designer') {
  const res = await owner.post('/v1/admin/team/invites', { email, role })
  expect(res.status).toBe(201)
  const mail = api.outbox.at(-1)!
  expect(mail.to).toBe(email)
  return /\/join\?t=([A-Za-z0-9_-]+)/.exec(mail.text)![1]!
}

beforeAll(async () => {
  api = await testApi()
  owner = await staffClient(api, 'owner@linksmyevent.com', 'super_admin')
  designer = await staffClient(api, 'meenakshi@linksmyevent.com', 'designer')
})
afterAll(() => api.dispose())

describe('inviting and joining', () => {
  let joelStaffId: string

  it('emails a one-time link; only its hash is kept', async () => {
    const token = await invite('joel@linksmyevent.com')
    expect(api.outbox.at(-1)!.text).toContain(`${ADMIN}/join?t=`)
    expect(api.outbox.at(-1)!.subject).toBe('You’re invited to the Linksmyevent design team')
    const rows = await api.db.select().from(schema.staffInvites).all()
    expect(rows).toHaveLength(1)
    expect(rows[0]!.tokenHash).toMatch(/^[0-9a-f]{64}$/)
    expect(rows[0]!.tokenHash).not.toBe(token)
    const { invites } = await json(await owner.get('/v1/admin/team'))
    expect(invites).toEqual([expect.objectContaining({ email: 'joel@linksmyevent.com', role: 'designer' })])
  })

  it('joins with that email, then asks for 2-step login', async () => {
    const token = await invite('joel@linksmyevent.com')
    expect(await api.db.select().from(schema.staffInvites).all()).toHaveLength(1)
    const joel = await api.signIn('joel@linksmyevent.com', ADMIN)
    const res = await joel.post('/v1/admin/team/accept', { token })
    expect(res.status).toBe(200)
    const row = (await staffOf('joel@linksmyevent.com'))!
    expect(row).toMatchObject({ role: 'designer', twoFactorEnabled: false })
    joelStaffId = row.id
    expect((await json(await joel.get('/v1/admin/templates'))).error.code).toBe('two_step_required')

    const again = await joel.post('/v1/admin/team/accept', { token })
    expect(again.status).toBe(410)
    expect((await json(again)).error.message).toBe('This invite was already used.')
    const audit = (await api.db.select().from(schema.auditLog).all()).map((a) => a.action)
    expect(audit).toEqual(expect.arrayContaining(['team.invite', 'team.join']))
  })

  it('refuses an expired invite', async () => {
    const token = await invite('sana@linksmyevent.com')
    await api.d1
      .prepare("UPDATE staff_invites SET expires_at = ? WHERE email = 'sana@linksmyevent.com'")
      .bind(new Date(Date.now() - 1000).toISOString())
      .run()
    const sana = await api.signIn('sana@linksmyevent.com', ADMIN)
    const res = await sana.post('/v1/admin/team/accept', { token })
    expect(res.status).toBe(410)
    expect((await json(res)).error.message).toBe('This invite has expired. Ask for a new one.')
    expect(await staffOf('sana@linksmyevent.com')).toBeUndefined()
  })

  it('refuses someone signed in with another email', async () => {
    const token = await invite('ravi@linksmyevent.com')
    const other = await api.signIn('other@linksmyevent.com', ADMIN)
    const res = await other.post('/v1/admin/team/accept', { token })
    expect(res.status).toBe(403)
    expect((await json(res)).error.message).toBe(
      'This invite is for another email address. Sign in with that one.',
    )
    expect(await staffOf('other@linksmyevent.com')).toBeUndefined()
  })

  it('a new invite to the same email replaces the old link', async () => {
    const first = await invite('asha@linksmyevent.com')
    await invite('asha@linksmyevent.com')
    const asha = await api.signIn('asha@linksmyevent.com', ADMIN)
    const res = await asha.post('/v1/admin/team/accept', { token: first })
    expect(res.status).toBe(404)
    expect((await json(res)).error.message).toBe('This invite link isn’t valid. Ask for a new one.')
  })

  it('won’t invite someone already on the team', async () => {
    const res = await owner.post('/v1/admin/team/invites', {
      email: 'meenakshi@linksmyevent.com',
      role: 'designer',
    })
    expect(res.status).toBe(409)
    expect((await json(res)).error.message).toBe('This person is already on the team.')
  })

  it('changes a role, and removing someone ends their access', async () => {
    const res = await owner.patch(`/v1/admin/team/${joelStaffId}`, { role: 'lead_reviewer' })
    expect(res.status).toBe(200)
    const joel = await api.signIn('joel@linksmyevent.com', ADMIN)
    expect((await json(await joel.get('/v1/admin/me'))).can['templates.publish']).toBe(true)
    expect((await owner.patch(`/v1/admin/team/${joelStaffId}`, { role: 'super_admin' })).status).toBe(400)

    expect((await owner.del(`/v1/admin/team/${joelStaffId}`)).status).toBe(200)
    const after = await joel.get('/v1/admin/me')
    expect(after.status).toBe(403)
    expect((await json(after)).error.code).toBe('not_staff')
    const { members } = await json(await owner.get('/v1/admin/team'))
    expect(members.map((m: { email: string }) => m.email)).not.toContain('joel@linksmyevent.com')
  })

  it('never removes a super admin from here', async () => {
    const me = (await staffOf('owner@linksmyevent.com'))!
    const res = await owner.del(`/v1/admin/team/${me.id}`)
    expect(res.status).toBe(404)
  })

  it('cancels a pending invite', async () => {
    const { invites } = await json(await owner.get('/v1/admin/team'))
    const sana = invites.find((i: { email: string }) => i.email === 'sana@linksmyevent.com')
    expect((await owner.del(`/v1/admin/team/invites/${sana.id}`)).status).toBe(200)
    const left = (await json(await owner.get('/v1/admin/team'))).invites
    expect(left.map((i: { email: string }) => i.email)).not.toContain('sana@linksmyevent.com')
  })

  it('is for the super admin only', async () => {
    expect((await designer.get('/v1/admin/team')).status).toBe(403)
    expect(
      (await designer.post('/v1/admin/team/invites', { email: 'x@linksmyevent.com', role: 'designer' }))
        .status,
    ).toBe(403)
  })
})
