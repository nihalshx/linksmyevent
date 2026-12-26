import { schema } from '@linksmyevent/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { staffClient, testApi } from './helpers'

/** What each design shows, and its New badge (plan 2026-12-02-admin-support-and-data, Task 1). */

type Api = Awaited<ReturnType<typeof testApi>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
let designer: Awaited<ReturnType<typeof staffClient>>
let lead: Awaited<ReturnType<typeof staffClient>>

beforeAll(async () => {
  api = await testApi()
  designer = await staffClient(api, 'designer@linksmyevent.com', 'designer')
  lead = await staffClient(api, 'lead@linksmyevent.com', 'lead_reviewer')
})
afterAll(() => api.dispose())

describe('design details in admin', () => {
  it('lists what each design shows, worked out from its files', async () => {
    const { templates } = await json(await designer.get('/v1/admin/templates'))
    const simple = templates.find((t: { slug: string }) => t.slug === 'midnight-lace')
    expect(simple.shows).toEqual(expect.arrayContaining(['Countdown', 'Functions', 'Replies']))
    expect(simple.shows).not.toContain('Names and date only')
    expect(simple.newUntil).toBeNull()
  })

  it('sets the New badge until a day, writes it down, and tells the website', async () => {
    const res = await lead.patch('/v1/admin/templates/midnight-lace', { newUntil: '2027-01-31' })
    expect(res.status).toBe(200)
    const audit = await api.db.select().from(schema.auditLog).all()
    expect(audit.at(-1)).toMatchObject({ action: 'template.new_until', targetId: 'midnight-lace' })
    const meta = JSON.parse((await api.kv.get('site:designs'))!)
    expect(meta['midnight-lace']).toMatchObject({ newUntil: '2027-01-31' })
    expect(meta['midnight-lace'].shows).toEqual(expect.arrayContaining(['Countdown']))
    expect((await lead.patch('/v1/admin/templates/midnight-lace', { newUntil: null })).status).toBe(200)
    expect(JSON.parse((await api.kv.get('site:designs'))!)['midnight-lace'].newUntil).toBeNull()
  })

  it('refuses a date that isn’t one, and staff without design rights', async () => {
    const bad = await lead.patch('/v1/admin/templates/midnight-lace', { newUntil: '31-01-2027' })
    expect(bad.status).toBe(400)
    expect((await json(bad)).error.code).toBe('invalid')
    const support = await staffClient(api, 'support@linksmyevent.com', 'support')
    expect(
      (await support.patch('/v1/admin/templates/midnight-lace', { newUntil: '2027-01-31' })).status,
    ).toBe(403)
  })
})

describe('designs for couples', () => {
  it('say what each shows and whether it is new', async () => {
    await lead.patch('/v1/admin/templates/midnight-lace', { newUntil: '2999-12-31' })
    const couple = await api.signIn('anu@example.com')
    const { templates } = await json(await couple.get('/v1/templates'))
    const simple = templates.find((t: { id: string }) => t.id === 'midnight-lace')
    expect(simple.isNew).toBe(true)
    expect(simple.shows).toEqual(expect.arrayContaining(['Functions']))
    const deluxe = templates.find((t: { id: string }) => t.id === 'deluxe')
    expect(deluxe.isNew).toBe(false)
  })
})
