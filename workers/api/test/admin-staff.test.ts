import { changeStaffRole, removeStaff, schema } from '@linksmyevent/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ADMIN, staffClient, testApi } from './helpers'

/** The team (every staff role) and the switches, in admin instead of `pnpm staff` and `pnpm flag`. */

type Api = Awaited<ReturnType<typeof testApi>>
type Staff = Awaited<ReturnType<typeof staffClient>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
let owner: Staff
let support: Staff

const userOf = async (email: string) =>
  (await api.db.select().from(schema.users).all()).find((u) => u.email === email)
const staffOf = async (email: string) => {
  const user = await userOf(email)
  return user ? (await api.db.select().from(schema.staff).all()).find((s) => s.userId === user.id) : undefined
}
const audits = async () => api.db.select().from(schema.auditLog).all()
const lastAudit = async () => (await audits()).at(-1)!

/** A second super admin who has passed 2-step login. */
async function secondSuperAdmin(email: string) {
  const client = await api.signIn(email, ADMIN)
  const user = (await userOf(email))!
  await api.db
    .insert(schema.staff)
    .values({ id: 'stf_superadmin0002', userId: user.id, role: 'super_admin', twoFactorEnabled: true })
  const session = (await api.db.select().from(schema.sessions).all())
    .filter((s) => s.userId === user.id)
    .at(-1)!
  await api.kv.put(`staff2fa:${session.id}`, '1')
  return client
}

beforeAll(async () => {
  api = await testApi()
  owner = await staffClient(api, 'owner@linksmyevent.com', 'super_admin')
  support = await staffClient(api, 'asha@linksmyevent.com', 'support')
})
afterAll(() => api.dispose())

describe('who may open it', () => {
  it('tells the admin app who can manage the team and the switches', async () => {
    expect((await json(await owner.get('/v1/admin/me'))).can).toMatchObject({
      'staff.manage': true,
      'flags.manage': true,
    })
    expect((await json(await support.get('/v1/admin/me'))).can).toMatchObject({
      'staff.manage': false,
      'flags.manage': false,
    })
  })

  it('refuses everyone but a super admin', async () => {
    const calls = [
      support.get('/v1/admin/staff'),
      support.post('/v1/admin/staff', { email: 'x@linksmyevent.com', role: 'support' }),
      support.patch('/v1/admin/staff/stf_superadmin0001', { role: 'support' }),
      support.del('/v1/admin/staff/stf_superadmin0001'),
      support.post('/v1/admin/staff/stf_superadmin0001/reset-2step'),
      support.get('/v1/admin/flags'),
      support.put('/v1/admin/flags/beta_unlimited', { enabled: false }),
    ]
    for (const res of await Promise.all(calls)) {
      expect(res.status).toBe(403)
      expect((await json(res)).error.code).toBe('not_allowed')
    }
    expect((await staffOf('owner@linksmyevent.com'))!.role).toBe('super_admin')
    expect(await audits()).toHaveLength(0)
  })
})

describe('the team', () => {
  let raviId: string

  it('lists everyone on the staff, with no secrets', async () => {
    await api.db.update(schema.staff).set({ totpSecret: 'sealed-secret-value' })
    const res = await owner.get('/v1/admin/staff')
    expect(res.status).toBe(200)
    const text = await res.clone().text()
    expect(text).not.toContain('sealed-secret-value')
    expect(text).not.toMatch(/totp|secret/i)
    const { staff } = await json(res)
    expect(staff).toEqual([
      expect.objectContaining({
        staffId: 'stf_superadmin0001',
        email: 'owner@linksmyevent.com',
        role: 'super_admin',
        twoFactorEnabled: true,
        you: true,
      }),
      expect.objectContaining({ email: 'asha@linksmyevent.com', role: 'support', you: false }),
    ])
  })

  it('won’t add someone who has never signed in', async () => {
    const res = await owner.post('/v1/admin/staff', { email: 'nobody@linksmyevent.com', role: 'support' })
    expect(res.status).toBe(404)
    expect(await json(res)).toEqual({
      error: {
        code: 'never_signed_in',
        message:
          'Nobody has signed in with this email yet. Ask them to sign in once at admin.linksmyevent.com, then add them here.',
      },
    })
  })

  it('checks the email and the role', async () => {
    const bad = await owner.post('/v1/admin/staff', { email: 'not an email', role: 'support' })
    expect(bad.status).toBe(400)
    expect((await json(bad)).error.message).toBe('Please check the email address.')
    const role = await owner.post('/v1/admin/staff', { email: 'ravi@linksmyevent.com', role: 'boss' })
    expect(role.status).toBe(400)
    expect((await json(role)).error.message).toBe('Please choose a role.')
  })

  it('adds a person who has signed in once; they set up 2-step login next', async () => {
    const ravi = await api.signIn('ravi@linksmyevent.com', ADMIN)
    expect((await ravi.get('/v1/admin/me')).status).toBe(403)
    const res = await owner.post('/v1/admin/staff', { email: ' Ravi@Linksmyevent.com ', role: 'moderator' })
    expect(res.status).toBe(201)
    const row = (await staffOf('ravi@linksmyevent.com'))!
    raviId = row.id
    expect(row).toMatchObject({ role: 'moderator', twoFactorEnabled: false, totpSecret: null })
    expect((await json(res)).staff).toEqual({
      staffId: raviId,
      email: 'ravi@linksmyevent.com',
      role: 'moderator',
    })
    const me = await json(await ravi.get('/v1/admin/me'))
    expect(me.staff).toEqual({ role: 'moderator', twoFactorEnabled: false })
    expect(await lastAudit()).toMatchObject({
      staffId: 'stf_superadmin0001',
      action: 'staff.add',
      targetType: 'staff',
      targetId: raviId,
      details: { role: 'moderator' },
    })
  })

  it('won’t add someone twice', async () => {
    const res = await owner.post('/v1/admin/staff', { email: 'ravi@linksmyevent.com', role: 'support' })
    expect(res.status).toBe(409)
    expect((await json(res)).error.message).toBe(
      'This person is already on the team. Change their role in the list.',
    )
    expect((await staffOf('ravi@linksmyevent.com'))!.role).toBe('moderator')
  })

  it('changes a role', async () => {
    const res = await owner.patch(`/v1/admin/staff/${raviId}`, { role: 'finance' })
    expect(res.status).toBe(200)
    expect((await staffOf('ravi@linksmyevent.com'))!.role).toBe('finance')
    expect(await lastAudit()).toMatchObject({
      action: 'staff.role',
      targetType: 'staff',
      targetId: raviId,
      details: { role: 'finance', from: 'moderator' },
    })
    expect((await owner.patch(`/v1/admin/staff/${raviId}`, { role: 'boss' })).status).toBe(400)
    expect((await owner.patch('/v1/admin/staff/stf_nobody', { role: 'support' })).status).toBe(404)
  })

  it('resets 2-step login, so the person sets it up again', async () => {
    await api.db
      .update(schema.staff)
      .set({ twoFactorEnabled: true, totpSecret: 'sealed-secret-value', totpLastStep: 5, codeFails: 5 })
    const res = await owner.post(`/v1/admin/staff/${raviId}/reset-2step`)
    expect(res.status).toBe(200)
    expect(await res.clone().text()).not.toContain('sealed-secret-value')
    expect(await staffOf('ravi@linksmyevent.com')).toMatchObject({
      twoFactorEnabled: false,
      totpSecret: null,
      totpLastStep: null,
      codeFails: 0,
    })
    // Nobody else's is touched.
    expect((await staffOf('asha@linksmyevent.com'))!.twoFactorEnabled).toBe(true)
    const entry = await lastAudit()
    expect(entry).toMatchObject({ action: 'staff.reset_two_step', targetType: 'staff', targetId: raviId })
    expect(JSON.stringify(entry)).not.toContain('sealed-secret-value')
    expect((await owner.post('/v1/admin/staff/stf_nobody/reset-2step')).status).toBe(404)
  })

  it('removing someone ends their access; the row stays for the audit log', async () => {
    const res = await owner.del(`/v1/admin/staff/${raviId}`)
    expect(res.status).toBe(200)
    const row = (await staffOf('ravi@linksmyevent.com'))!
    expect(row.removedAt).toBeTruthy()
    const ravi = await api.signIn('ravi@linksmyevent.com', ADMIN)
    expect((await json(await ravi.get('/v1/admin/me'))).error.code).toBe('not_staff')
    expect(await lastAudit()).toMatchObject({ action: 'staff.remove', targetType: 'staff', targetId: raviId })
    const { staff } = await json(await owner.get('/v1/admin/staff'))
    expect(staff.map((s: { email: string }) => s.email)).not.toContain('ravi@linksmyevent.com')
    expect((await owner.del(`/v1/admin/staff/${raviId}`)).status).toBe(404)
  })

  it('adds a removed person back, starting 2-step login again', async () => {
    const res = await owner.post('/v1/admin/staff', { email: 'ravi@linksmyevent.com', role: 'support' })
    expect(res.status).toBe(201)
    expect(await staffOf('ravi@linksmyevent.com')).toMatchObject({
      id: raviId,
      role: 'support',
      removedAt: null,
      twoFactorEnabled: false,
      totpSecret: null,
    })
  })

  it('the audit log names the person the change was made on', async () => {
    const { entries } = await json(await owner.get('/v1/admin/audit?targetType=staff'))
    const add = entries.find((e: { action: string }) => e.action === 'staff.add')
    expect(add).toMatchObject({
      staffEmail: 'owner@linksmyevent.com',
      targetId: raviId,
      targetLabel: 'ravi@linksmyevent.com',
    })
  })
})

describe('yourself and the last super admin', () => {
  it('you can’t remove yourself or change your own role', async () => {
    const before = (await audits()).length
    const lower = await owner.patch('/v1/admin/staff/stf_superadmin0001', { role: 'support' })
    expect(lower.status).toBe(409)
    expect(await json(lower)).toEqual({
      error: {
        code: 'own_account',
        message: 'You can’t change your own role. Ask another super admin.',
      },
    })
    const remove = await owner.del('/v1/admin/staff/stf_superadmin0001')
    expect(remove.status).toBe(409)
    expect(await json(remove)).toEqual({
      error: {
        code: 'own_account',
        message: 'You can’t remove yourself. Ask another super admin.',
      },
    })
    expect(await staffOf('owner@linksmyevent.com')).toMatchObject({ role: 'super_admin', removedAt: null })
    expect(await audits()).toHaveLength(before)
  })

  it('another super admin can be lowered or removed while one is left', async () => {
    const second = await secondSuperAdmin('second@linksmyevent.com')
    // The second one can't push themselves out either.
    expect((await second.del('/v1/admin/staff/stf_superadmin0002')).status).toBe(409)
    const res = await owner.patch('/v1/admin/staff/stf_superadmin0002', { role: 'support' })
    expect(res.status).toBe(200)
    expect((await second.get('/v1/admin/staff')).status).toBe(403)
  })

  it('refuses when the change would leave no super admin', async () => {
    // The API's "not yourself" rule already covers one super admin alone. This is the second lock, in the
    // database, for two super admins lowering each other at the same moment.
    expect(await changeStaffRole(api.db, 'stf_superadmin0001', 'support')).toBe('last_super_admin')
    expect(await removeStaff(api.db, 'stf_superadmin0001')).toBe('last_super_admin')
    expect(await staffOf('owner@linksmyevent.com')).toMatchObject({ role: 'super_admin', removedAt: null })
  })
})

describe('switches', () => {
  it('lists the switches the code knows, each with plain words', async () => {
    const res = await owner.get('/v1/admin/flags')
    expect(res.status).toBe(200)
    const { flags } = await json(res)
    expect(flags).toEqual([
      {
        key: 'beta_unlimited',
        label: 'Everything open for everyone',
        description: expect.stringContaining('no plan limits'),
        enabled: true,
      },
      // Known in code, no row in the table yet: off.
      expect.objectContaining({ key: 'studio_animations', enabled: false }),
      expect.objectContaining({ key: 'payments_on', label: 'Payments open', enabled: false }),
      expect.objectContaining({ key: 'pro_closed', label: 'Pro plan closed', enabled: false }),
    ])
  })

  // The website reads this from KV: it shows Pro, or not, within a minute (owner, 14 Dec 2026).
  it('closing Pro tells the website', async () => {
    expect(await api.kv.get('site:plans')).toBeNull()
    expect((await owner.put('/v1/admin/flags/pro_closed', { enabled: true })).status).toBe(200)
    expect(JSON.parse((await api.kv.get('site:plans'))!)).toEqual({ proClosed: true })
    expect((await owner.put('/v1/admin/flags/pro_closed', { enabled: false })).status).toBe(200)
    expect(JSON.parse((await api.kv.get('site:plans'))!)).toEqual({ proClosed: false })
    await api.d1.prepare("DELETE FROM feature_flags WHERE key = 'pro_closed'").run()
  })

  it('turns a switch off and on, and writes it down', async () => {
    const off = await owner.put('/v1/admin/flags/beta_unlimited', { enabled: false })
    expect(off.status).toBe(200)
    expect(await json(off)).toEqual({ flag: { key: 'beta_unlimited', enabled: false } })
    expect(await api.db.select().from(schema.featureFlags).all()).toEqual([
      expect.objectContaining({ key: 'beta_unlimited', enabled: false }),
    ])
    expect(await lastAudit()).toMatchObject({
      staffId: 'stf_superadmin0001',
      action: 'flag.off',
      targetType: 'flag',
      targetId: 'beta_unlimited',
    })

    // A switch with no row yet gets one.
    const on = await owner.put('/v1/admin/flags/studio_animations', { enabled: true })
    expect(on.status).toBe(200)
    expect(await lastAudit()).toMatchObject({ action: 'flag.on', targetId: 'studio_animations' })
    const { flags } = await json(await owner.get('/v1/admin/flags'))
    expect(flags.map((f: { key: string; enabled: boolean }) => [f.key, f.enabled])).toEqual([
      ['beta_unlimited', false],
      ['studio_animations', true],
      ['payments_on', false],
      ['pro_closed', false],
    ])
  })

  it('only knows switches that exist in the code', async () => {
    const before = (await audits()).length
    const res = await owner.put('/v1/admin/flags/made_up', { enabled: true })
    expect(res.status).toBe(404)
    expect((await json(res)).error.message).toBe('There is no switch with this name.')
    expect((await owner.put('/v1/admin/flags/beta_unlimited', { enabled: 'yes' })).status).toBe(400)
    expect((await api.db.select().from(schema.featureFlags).all()).map((f) => f.key)).not.toContain('made_up')
    expect(await audits()).toHaveLength(before)
  })
})
