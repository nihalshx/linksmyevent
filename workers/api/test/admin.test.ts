import { schema } from '@linksmyevent/db'
import { kvKeys, type PublishedSnapshot } from '@linksmyevent/renderer'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { accessTestDoor, clearAccessKeys, verifyAccessJwt } from '../src/admin/access'
import { open, seal } from '../src/admin/secrets'
import { base32Encode, otpauthUri, stepAt, totpCode, verifyTotp } from '../src/admin/totp'
import { ADMIN, testApi } from './helpers'

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any

describe('authenticator codes (RFC 6238)', () => {
  const secret = base32Encode(new TextEncoder().encode('12345678901234567890'))
  it('matches the RFC test vector', async () => {
    expect(secret).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ')
    expect(await totpCode(secret, Math.floor(59 / 30))).toBe('287082')
    expect(await totpCode(secret, Math.floor(1111111109 / 30))).toBe('081804')
  })
  it('accepts one step of clock drift and refuses a code used before', async () => {
    const now = 1_700_000_000_000
    const code = await totpCode(secret, stepAt(now) - 1)
    const step = await verifyTotp(secret, code, null, now)
    expect(step).toBe(stepAt(now) - 1)
    expect(await verifyTotp(secret, code, step, now)).toBeNull()
    expect(await verifyTotp(secret, '000000', null, now)).toBeNull()
  })
  it('names the entry so staging and production codes can be told apart', () => {
    const prod = decodeURIComponent(otpauthUri('a@b.com', 'JBSWY3DPEHPK3PXP', 'production'))
    expect(prod).toContain('totp/Linksmyevent Admin:a@b.com?')
    expect(prod).toContain('issuer=Linksmyevent Admin&')
    const staging = decodeURIComponent(otpauthUri('a@b.com', 'JBSWY3DPEHPK3PXP', 'staging'))
    expect(staging).toContain('totp/Linksmyevent Admin (staging):a@b.com?')
    expect(staging).toContain('issuer=Linksmyevent Admin (staging)&')
  })
  it('keeps secrets encrypted at rest', async () => {
    const sealed = await seal('key-one', 'JBSWY3DPEHPK3PXP')
    expect(sealed).not.toContain('JBSWY3DPEHPK3PXP')
    expect(await open('key-one', sealed)).toBe('JBSWY3DPEHPK3PXP')
    expect(await open('key-two', sealed)).toBeNull()
  })
})

describe('Cloudflare Access tokens', () => {
  let keys: CryptoKeyPair
  let certs: () => Promise<Response>
  const team = 'linksmyevent.cloudflareaccess.com'
  const b64url = (data: Uint8Array | string) =>
    btoa(typeof data === 'string' ? data : String.fromCharCode(...data))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')
  async function sign(claims: Record<string, unknown>, kid = 'k1', key = keys.privateKey) {
    const head = b64url(JSON.stringify({ alg: 'RS256', kid }))
    const body = b64url(JSON.stringify(claims))
    const sig = new Uint8Array(
      await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${head}.${body}`)),
    )
    return `${head}.${body}.${b64url(sig)}`
  }
  beforeAll(async () => {
    keys = (await crypto.subtle.generateKey(
      {
        name: 'RSASSA-PKCS1-v1_5',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      },
      true,
      ['sign', 'verify'],
    )) as CryptoKeyPair
    const jwk = (await crypto.subtle.exportKey('jwk', keys.publicKey)) as { n: string; e: string }
    certs = async () => Response.json({ keys: [{ kid: 'k1', kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256' }] })
    clearAccessKeys()
  })
  const opts = () => ({ teamDomain: team, audience: 'aud-123', fetcher: certs as unknown as typeof fetch })
  const exp = () => Math.floor(Date.now() / 1000) + 600

  it('accepts a valid token and returns the email', async () => {
    const token = await sign({
      aud: ['aud-123'],
      exp: exp(),
      email: 'Admin@Linksmyevent.com',
      iss: `https://${team}`,
    })
    expect(await verifyAccessJwt(token, opts())).toEqual({ email: 'admin@linksmyevent.com' })
  })
  it('refuses the wrong audience, an expired token, a tampered token and a missing one', async () => {
    expect(await verifyAccessJwt(await sign({ aud: 'other', exp: exp(), email: 'a@b.c' }), opts())).toBeNull()
    expect(await verifyAccessJwt(await sign({ aud: 'aud-123', exp: 10, email: 'a@b.c' }), opts())).toBeNull()
    const good = await sign({ aud: 'aud-123', exp: exp(), email: 'a@b.c' })
    const [h, , s] = good.split('.')
    const forged = `${h}.${b64url(JSON.stringify({ aud: 'aud-123', exp: exp(), email: 'boss@b.c' }))}.${s}`
    expect(await verifyAccessJwt(forged, opts())).toBeNull()
    expect(await verifyAccessJwt(undefined, opts())).toBeNull()
  })
  // TEMPORARY (owner, 4 Dec 2026): the staging test door. Remove with the door.
  it('test door: a named test pass counts as one test email, and nothing else does', async () => {
    const door = { clientId: 'pass-1.access', email: 'tester@resend.dev' }
    const pass = await sign({ aud: 'aud-123', exp: exp(), common_name: 'pass-1.access' })
    expect(await verifyAccessJwt(pass, opts())).toBeNull()
    expect(await verifyAccessJwt(pass, { ...opts(), testDoor: door })).toEqual({ email: 'tester@resend.dev' })
    const other = await sign({ aud: 'aud-123', exp: exp(), common_name: 'pass-2.access' })
    expect(await verifyAccessJwt(other, { ...opts(), testDoor: door })).toBeNull()
    const person = await sign({ aud: 'aud-123', exp: exp(), email: 'a@b.c' })
    expect(await verifyAccessJwt(person, { ...opts(), testDoor: door })).toEqual({ email: 'a@b.c' })
  })
  it('test door: exists on staging only, and only when both settings are there', () => {
    const set = { ACCESS_TEST_CLIENT_ID: 'pass-1.access', ACCESS_TEST_EMAIL: 'Tester@Resend.dev' }
    expect(accessTestDoor({ ENVIRONMENT: 'staging', ...set })).toEqual({
      clientId: 'pass-1.access',
      email: 'tester@resend.dev',
    })
    expect(accessTestDoor({ ENVIRONMENT: 'production', ...set })).toBeUndefined()
    expect(accessTestDoor({ ENVIRONMENT: 'dev', ...set })).toBeUndefined()
    expect(accessTestDoor({ ENVIRONMENT: 'staging', ACCESS_TEST_CLIENT_ID: 'pass-1.access' })).toBeUndefined()
    expect(accessTestDoor({ ENVIRONMENT: 'staging' })).toBeUndefined()
  })
})

describe('admin panel', () => {
  let api: Api
  let admin: Client
  let couple: Client
  let eventId: string
  let coupleId: string
  let secret: string

  const code = async (offset = 0) => totpCode(secret, stepAt() + offset)

  beforeAll(async () => {
    api = await testApi()
    // The couple: a live page with a photo.
    couple = await api.signIn('priya@example.com')
    const { event } = await json(
      await couple.post('/v1/events', {
        occasion: 'wedding',
        primary: 'Priya',
        secondary: 'Rahul',
        mainDate: '2027-02-14',
      }),
    )
    eventId = event.id
    const content = structuredClone(event.content)
    content.functions = [
      {
        id: 'fn_wedding0001',
        name: 'Wedding',
        startsAt: '2027-02-14T10:30:00+05:30',
        venueName: 'Hall',
        rsvpEnabled: true,
      },
    ]
    await couple.put(`/v1/events/${eventId}/content`, { content })
    const f = new FormData()
    f.set('width', '800')
    f.set('height', '600')
    const bytes = new Uint8Array(64)
    bytes.set(new TextEncoder().encode('RIFF'), 0)
    bytes.set(new TextEncoder().encode('WEBP'), 8)
    for (const s of [400, 800, 1600]) f.set(`w${s}`, new File([bytes], 'p.webp', { type: 'image/webp' }))
    await couple.form(`/v1/events/${eventId}/media`, f)
    await couple.post(`/v1/events/${eventId}/publish`)
    coupleId = (await json(await couple.get('/v1/me'))).user.id

    // The admin: a staff super admin, signed in from the admin panel.
    admin = await api.signIn('admin@linksmyevent.com', ADMIN)
    const user = await api.db.select().from(schema.users).all()
    const me = user.find((u) => u.email === 'admin@linksmyevent.com')!
    await api.db.insert(schema.staff).values({ id: 'stf_admin00001', userId: me.id, role: 'super_admin' })
  })
  afterAll(() => api.dispose())

  it('turns away people who aren’t staff', async () => {
    const res = await couple.with({}, ADMIN).get('/v1/admin/overview')
    expect(res.status).toBe(403)
    expect((await json(res)).error.code).toBe('not_staff')
  })

  it('only accepts admin writes from the admin panel', async () => {
    const res = await admin.with({}, 'http://localhost:5173').post('/v1/admin/2fa/setup')
    expect(res.status).toBe(403)
    expect((await json(res)).error.code).toBe('bad_origin')
  })

  it('requires 2-step login before anything else', async () => {
    expect(await json(await admin.get('/v1/admin/me'))).toMatchObject({
      staff: { role: 'super_admin', twoFactorEnabled: false },
      verified: false,
    })
    const res = await admin.get('/v1/admin/overview')
    expect((await json(res)).error.code).toBe('two_step_required')
  })

  it('sets up an authenticator app and accepts its code', async () => {
    const setup = await json(await admin.post('/v1/admin/2fa/setup'))
    secret = setup.secret
    expect(setup.uri).toMatch(
      /^otpauth:\/\/totp\/Linksmyevent%20Admin%20\(dev\)%3Aadmin%40linksmyevent\.com\?secret=/,
    )
    const row = await api.db.select().from(schema.staff).all()
    expect(row[0]!.totpSecret).not.toContain(secret)
    expect((await admin.post('/v1/admin/2fa/enable', { code: '123456' })).status).toBe(400)
    expect((await admin.post('/v1/admin/2fa/enable', { code: await code() })).status).toBe(200)
    expect((await admin.get('/v1/admin/overview')).status).toBe(200)
  })

  it('asks a new session for a fresh code, refuses a reused one, and locks after 5 wrong codes', async () => {
    const second = await api.signIn('admin@linksmyevent.com', ADMIN)
    expect((await json(await second.get('/v1/admin/overview'))).error.code).toBe('two_step_required')
    // Codes from the step that was last used, not from the clock: a 30-second window can turn over between
    // the two tests, and then "the code just used" would be a fresh one.
    const used = (await api.db.select().from(schema.staff).all()).find(
      (s) => s.id === 'stf_admin00001',
    )!.totpLastStep!
    expect((await second.post('/v1/admin/2fa/verify', { code: await totpCode(secret, used) })).status).toBe(
      400,
    ) // already used
    expect(
      (await second.post('/v1/admin/2fa/verify', { code: await totpCode(secret, used + 1) })).status,
    ).toBe(200)
    const third = await api.signIn('admin@linksmyevent.com', ADMIN)
    for (let i = 0; i < 4; i++) await third.post('/v1/admin/2fa/verify', { code: '000000' })
    expect((await third.post('/v1/admin/2fa/verify', { code: '000000' })).status).toBe(400)
    expect((await third.post('/v1/admin/2fa/verify', { code: '111111' })).status).toBe(429)
  })

  it('counts wrong codes sent at the same moment one by one', async () => {
    const reset = async () => {
      await api.d1
        .prepare("UPDATE staff SET code_fails = 0, code_fails_at = NULL WHERE id = 'stf_admin00001'")
        .run()
    }
    await reset()
    const fourth = await api.signIn('admin@linksmyevent.com', ADMIN)
    const all = await Promise.all(
      Array.from({ length: 10 }, () => fourth.post('/v1/admin/2fa/verify', { code: '000000' })),
    )
    const statuses = all.map((r) => r.status).sort()
    expect(statuses.filter((s) => s === 400)).toHaveLength(5)
    expect(statuses.filter((s) => s === 429)).toHaveLength(5)
    // A right code is refused too while locked, and works again after the 15 minutes.
    await api.d1.prepare("UPDATE staff SET totp_last_step = NULL WHERE id = 'stf_admin00001'").run()
    const good = await code()
    expect((await fourth.post('/v1/admin/2fa/verify', { code: good })).status).toBe(429)
    await api.d1
      .prepare("UPDATE staff SET code_fails_at = ? WHERE id = 'stf_admin00001'")
      .bind(new Date(Date.now() - 16 * 60_000).toISOString())
      .run()
    expect((await fourth.post('/v1/admin/2fa/verify', { code: good })).status).toBe(200)
    await reset()
  })

  it('shows the overview numbers', async () => {
    const data = await json(await admin.get('/v1/admin/overview'))
    expect(data.stats).toMatchObject({ users: 2, liveEvents: 1, openReports: 0 })
    expect(data.recentUsers.map((u: { email: string }) => u.email)).toContain('priya@example.com')
  })

  // The new look (owner, 15 Dec 2026): the first screen opens with what is waiting, the plans, the way from
  // joining to paying.
  it('the overview says what is waiting, who is on which plan and how far people got', async () => {
    const data = await json(await admin.get('/v1/admin/overview'))
    expect(data.needs).toEqual({
      reports: { count: 0, oldest: null },
      support: { count: 0, oldest: null },
      builds: { count: 0, oldest: null },
      feedback: { count: 0, oldest: null },
    })
    expect(data.plans).toEqual({ free: 2, plus: 0, freePausing: 0, endingSoon: 0 })
    expect(data.funnel).toEqual({ joined: 2, madePage: 1, wentLive: 1, paid: 0 })
    // pages by where they stand, for the summary on top of Pages
    expect(data.pages).toMatchObject({ live: 1, taken_down: 0 })
    expect(Object.keys(data.pages).sort()).toEqual(['draft', 'live', 'taken_down', 'unpublished'])
  })

  it('the overview counts a waiting message with how long it has waited, and a plan', async () => {
    const at = new Date(Date.now() - 3 * 3_600_000).toISOString()
    await api.d1
      .prepare(
        "INSERT INTO support_messages (id, name, email, topic, message, status, source, created_at, updated_at) VALUES ('sup_wait1', 'Test', 'test@example.com', 'other', 'Hello', 'open', 'website', ?, ?)",
      )
      .bind(at, at)
      .run()
    await api.d1
      .prepare("UPDATE workspaces SET plan_id = 'plus', paid_until = ? WHERE owner_user_id = ?")
      .bind(new Date(Date.now() + 10 * 86_400_000).toISOString(), coupleId)
      .run()
    const data = await json(await admin.get('/v1/admin/overview'))
    expect(data.needs.support).toEqual({ count: 1, oldest: at })
    expect(data.plans).toMatchObject({ free: 1, plus: 1 })
    expect(data.funnel.paid).toBe(1)
    await api.d1.prepare("DELETE FROM support_messages WHERE id = 'sup_wait1'").run()
    await api.d1
      .prepare("UPDATE workspaces SET plan_id = 'free', paid_until = NULL WHERE owner_user_id = ?")
      .bind(coupleId)
      .run()
  })

  it('the designs list says how many live pages use each design', async () => {
    const { templates } = await json(await admin.get('/v1/admin/templates'))
    const simple = templates.find((t: { slug: string }) => t.slug === 'midnight-lace')
    expect(simple.livePages).toBe(1)
    expect(templates.every((t: { livePages: number }) => typeof t.livePages === 'number')).toBe(true)
  })

  it('finds people and pages', async () => {
    expect((await json(await admin.get('/v1/admin/users?q=priya'))).users).toHaveLength(1)
    // each person comes with the plan of their own account, and the list can be cut to one plan
    expect((await json(await admin.get('/v1/admin/users?q=priya'))).users[0].plan).toBe('free')
    expect((await json(await admin.get('/v1/admin/users?plan=free'))).users.length).toBeGreaterThan(0)
    expect((await json(await admin.get('/v1/admin/users?plan=plus'))).users).toHaveLength(0)
    expect((await admin.get('/v1/admin/users?plan=gold')).status).toBe(400)
    // Pro is not a plan any more (owner, Dec 2026).
    expect((await admin.get('/v1/admin/users?plan=pro')).status).toBe(400)
    const events = (await json(await admin.get('/v1/admin/events?q=priya'))).events
    expect(events[0]).toMatchObject({ slug: 'priya-rahul', ownerEmail: 'priya@example.com', status: 'live' })
    // the page's drawer names its design as staff know it, not by its id
    const one = await json(await admin.get(`/v1/admin/events/${events[0].id}`))
    expect(one.event.publishedTemplate).toBeTruthy()
    expect(one.event.publishedTemplateName).toBe('Midnight Lace')
  })

  it('shows a read-only view of what the person sees, and audits it', async () => {
    const view = await json(await admin.get(`/v1/admin/users/${coupleId}/view`))
    expect(view.events[0]).toMatchObject({
      slug: 'priya-rahul',
      photos: 0,
      guests: 0,
      functions: [{ name: 'Wedding' }],
    })
  })

  it('suspends a person: signed out, can’t sign back in; restore lets them in again', async () => {
    expect((await admin.post(`/v1/admin/users/${coupleId}/suspend`, {})).status).toBe(400) // needs a reason
    expect((await admin.post(`/v1/admin/users/${coupleId}/suspend`, { reason: 'Scam reports' })).status).toBe(
      200,
    )
    expect((await couple.get('/v1/me')).status).toBe(401)
    const again = await api.signIn('priya@example.com')
    expect((await again.get('/v1/me')).status).toBe(401)
    expect((await admin.post(`/v1/admin/users/${coupleId}/restore`)).status).toBe(200)
    couple = await api.signIn('priya@example.com')
    expect((await couple.get('/v1/me')).status).toBe(200)
  })

  it('turns away a suspended person whose session is still open', async () => {
    const mark = (at: string | null) =>
      api.env.DB.prepare('UPDATE users SET suspended_at = ? WHERE id = ?').bind(at, coupleId).run()
    await mark(new Date().toISOString())
    const res = await couple.get('/v1/me')
    expect(res.status).toBe(403)
    expect((await json(res)).error.code).toBe('suspended')
    await mark(null)
    expect((await couple.get('/v1/me')).status).toBe(200)
  })

  it('takes down a reported page, which the couple can’t republish, and restores it', async () => {
    const report = await api.app.request(
      `http://api/v1/public/events/${eventId}/report`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': '198.51.100.9' },
        body: JSON.stringify({ reason: 'scam', details: 'Asks for UPI' }),
      },
      api.env,
    )
    expect(await json(report)).toMatchObject({ ok: true })
    const inbox = await json(await admin.get('/v1/admin/reports'))
    expect(inbox.reports).toHaveLength(1)
    const noRule = await admin.post(`/v1/admin/events/${eventId}/take-down`, { reason: 'UPI scam' })
    expect((await json(noRule)).error.code).toBe('rule_needed')
    const sent = api.outbox.length
    const res = await admin.post(`/v1/admin/events/${eventId}/take-down`, {
      reason: 'UPI scam, reported by Lakshmi',
      rule: 'money',
      reportId: inbox.reports[0].id,
    })
    expect(await json(res)).toEqual({ ok: true, emailed: true })
    // The couple hears which rule, never the team's own note.
    const mail = api.outbox.at(-1)!
    expect(api.outbox).toHaveLength(sent + 1)
    expect(mail.to).toBe('priya@example.com')
    expect(mail.subject).toBe('Your Linksmyevent page was taken down')
    expect(mail.text).toContain('because it asks guests for money, bank details, OTPs or KYC')
    expect(mail.text + mail.html).not.toContain('Lakshmi')
    expect(mail.html).toContain('Priya &amp; Rahul')
    const snap = await api.kv.get<PublishedSnapshot>(kvKeys.published(eventId), 'json')
    expect(snap?.status).toBe('taken_down')
    expect((await json(await admin.get('/v1/admin/reports'))).reports).toHaveLength(0)
    const republish = await couple.post(`/v1/events/${eventId}/publish`)
    expect((await json(republish)).error.code).toBe('taken_down')
    // Unpublishing must not be a way round it: the page stays taken down.
    const unpublish = await couple.post(`/v1/events/${eventId}/unpublish`)
    expect(unpublish.status).toBe(403)
    expect((await json(unpublish)).error.code).toBe('taken_down')
    expect((await json(await couple.post(`/v1/events/${eventId}/publish`))).error.code).toBe('taken_down')
    // Nor is a new page: an account has one page. A team member’s plain “unpublish” is no way round either.
    const another = await couple.post('/v1/events', {
      occasion: 'wedding',
      primary: 'Priya',
      mainDate: '2027-02-14',
    })
    expect(another.status).toBe(409)
    expect((await json(another)).error.code).toBe('one_page')
    const staffUnpublish = await admin.post(`/v1/admin/events/${eventId}/unpublish`, { reason: 'tidy up' })
    expect(staffUnpublish.status).toBe(409)
    expect((await json(staffUnpublish)).error.code).toBe('taken_down')
    expect((await json(await couple.post(`/v1/events/${eventId}/publish`))).error.code).toBe('taken_down')
    expect(await json(await admin.post(`/v1/admin/events/${eventId}/restore`))).toEqual({
      ok: true,
      live: true,
      emailed: true,
    })
    expect(api.outbox.at(-1)).toMatchObject({
      to: 'priya@example.com',
      subject: 'Your Linksmyevent page is back',
    })
    expect((await api.kv.get<PublishedSnapshot>(kvKeys.published(eventId), 'json'))?.status).toBe('live')
  })

  it('transfers a page to another person, photos included', async () => {
    await api.signIn('anjali@example.com')
    // One account, one page: someone who has theirs can't be given another, and nothing moves.
    const full = await api.signIn('haspage@example.com')
    await full.post('/v1/events', { occasion: 'wedding', primary: 'Nila', mainDate: '2027-02-14' })
    const refused = await admin.post(`/v1/admin/events/${eventId}/transfer`, { email: 'haspage@example.com' })
    expect(refused.status).toBe(409)
    expect((await json(refused)).error.code).toBe('one_page')
    expect((await couple.get(`/v1/events/${eventId}`)).status).toBe(200)
    expect(
      (await admin.post(`/v1/admin/events/${eventId}/transfer`, { email: 'nobody@example.com' })).status,
    ).toBe(404)
    expect(
      (await admin.post(`/v1/admin/events/${eventId}/transfer`, { email: 'anjali@example.com' })).status,
    ).toBe(200)
    const media = await api.db.select().from(schema.media).all()
    const snap = await api.kv.get<PublishedSnapshot>(kvKeys.published(eventId), 'json')
    expect(media[0]!.r2Key).toContain(snap!.workspaceId)
    expect(await api.r2.get(`${media[0]!.r2Key}/800.webp`)).not.toBeNull()
    expect((await couple.get(`/v1/events/${eventId}`)).status).toBe(404) // no longer theirs
  })

  it('publishes and retires designs only when the files exist', async () => {
    await api.db.insert(schema.templates).values({
      id: 'tpl_garden',
      slug: 'garden',
      name: 'Garden',
      occasions: ['wedding'],
      status: 'draft',
      currentVersion: '1.0.0',
    })
    expect((await admin.post('/v1/admin/templates/garden/publish', { version: '1.0.0' })).status).toBe(409)
    expect((await admin.post('/v1/admin/templates/midnight-lace/retire')).status).toBe(200)
    expect(
      (await json(await couple.get('/v1/templates'))).templates.map((t: { id: string }) => t.id),
    ).toEqual(['deluxe'])
    expect((await admin.post('/v1/admin/templates/midnight-lace/publish', { version: '1.0.0' })).status).toBe(
      200,
    )
  })

  it('lets the design team choose free or premium for each design', async () => {
    expect((await admin.post('/v1/admin/templates/midnight-lace/tier', { tier: 'premium' })).status).toBe(200)
    const list = await json(await admin.get('/v1/admin/templates'))
    expect(list.templates.find((t: { slug: string }) => t.slug === 'midnight-lace').tier).toBe('premium')
    expect((await admin.post('/v1/admin/templates/midnight-lace/tier', { tier: 'free' })).status).toBe(200)
    const { entries } = await json(await admin.get('/v1/admin/audit'))
    const changes = entries.filter((e: { action: string }) => e.action === 'template.tier')
    expect(changes.map((e: { details: unknown }) => e.details)).toEqual(
      expect.arrayContaining([
        { from: 'free', to: 'premium' },
        { from: 'premium', to: 'free' },
      ]),
    )
  })

  it('makes a design of any weight Free when asked', async () => {
    await api.db.insert(schema.templateVersions).values({
      id: 'tpv_deluxe100',
      templateId: 'tpl_deluxe',
      version: '1.0.0',
      r2Key: 'kv:tpl:deluxe@1.0.0',
      manifest: {},
      checkReport: { passed: true, weightKb: 4500 },
    })
    const res = await admin.post('/v1/admin/templates/deluxe/tier', { tier: 'free' })
    expect(res.status).toBe(200)
    const list = await json(await admin.get('/v1/admin/templates'))
    expect(list.templates.find((t: { slug: string }) => t.slug === 'deluxe').tier).toBe('free')
  })

  it('explains an unknown choice or design', async () => {
    const bad = await admin.post('/v1/admin/templates/midnight-lace/tier', { tier: 'gold' })
    expect(bad.status).toBe(400)
    expect((await json(bad)).error.message).toBe('Choose Free or Premium.')
    expect((await admin.post('/v1/admin/templates/nope/tier', { tier: 'free' })).status).toBe(404)
  })

  it('lets only super admins and designers choose free or premium', async () => {
    const mod = await api.signIn('moderator@example.com', ADMIN)
    const user = (await api.db.select().from(schema.users).all()).find(
      (u) => u.email === 'moderator@example.com',
    )!
    await api.db.insert(schema.staff).values({ id: 'stf_moderator01', userId: user.id, role: 'moderator' })
    const setup = await json(await mod.post('/v1/admin/2fa/setup'))
    await mod.post('/v1/admin/2fa/enable', { code: await totpCode(setup.secret, stepAt()) })
    const res = await mod.post('/v1/admin/templates/midnight-lace/tier', { tier: 'premium' })
    expect(res.status).toBe(403)
    expect((await json(res)).error.code).toBe('not_allowed')
  })

  it('limits each role to its own actions', async () => {
    const support = await api.signIn('support@example.com', ADMIN)
    const supportUser = (await api.db.select().from(schema.users).all()).find(
      (u) => u.email === 'support@example.com',
    )!
    await api.db
      .insert(schema.staff)
      .values({ id: 'stf_support0001', userId: supportUser.id, role: 'designer' })
    const setup = await json(await support.post('/v1/admin/2fa/setup'))
    await support.post('/v1/admin/2fa/enable', { code: await totpCode(setup.secret, stepAt()) })
    expect((await support.get('/v1/admin/templates')).status).toBe(200)
    const blocked = await support.post(`/v1/admin/users/${coupleId}/suspend`, { reason: 'x' })
    expect((await json(blocked)).error.code).toBe('not_allowed')
    expect((await support.get('/v1/admin/audit')).status).toBe(403)
    const me = await json(await support.get('/v1/admin/me'))
    expect(me.can).toMatchObject({
      'templates.upload': true,
      'templates.look': true,
      // Designers don't publish; lead reviewers do (build roadmap Part 8, board StudioTeam).
      'templates.publish': false,
      'users.suspend': false,
      'events.take_down': false,
    })
  })

  it('writes every staff action to the audit log', async () => {
    const { entries } = await json(await admin.get('/v1/admin/audit'))
    const actions = entries.map((e: { action: string }) => e.action)
    for (const a of [
      'staff.two_step_enabled',
      'user.view_as',
      'user.suspend',
      'user.restore',
      'event.take_down',
      'event.restore',
      'event.transfer',
      'template.retire',
      'template.publish',
      'template.tier',
    ]) {
      expect(actions).toContain(a)
    }
    expect(entries.find((e: { action: string }) => e.action === 'user.suspend').details).toEqual({
      reason: 'Scam reports',
    })
    expect(entries.find((e: { action: string }) => e.action === 'event.take_down').details).toMatchObject({
      rule: 'money',
      emailed: true,
    })
    expect(entries[0].staffEmail).toBeTruthy()
    // staff see who and what, not raw IDs
    expect(entries.find((e: { action: string }) => e.action === 'user.suspend').targetLabel).toBe(
      'priya@example.com',
    )
    expect(entries.find((e: { action: string }) => e.action === 'event.take_down').targetLabel).toBe(
      'priya-rahul',
    )
    // older entries come a page at a time, after the newest ones, with none twice
    const first = await json(await admin.get('/v1/admin/audit?size=3'))
    const second = await json(await admin.get('/v1/admin/audit?size=3&page=1'))
    expect(first.entries).toHaveLength(3)
    expect(first.more).toBe(true)
    expect([...first.entries, ...second.entries].map((e: { id: string }) => e.id)).toEqual(
      entries.slice(0, 6).map((e: { id: string }) => e.id),
    )
  })

  it('needs a valid Cloudflare Access token once Access is configured', async () => {
    const env = { ...api.env, ACCESS_TEAM_DOMAIN: 'team.cloudflareaccess.com', ACCESS_AUD: 'aud' }
    const res = await api.app.request(
      'http://localhost:8787/v1/admin/me',
      { headers: { origin: ADMIN, cookie: admin.cookie } },
      env,
    )
    expect(res.status).toBe(403)
    expect((await json(res)).error.code).toBe('access_required')
  })
})
