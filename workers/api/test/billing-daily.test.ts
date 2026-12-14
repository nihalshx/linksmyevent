import { MEMORY_LIMITS, PLAN_LIMITS } from '@linksmyevent/content'
import { createPayment, insertDomain, schema, updateDomain, updateSubscription } from '@linksmyevent/db'
import { kvKeys, type PublishedSnapshot } from '@linksmyevent/renderer'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { applyPayment, startPlan } from '../src/billing/apply'
import { runBillingDaily } from '../src/billing/daily'
import { checkPendingDomains } from '../src/domains/cron'
import type { Email } from '../src/email'
import { limitsFor } from '../src/entitlements'
import {
  captureLogs,
  DAY,
  fakeRazorpay,
  json,
  kvFailsOnce,
  makePage,
  openPayments,
  paymentRows,
  subscriptionRow,
  workspaceOf,
  workspaceRow,
  type Api,
  type Client,
  type FakeRazorpay,
} from './billing-helpers'
import { testApi } from './helpers'

/** When a plan ends, and the daily job (plan 2026-12-03-payments, Task 7). Razorpay is a fake. */

let api: Api
let rzp: FakeRazorpay
let owner: Client
let ws: { id: string; userId: string }
let pages: string[]
const sent: Email[] = []
const deps = () => ({ sendEmail: async (_e: unknown, mail: Email) => void sent.push(mail), fetch: rzp.fetch })
const daily = (now: Date) => runBillingDaily(api.env, deps(), now)
const NOTHING = { ended: 0, reminded: 0, recovered: 0, albumsDeleted: 0 }

/** The plan is paid until this moment. */
const END = new Date(Date.now() + 100 * DAY)
const before = (days: number) => new Date(END.getTime() - days * DAY)
const after = (days: number) => new Date(END.getTime() + days * DAY)

const snapshot = (id: string) => api.kv.get<PublishedSnapshot>(kvKeys.published(id), 'json')
const pageRows = async (workspaceId = ws.id) =>
  (
    await api.d1
      .prepare(
        'SELECT id, status, offline_by_plan AS offlineByPlan FROM events WHERE workspace_id = ? ORDER BY published_at',
      )
      .bind(workspaceId)
      .all<{ id: string; status: string; offlineByPlan: number }>()
  ).results
const domainRow = () =>
  api.d1
    .prepare("SELECT paused_by_plan AS pausedByPlan, status FROM domains WHERE hostname = 'www.anu.in'")
    .first<{ pausedByPlan: number; status: string }>()
const HOST = kvKeys.host('www.anu.in')

beforeAll(async () => {
  rzp = fakeRazorpay()
  api = await testApi({ billingFetch: rzp.fetch })
  await openPayments(api)
  owner = await api.signIn('anu@example.com')
  pages = [
    await makePage(owner, 'Anu', 5),
    await makePage(owner, 'Anu two'),
    await makePage(owner, 'Anu three'),
  ]
  ws = await workspaceOf(api, 'anu@example.com')
  // A yearly Plus plan, three live pages (the third is the newest), a password, an own domain, a helper.
  // Plus has room for one live page (owner, 14 Dec 2026): the other two went live while the account was on
  // Pro, as they did for accounts from before that day.
  await api.d1.prepare("UPDATE workspaces SET plan_id = 'pro' WHERE id = ?").bind(ws.id).run()
  for (const id of pages) {
    expect((await owner.post(`/v1/events/${id}/publish`)).status, id).toBe(200)
    await new Promise((r) => setTimeout(r, 15)) // publish times a little apart
  }
  await startPlan(api.env, api.db, ws.id, 'plus', 'yearly', END.toISOString(), new Date())
  expect((await owner.put(`/v1/events/${pages[2]}/password`, { password: 'Marigold' })).status).toBe(200)
  const domain = await insertDomain(api.db, {
    eventId: pages[2]!,
    hostname: 'www.anu.in',
    cfHostnameId: 'cf_anu',
  })
  await updateDomain(api.db, domain.id, { status: 'active' })
  await api.kv.put(HOST, pages[2]!)
  await api.signIn('helper@example.com')
  const helperUser = await api.d1
    .prepare("SELECT id FROM users WHERE email = 'helper@example.com'")
    .first<{ id: string }>()
  await api.db
    .insert(schema.workspaceMembers)
    .values({ workspaceId: ws.id, userId: helperUser!.id, role: 'editor' })
})
afterAll(() => api.dispose())

describe('a yearly plan coming to its end', () => {
  it('15 days before: nothing', async () => {
    expect(await daily(before(15))).toEqual(NOTHING)
    expect(sent).toHaveLength(0)
  })

  it('14 days before: one reminder, once', async () => {
    const { result, logs } = await captureLogs(() => daily(before(14)))
    expect(result).toEqual({ ...NOTHING, reminded: 1 })
    expect(logs).not.toMatch(/anu@example\.com/)
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ to: 'anu@example.com', subject: 'Your Plus plan ends in 14 days' })
    expect(sent[0]!.text).toContain('/account/more/plan')
    expect(await daily(before(13))).toEqual(NOTHING)
    expect(sent).toHaveLength(1)
  })

  it('3 days before: one more, once', async () => {
    expect(await daily(before(3))).toEqual({ ...NOTHING, reminded: 1 })
    expect(sent.at(-1)?.subject).toBe('Your Plus plan ends in 3 days')
    expect(await daily(before(2))).toEqual(NOTHING)
    expect(sent).toHaveLength(2)
    expect((await workspaceRow(api, ws.id)).planId).toBe('plus')
  })

  it('the day after: Free’s limits, and the page stays as a memory', async () => {
    expect(await daily(after(1))).toEqual({ ...NOTHING, ended: 1 })
    expect((await workspaceRow(api, ws.id)).planId).toBe('free')
    expect((await subscriptionRow(api, ws.id))?.status).toBe('ended')
    expect(await limitsFor(api.db, ws.id)).toEqual(MEMORY_LIMITS)

    // The newest page stays live, as a Free page that is never paused.
    const rows = await pageRows()
    expect(rows.find((p) => p.id === pages[2])).toMatchObject({ status: 'live', offlineByPlan: 0 })
    const live = await snapshot(pages[2]!)
    expect(live).toMatchObject({ status: 'live', plan: 'free' })
    expect(live?.freeUntil).toBeUndefined()
    // Its password is still asked.
    expect(live?.passwordHash).toBeTruthy()
    // The other two are offline, not deleted, and marked so a new plan brings them back.
    for (const id of [pages[0]!, pages[1]!]) {
      expect(rows.find((p) => p.id === id)).toMatchObject({ status: 'unpublished', offlineByPlan: 1 })
      expect(await snapshot(id)).toBeNull()
    }
    // The own address stops answering; the row stays.
    expect(await api.kv.get(HOST)).toBeNull()
    expect(await domainRow()).toEqual({ pausedByPlan: 1, status: 'active' })
    // The helper is still a member.
    const members = await api.d1
      .prepare('SELECT COUNT(*) AS n FROM workspace_members WHERE workspace_id = ?')
      .bind(ws.id)
      .first<{ n: number }>()
    expect(members?.n).toBe(2)
  })

  it('one email says what stays and what is kept', () => {
    expect(sent).toHaveLength(3)
    const mail = sent[2]!
    expect(mail).toMatchObject({ to: 'anu@example.com', subject: 'Your plan has ended' })
    expect(mail.text).toMatch(/stays online as a memory/)
    expect(mail.text).toMatch(/Nothing is deleted/)
    expect(mail.text).not.toMatch(/album/i) // Plus has no album
  })

  it('running the job again changes and sends nothing', async () => {
    expect(await daily(after(2))).toEqual(NOTHING)
    expect(await daily(after(40))).toEqual(NOTHING)
    expect(sent).toHaveLength(3)
    expect((await pageRows()).filter((p) => p.status === 'live')).toHaveLength(1)
  })

  it('the 10-minute check does not turn an own address back on while there is no plan', async () => {
    await api.d1.prepare("UPDATE domains SET status = 'pending' WHERE hostname = 'www.anu.in'").run()
    api.env.CF_SAAS_TOKEN = 't'
    api.env.CF_ZONE_ID = 'zone1'
    const cfFetch = (async () =>
      Response.json({
        success: true,
        errors: [],
        result: { id: 'cf_anu', status: 'active', ssl: { status: 'active' } },
      })) as typeof fetch
    await checkPendingDomains(api.env, { fetch: cfFetch, sendEmail: async () => {} })
    expect((await domainRow())?.status).toBe('active')
    expect(await api.kv.get(HOST)).toBeNull()
  })

  it('a page taken offline can be made live again by hand only within Free’s room', async () => {
    const res = await owner.post(`/v1/events/${pages[0]}/publish`)
    expect(res.status).not.toBe(200)
    expect((await pageRows()).find((p) => p.id === pages[0])).toMatchObject({ offlineByPlan: 1 })
  })

  it('a new Plus payment brings the plan back, with room for one live page', async () => {
    const now = after(41)
    const payment = await createPayment(api.db, {
      workspaceId: ws.id,
      userId: ws.userId,
      kind: 'plan',
      plan: 'plus',
      period: 'yearly',
      amountPaise: 39900,
      listPaise: 39900,
      razorpayOrderId: 'order_back',
    })
    expect(
      await applyPayment(api.env, api.db, deps(), {
        payment,
        razorpayPaymentId: 'pay_back',
        amountPaise: 39900,
        now,
      }),
    ).toBe('applied')
    // Plus has room for one live page (owner, 14 Dec 2026): the newest stays live with Plus again, and the
    // two older ones wait, still marked, for a plan with room.
    const rows = await pageRows()
    expect(rows.find((p) => p.id === pages[2])).toMatchObject({ status: 'live', offlineByPlan: 0 })
    for (const id of [pages[0]!, pages[1]!]) {
      expect(rows.find((p) => p.id === id)).toMatchObject({ status: 'unpublished', offlineByPlan: 1 })
    }
    expect(await snapshot(pages[2]!)).toMatchObject({ status: 'live', plan: 'plus' })
    expect(await api.kv.get(HOST)).toBe(pages[2])
    expect((await domainRow())?.pausedByPlan).toBe(0)
    expect(await limitsFor(api.db, ws.id)).toEqual(PLAN_LIMITS.plus)
    const sub = await subscriptionRow(api, ws.id)
    expect(sub).toMatchObject({ status: 'active', reminded: 0 })
  })
})

describe('a monthly plan whose payment was missed', () => {
  const missed = new Date(Date.now() + 200 * DAY)
  beforeAll(async () => {
    await updateSubscription(api.db, ws.id, {
      period: 'monthly',
      status: 'past_due',
      razorpaySubscriptionId: 'sub_daily1',
      currentPeriodEnd: missed.toISOString(),
      graceUntil: new Date(missed.getTime() + 7 * DAY).toISOString(),
    })
  })

  it('day 6: still Plus', async () => {
    expect(await daily(new Date(missed.getTime() + 6 * DAY))).toEqual(NOTHING)
    expect((await workspaceRow(api, ws.id)).planId).toBe('plus')
  })

  it('day 8: ended, and Razorpay is told to stop trying', async () => {
    const cancels = rzp.state.cancels.length
    expect(await daily(new Date(missed.getTime() + 8 * DAY))).toEqual({ ...NOTHING, ended: 1 })
    expect((await workspaceRow(api, ws.id)).planId).toBe('free')
    expect(rzp.state.cancels.slice(cancels)).toEqual([{ id: 'sub_daily1', atCycleEnd: false }])
    expect(sent.at(-1)?.subject).toBe('Your plan has ended')
  })

  it('a page that went offline with the plan, made live again by hand, is no longer marked', async () => {
    expect((await pageRows()).find((p) => p.id === pages[0])).toMatchObject({ offlineByPlan: 1 })
    expect((await owner.post(`/v1/events/${pages[2]}/unpublish`)).status).toBe(200)
    // Free has 2 functions; this page has 5, so it is cut down first, as any Free page would be.
    const page = (await json(await owner.get(`/v1/events/${pages[0]}`))).event
    page.content.functions = page.content.functions.slice(0, 2)
    await owner.put(`/v1/events/${pages[0]}/content`, { content: page.content })
    expect((await owner.post(`/v1/events/${pages[0]}/publish`)).status).toBe(200)
    expect((await pageRows()).find((p) => p.id === pages[0])).toMatchObject({
      status: 'live',
      offlineByPlan: 0,
    })
  })

  it('a monthly plan that renews by itself gets no "ends soon" email and is not ended on its day', async () => {
    const end = new Date(Date.now() + 300 * DAY)
    await startPlan(api.env, api.db, ws.id, 'plus', 'monthly', end.toISOString(), new Date(), {
      razorpaySubscriptionId: 'sub_daily2',
    })
    const mails = sent.length
    expect(await daily(new Date(end.getTime() - 3 * DAY))).toEqual(NOTHING)
    // Razorpay's charge can be a little late: the plan waits for its word.
    expect(await daily(new Date(end.getTime() + DAY))).toEqual(NOTHING)
    expect(sent).toHaveLength(mails)
    expect((await workspaceRow(api, ws.id)).planId).toBe('plus')
  })

  it('once auto-renew is stopped it ends on its day, with the reminders a yearly plan gets', async () => {
    const end = new Date(Date.now() + 300 * DAY)
    await updateSubscription(api.db, ws.id, { cancelAtEnd: true })
    expect(await daily(new Date(end.getTime() - 3 * DAY))).toEqual({ ...NOTHING, reminded: 1 })
    expect(await daily(new Date(end.getTime() + DAY))).toEqual({ ...NOTHING, ended: 1 })
    expect((await workspaceRow(api, ws.id)).planId).toBe('free')
  })
})

describe('payments the webhook never told us about', () => {
  let stranger: Client
  let other: { id: string; userId: string }
  const soon = () => new Date(Date.now() + 60 * 60 * 1000)

  beforeAll(async () => {
    stranger = await api.signIn('meera@example.com')
    await makePage(stranger, 'Meera')
    other = await workspaceOf(api, 'meera@example.com')
  })

  it('a payment made a minute ago is left alone (the checkout may still be open)', async () => {
    const body = await json(await stranger.post('/v1/billing/checkout', { item: 'plus', period: 'yearly' }))
    rzp.pay(body.orderId, 39900)
    const calls = rzp.state.calls.length
    expect(await daily(new Date())).toEqual(NOTHING)
    expect(rzp.state.calls).toHaveLength(calls)
  })

  it('after 15 minutes Razorpay is asked, and a captured payment starts the plan', async () => {
    const { result, logs } = await captureLogs(() => daily(soon()))
    expect(result).toEqual({ ...NOTHING, recovered: 1 })
    expect(logs).not.toMatch(/meera@example\.com|someone@upi/)
    expect((await workspaceRow(api, other.id)).planId).toBe('plus')
    expect(sent.at(-1)).toMatchObject({ to: 'meera@example.com', subject: 'Your Linksmyevent receipt' })
    expect(await daily(soon())).toEqual(NOTHING)
  })

  it('one that was never paid is given up after 3 days, and its code is free again', async () => {
    await api.db.insert(schema.coupons).values({
      id: 'cpn_once',
      code: 'ONCE',
      pct: 10,
      plans: ['pro'],
      startsAt: '2026-01-01T00:00:00.000Z',
      endsAt: '2099-01-01T00:00:00.000Z',
      createdBy: 'stf_test',
    })
    const body = await json(
      await stranger.post('/v1/billing/checkout', { item: 'pro', period: 'yearly', coupon: 'ONCE' }),
    )
    const used = async () =>
      (await api.d1.prepare("SELECT used FROM coupons WHERE id = 'cpn_once'").first<{ used: number }>())!.used
    expect(await used()).toBe(1)
    expect(await daily(new Date(Date.now() + 2 * DAY))).toEqual(NOTHING)
    expect((await paymentRows(api)).find((p) => p.id === body.paymentId)?.status).toBe('created')
    expect(await daily(new Date(Date.now() + 4 * DAY))).toEqual(NOTHING)
    expect((await paymentRows(api)).find((p) => p.id === body.paymentId)?.status).toBe('failed')
    expect(await used()).toBe(0)
  })

  it('Razorpay not answering does not stop the rest of the job', async () => {
    const body = await json(await owner.post('/v1/billing/checkout', { item: 'plus', period: 'yearly' }))
    expect(body.orderId).toBeTruthy()
    // Meera's plan is made to end; the job must still end it while Razorpay is down.
    const end = new Date(Date.now() + 20 * 60 * 1000)
    await updateSubscription(api.db, other.id, { currentPeriodEnd: end.toISOString(), reminded: 3 })
    rzp.state.down = true
    const { result, logs } = await captureLogs(() => daily(new Date(end.getTime() + 30 * 60 * 1000)))
    rzp.state.down = false
    expect(result).toEqual({ ...NOTHING, ended: 1 })
    expect(logs).toMatch(/billing_daily_failed/)
    expect(logs).not.toMatch(/gateway down|4111|anu@example\.com/)
    expect((await workspaceRow(api, other.id)).planId).toBe('free')
  })
})

describe('a Pro album after the plan ends', () => {
  let devi: Client
  let acct: { id: string; userId: string }
  let pageId: string
  const end = new Date(Date.now() + 50 * DAY)
  const day = (n: number) => new Date(end.getTime() + n * DAY + 60 * 60 * 1000)

  const webp = () => {
    const bytes = new Uint8Array(32)
    bytes.set(new TextEncoder().encode('RIFF'), 0)
    bytes.set(new TextEncoder().encode('WEBP'), 8)
    return bytes
  }
  const jpeg = () => {
    const bytes = new Uint8Array(64)
    bytes.set([0xff, 0xd8, 0xff, 0xdb, 0, 4, 1, 2, 0xff, 0xd9])
    return bytes
  }
  const photo = () => {
    const f = new FormData()
    f.set('width', '1600')
    f.set('height', '1200')
    f.set('full', new File([jpeg()], 'IMG_1.jpg', { type: 'image/jpeg' }))
    for (const s of [600, 1600]) f.set(`w${s}`, new File([webp()], 'p.webp', { type: 'image/webp' }))
    return f
  }
  const albumRows = async () =>
    (await api.d1.prepare('SELECT COUNT(*) AS n FROM album_photos WHERE event_id = ?').bind(pageId).first<{
      n: number
    }>())!.n
  const albumFiles = async () => (await api.r2.list({ prefix: `media/${acct.id}/${pageId}/album/` })).objects

  beforeAll(async () => {
    devi = await api.signIn('devi@example.com')
    pageId = await makePage(devi, 'Devi')
    acct = await workspaceOf(api, 'devi@example.com')
    await startPlan(api.env, api.db, acct.id, 'pro', 'yearly', end.toISOString(), new Date())
    expect((await devi.post(`/v1/events/${pageId}/publish`)).status).toBe(200)
    for (let i = 0; i < 2; i++)
      expect((await devi.form(`/v1/events/${pageId}/album/photos`, photo())).status).toBe(201)
    await api.r2.put(`media/${acct.id}/${pageId}/cover.webp`, 'not the album')
    await updateSubscription(api.db, acct.id, { reminded: 3 })
    expect(await albumRows()).toBe(2)
    expect((await albumFiles()).length).toBeGreaterThan(0)
  })

  it('the album closes, is kept for 90 days, and the email says so', async () => {
    const mails = sent.length
    expect(await daily(day(1))).toEqual({ ...NOTHING, ended: 1 })
    expect((await limitsFor(api.db, acct.id)).album).toBe(false)
    const sub = await subscriptionRow(api, acct.id)
    expect(sub?.status).toBe('ended')
    expect(sub?.albumDeleteAt).toBe(new Date(day(1).getTime() + 90 * DAY).toISOString())
    expect(sent).toHaveLength(mails + 1)
    expect(sent.at(-1)!.subject).toBe('Your plan has ended')
    expect(sent.at(-1)!.text).toMatch(/photo album is kept for 90 days/)
    expect(await albumRows()).toBe(2)
  })

  it('day 76 and day 87: one email each', async () => {
    const mails = sent.length
    expect(await daily(day(60))).toEqual(NOTHING)
    expect(sent).toHaveLength(mails)
    expect(await daily(day(1 + 76))).toEqual(NOTHING)
    expect(await daily(day(1 + 77))).toEqual(NOTHING)
    expect(sent).toHaveLength(mails + 1)
    expect(sent.at(-1)).toMatchObject({
      to: 'devi@example.com',
      subject: 'Your photo album will be deleted in 14 days',
    })
    expect(await daily(day(1 + 87))).toEqual(NOTHING)
    expect(await daily(day(1 + 88))).toEqual(NOTHING)
    expect(sent).toHaveLength(mails + 2)
    expect(sent.at(-1)!.subject).toBe('Your photo album will be deleted in 3 days')
    expect(await albumRows()).toBe(2)
  })

  it('day 90: the album’s photos and files are gone, and nothing else is', async () => {
    const mails = sent.length
    expect(await daily(day(1 + 90))).toEqual({ ...NOTHING, albumsDeleted: 1 })
    expect(await albumRows()).toBe(0)
    expect(await albumFiles()).toHaveLength(0)
    expect(await api.r2.get(`media/${acct.id}/${pageId}/cover.webp`)).not.toBeNull()
    expect((await pageRows(acct.id))[0]).toMatchObject({ status: 'live' })
    expect(await snapshot(pageId)).toMatchObject({ status: 'live', plan: 'free' })
    expect(sent).toHaveLength(mails + 1)
    expect(sent.at(-1)!.subject).toBe('Your photo album has been deleted')
    expect((await subscriptionRow(api, acct.id))?.albumDeleteAt).toBeNull()
    expect(await daily(day(1 + 91))).toEqual(NOTHING)
    expect(sent).toHaveLength(mails + 1)
  })

  it('choosing Pro again before the day calls the delete off', async () => {
    const until = new Date(Date.now() + 500 * DAY)
    await startPlan(api.env, api.db, acct.id, 'pro', 'yearly', until.toISOString(), new Date())
    expect((await devi.form(`/v1/events/${pageId}/album/photos`, photo())).status).toBe(201)
    await updateSubscription(api.db, acct.id, { reminded: 3 })
    expect(await daily(new Date(until.getTime() + DAY))).toEqual({ ...NOTHING, ended: 1 })
    expect((await subscriptionRow(api, acct.id))?.albumDeleteAt).toBeTruthy()
    await startPlan(
      api.env,
      api.db,
      acct.id,
      'pro',
      'yearly',
      new Date(until.getTime() + 400 * DAY).toISOString(),
      new Date(),
    )
    expect((await subscriptionRow(api, acct.id))?.albumDeleteAt).toBeNull()
    expect(await daily(new Date(until.getTime() + 95 * DAY))).toEqual(NOTHING)
    expect(await albumRows()).toBe(1)
  })
})

// Going up with nothing to pay got its receipt number, then stopped (review, 5 Dec 2026). No Razorpay order
// to ask about: the job finishes it, so the couple gets the receipt and no number is skipped.
describe('a switch with nothing to pay that stopped half way', () => {
  const soon = () => new Date(Date.now() + 60 * 60 * 1000)
  async function onPlus(email: string, name: string) {
    const client = await api.signIn(email)
    const page = await makePage(client, name)
    expect((await client.post(`/v1/events/${page}/publish`)).status).toBe(200)
    const w = await workspaceOf(api, email)
    const at = new Date()
    await startPlan(
      api.env,
      api.db,
      w.id,
      'plus',
      'yearly',
      new Date(at.getTime() + 300 * DAY).toISOString(),
      at,
    )
    return w
  }
  const toPro = (w: { id: string; userId: string }) =>
    createPayment(api.db, {
      workspaceId: w.id,
      userId: w.userId,
      kind: 'plan',
      plan: 'pro',
      period: 'yearly',
      amountPaise: 0,
      listPaise: 500000,
      creditPaise: 350000,
    })
  const halfWay = async (payment: Awaited<ReturnType<typeof toPro>>) => {
    await expect(
      applyPayment({ ...api.env, KV: kvFailsOnce(api.env.KV) }, api.db, deps(), {
        payment,
        razorpayPaymentId: null,
        amountPaise: 0,
        now: new Date(),
      }),
    ).rejects.toThrow('KV down')
    const row = (await paymentRows(api)).find((p) => p.id === payment.id)!
    expect(row).toMatchObject({ status: 'created', invoiceNumber: expect.stringMatching(/^LME\//) })
    return row.invoiceNumber
  }

  it('is finished that night, with the receipt number it already had and its email', async () => {
    const w = await onPlus('isha@example.com', 'Isha')
    const payment = await toPro(w)
    const number = await halfWay(payment)
    const mails = sent.length
    expect((await daily(soon())).recovered).toBe(1)
    expect((await paymentRows(api)).find((p) => p.id === payment.id)).toMatchObject({
      status: 'paid',
      invoiceNumber: number,
    })
    expect(await subscriptionRow(api, w.id)).toMatchObject({ plan: 'pro', status: 'active' })
    expect((await workspaceRow(api, w.id)).planId).toBe('pro')
    expect(sent.slice(mails).map((m) => [m.to, m.subject])).toEqual([
      ['isha@example.com', 'Your Linksmyevent receipt'],
    ])
    expect((await daily(soon())).recovered).toBe(0)
  })

  it('one that a later payment took the place of is left alone, then given up', async () => {
    const w = await onPlus('jaya@example.com', 'Jaya')
    const first = await toPro(w)
    await halfWay(first)
    const second = await toPro(w)
    expect(
      await applyPayment(api.env, api.db, deps(), {
        payment: second,
        razorpayPaymentId: null,
        amountPaise: 0,
        now: new Date(),
      }),
    ).toBe('applied')
    const mails = sent.length
    expect((await daily(soon())).recovered).toBe(0)
    expect((await paymentRows(api)).find((p) => p.id === first.id)?.status).toBe('created')
    await daily(new Date(Date.now() + 4 * DAY))
    expect((await paymentRows(api)).find((p) => p.id === first.id)?.status).toBe('failed')
    expect(sent.slice(mails).filter((m) => m.to === 'jaya@example.com')).toHaveLength(0)
  })
})
