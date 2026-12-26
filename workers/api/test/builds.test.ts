import { deleteUnusedDraft, schema } from '@linksmyevent/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ADMIN, APP, staffClient, testApi } from './helpers'

/** Built for you (plan 2026-12-03-photo-spots-free-built, Task 4; boards BuiltForYou and AdminBuilds). */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
let couple: Client
let other: Client
/** The staff member who builds the page: in admin, and in the account (the same sign-in). */
let builder: Client
let builderAccount: Client
let colleague: Client
let colleagueAccount: Client
let moderator: Client
let buildId: string
let eventId: string

const sent = {
  occasion: 'wedding',
  primary: 'Anu',
  secondary: 'Rahul',
  date: '2027-02-14',
  functions: 'Haldi 12 Feb 10 am at home. Wedding 14 Feb 10:30 am, Bolgatty Palace, Kochi.',
  about: 'We met at college in Kochi.',
  design: 'choose',
}
const audit = async () =>
  (
    await api.d1
      .prepare(
        "SELECT action, target_type AS targetType, target_id AS targetId, details FROM audit_log WHERE action LIKE 'build.%' ORDER BY created_at, rowid",
      )
      .all<{ action: string; targetType: string; targetId: string; details: string }>()
  ).results
const status = async () =>
  (await api.d1
    .prepare('SELECT status FROM build_requests WHERE id = ?')
    .bind(buildId)
    .first<{ status: string }>())!.status
const page = (who: Client) => who.get(`/v1/events/${eventId}`)

beforeAll(async () => {
  api = await testApi()
  couple = await api.signIn('anu@example.com')
  other = await api.signIn('meera@example.com')
  builder = await staffClient(api, 'dee@linksmyevent.com', 'designer')
  builderAccount = builder.with({}, APP)
  colleague = await staffClient(api, 'sam@linksmyevent.com', 'support')
  colleagueAccount = colleague.with({}, APP)
  moderator = await staffClient(api, 'mo@linksmyevent.com', 'moderator')
})
afterAll(() => api.dispose())

describe('a couple asks our team to build their page', () => {
  it('needs the details, in plain words', async () => {
    const res = await couple.post('/v1/builds', { ...sent, functions: '' })
    expect(res.status).toBe(400)
    expect((await json(res)).error.message).toBe(
      'Please tell us your functions, with dates, times and places.',
    )
  })

  it('makes the request and a draft page in their own account', async () => {
    const res = await couple.post('/v1/builds', sent)
    expect(res.status).toBe(201)
    const { build } = await json(res)
    expect(build.id).toMatch(/^bld_/)
    expect(build.status).toBe('new')
    expect(build.details).toMatchObject({ primary: 'Anu', secondary: 'Rahul', date: '2027-02-14' })
    buildId = build.id
    eventId = build.eventId
    const event = (await json(await page(couple))).event
    expect(event.role).toBe('owner')
    expect(event.status).toBe('draft')
    expect(event.content.people).toMatchObject({ primary: 'Anu', secondary: 'Rahul' })
    expect(event.content.mainDate).toBe('2027-02-14')
    expect((await json(await couple.get('/v1/builds'))).builds.map((b: { id: string }) => b.id)).toEqual([
      buildId,
    ])
  })

  it('takes one request at a time', async () => {
    const res = await couple.post('/v1/builds', sent)
    expect(res.status).toBe(409)
    expect((await json(res)).error.code).toBe('already_open')
  })

  it('shows a couple only their own requests', async () => {
    expect((await json(await other.get('/v1/builds'))).builds).toEqual([])
    expect((await other.post(`/v1/builds/${buildId}/changes`, { text: 'Hello' })).status).toBe(404)
  })
})

describe('a couple who already have a page', () => {
  it('asks our team to work on that page: no second page is made', async () => {
    const theirs = await api.signIn('oldpage@example.com')
    const made = await theirs.post('/v1/events', {
      occasion: 'wedding',
      primary: 'Isha',
      mainDate: '2027-02-14',
    })
    const own = (await json(made)).event
    const res = await theirs.post('/v1/builds', { ...sent, primary: 'Isha' })
    expect(res.status).toBe(201)
    const { build } = await json(res)
    expect(build.eventId).toBe(own.id)
    expect((await json(await theirs.get('/v1/events'))).events).toHaveLength(1)
    expect((await theirs.post('/v1/builds', sent)).status).toBe(409)
    await api.d1.prepare('DELETE FROM build_requests WHERE id = ?').bind(build.id).run()
  })

  it('an older account with several pages: the open one is built, never someone else’s', async () => {
    const theirs = await api.signIn('twopages@example.com')
    const first = (
      await json(
        await theirs.post('/v1/events', { occasion: 'wedding', primary: 'Tara', mainDate: '2027-02-14' }),
      )
    ).event
    // A second page, as accounts could have before 26 Dec 2026.
    const row = (await api.db.select().from(schema.events).all()).find((e) => e.id === first.id)
    await api.db.insert(schema.events).values({ ...row!, id: 'evt_secondpage01', slug: 'tara-second-2027' })
    const someoneElse = await theirs.post('/v1/builds', { ...sent, eventId })
    const wrong = (await json(someoneElse)).build
    expect(wrong.eventId).not.toBe(eventId)
    await api.d1.prepare('DELETE FROM build_requests WHERE id = ?').bind(wrong.id).run()
    const { build } = await json(await theirs.post('/v1/builds', { ...sent, eventId: 'evt_secondpage01' }))
    expect(build.eventId).toBe('evt_secondpage01')

    // Cleaning up after a request that was not stored never takes a page another request sits on.
    await deleteUnusedDraft(api.db, 'evt_secondpage01')
    expect((await theirs.get('/v1/events/evt_secondpage01')).status).toBe(200)
    await api.d1.prepare('DELETE FROM build_requests WHERE id = ?').bind(build.id).run()
    await deleteUnusedDraft(api.db, 'evt_secondpage01')
    expect((await theirs.get('/v1/events/evt_secondpage01')).status).toBe(404)
  })
})

describe('our team’s queue', () => {
  it('is for the people who build pages', async () => {
    expect((await moderator.get('/v1/admin/builds')).status).toBe(403)
    expect((await moderator.post(`/v1/admin/builds/${buildId}/start`)).status).toBe(403)
    const { builds } = await json(await builder.get('/v1/admin/builds'))
    expect(builds).toHaveLength(1)
    expect(builds[0]).toMatchObject({ id: buildId, status: 'new', eventId, assigned: null })
    expect(builds[0].details.functions).toContain('Bolgatty')
    expect(builds[0].due).toBeTruthy()
  })

  it('nobody on the team can open the page before someone starts building it', async () => {
    expect((await page(builderAccount)).status).toBe(404)
  })

  it('"Start building it" gives the page to the person who tapped it', async () => {
    const res = await builder.post(`/v1/admin/builds/${buildId}/start`)
    expect(res.status).toBe(200)
    const { build } = await json(res)
    expect(build.status).toBe('building')
    expect(build.assigned.email).toBe('dee@linksmyevent.com')
    expect(build.pageUrl).toBe(`${APP}/account/page?open=${eventId}`)
    // Someone else cannot take it over.
    expect((await colleague.post(`/v1/admin/builds/${buildId}/start`)).status).toBe(409)
  })
})

describe('only the person building the page can open it', () => {
  it('opens and changes the page, and each is in the audit log with no names or words', async () => {
    const res = await page(builderAccount)
    expect(res.status).toBe(200)
    const event = (await json(res)).event
    expect(event.role).toBe('builder')
    const content = event.content
    content.story = { text: 'Anu and Rahul met at college in Kochi.' }
    expect((await builderAccount.put(`/v1/events/${eventId}/content`, { content })).status).toBe(200)
    expect((await json(await page(couple))).event.content.story.text).toContain('met at college')

    const rows = await audit()
    expect(rows.map((r) => r.action)).toEqual(['build.start', 'build.open', 'build.change'])
    expect(rows.every((r) => r.targetId === eventId || r.targetId === buildId)).toBe(true)
    const all = JSON.stringify(rows)
    for (const word of ['Anu', 'Rahul', 'Kochi', 'college', 'anu@example.com'])
      expect(all).not.toContain(word)
  })

  it('records an opening once in ten minutes, and every change', async () => {
    await page(builderAccount)
    await page(builderAccount)
    expect((await audit()).filter((r) => r.action === 'build.open')).toHaveLength(1)
  })

  it('lists the page among the builder’s pages', async () => {
    const { events } = await json(await builderAccount.get('/v1/events'))
    expect(events.find((e: { id: string }) => e.id === eventId)).toMatchObject({ role: 'builder' })
    const theirs = (await json(await colleagueAccount.get('/v1/events'))).events
    expect(theirs.find((e: { id: string }) => e.id === eventId)).toBeUndefined()
  })

  it('never shows the builder the guests, the replies or the wishes, and they cannot make the page live', async () => {
    for (const path of ['guests', 'wishes', 'stats', 'versions'])
      expect((await builderAccount.get(`/v1/events/${eventId}/${path}`)).status, path).toBe(404)
    expect((await builderAccount.post(`/v1/events/${eventId}/publish`)).status).toBe(404)
    expect((await builderAccount.post(`/v1/events/${eventId}/unpublish`)).status).toBe(404)
    expect(
      (await builderAccount.put(`/v1/events/${eventId}/password`, { password: 'kochi2027' })).status,
    ).toBe(404)
  })

  it('cannot change the couple’s page settings or how guests reply, whatever the builder sends', async () => {
    const before = (await json(await page(couple))).event.content
    const content = structuredClone(before)
    content.settings = { ...content.settings, indexable: true, easyMode: !before.settings.easyMode }
    content.rsvp = { ...content.rsvp, enabled: !before.rsvp.enabled }
    // From the order screen: replies and the countdown moved to the front, and switched the other way.
    const theirs = (type: string) => before.sections.find((s: { type: string }) => s.type === type)
    content.sections = [
      ...['rsvp', 'countdown'].map((type) => ({ ...theirs(type), enabled: !theirs(type).enabled })),
      ...before.sections.filter((s: { type: string }) => s.type !== 'rsvp' && s.type !== 'countdown'),
    ]
    content.album = { ...content.album, allowDownload: !before.album.allowDownload }
    content.saveTheDate = { on: true, scratch: false, photoStrip: false, countdown: true }
    content.thankYou = { on: true }
    content.cover = { ...content.cover, tagline: 'Two families, one celebration' }
    expect((await builderAccount.put(`/v1/events/${eventId}/content`, { content })).status).toBe(200)
    const after = (await json(await page(couple))).event.content
    expect(after.cover.tagline).toBe('Two families, one celebration')
    expect(after.settings).toEqual(before.settings)
    expect(after.rsvp).toEqual(before.rsvp)
    expect(after.sections.slice(0, 2)).toEqual([theirs('rsvp'), theirs('countdown')])
    expect(after.album.allowDownload).toBe(before.album.allowDownload)
    expect(after.saveTheDate).toEqual(before.saveTheDate)
    expect(after.thankYou).toEqual(before.thankYou)
  })

  it('loses the page when their role no longer builds pages, or their 2-step login is reset', async () => {
    const set = (sql: string) => api.d1.prepare(sql).run()
    await set(
      "UPDATE staff SET role = 'moderator' WHERE user_id = (SELECT id FROM users WHERE email = 'dee@linksmyevent.com')",
    )
    expect((await page(builderAccount)).status).toBe(404)
    await set(
      "UPDATE staff SET role = 'designer', two_factor_enabled = 0 WHERE user_id = (SELECT id FROM users WHERE email = 'dee@linksmyevent.com')",
    )
    expect((await page(builderAccount)).status).toBe(404)
    await set(
      "UPDATE staff SET two_factor_enabled = 1 WHERE user_id = (SELECT id FROM users WHERE email = 'dee@linksmyevent.com')",
    )
    expect((await page(builderAccount)).status).toBe(200)
  })

  it('other staff get "not found" on the page', async () => {
    expect((await page(colleagueAccount)).status).toBe(404)
    const content = (await json(await page(couple))).event.content
    expect((await colleagueAccount.put(`/v1/events/${eventId}/content`, { content })).status).toBe(404)
  })

  it('needs the builder’s 2-step login in this session', async () => {
    const session = (await api.d1
      .prepare(
        "SELECT s.id FROM sessions s JOIN users u ON u.id = s.user_id WHERE u.email = 'dee@linksmyevent.com' ORDER BY s.created_at DESC",
      )
      .first<{ id: string }>())!
    await api.kv.delete(`staff2fa:${session.id}`)
    expect((await page(builderAccount)).status).toBe(404)
    await api.kv.put(`staff2fa:${session.id}`, '1')
    expect((await page(builderAccount)).status).toBe(200)
  })
})

describe('the couple checks the page', () => {
  it('"Ready" emails the couple; only the builder can say so', async () => {
    expect((await colleague.post(`/v1/admin/builds/${buildId}/ready`)).status).toBe(403)
    api.outbox.length = 0
    const res = await builder.post(`/v1/admin/builds/${buildId}/ready`)
    expect(res.status).toBe(200)
    expect(await status()).toBe('with_couple')
    expect(api.outbox).toHaveLength(1)
    expect(api.outbox[0]!.to).toBe('anu@example.com')
    expect(api.outbox[0]!.subject).toBe('Your page is ready to check')
    expect(api.outbox[0]!.text).toContain(`${APP}/account`)
    // The builder keeps the page while the couple checks it.
    expect((await page(builderAccount)).status).toBe(200)
  })

  it('a change request goes back to the builder, by email with none of the couple’s words', async () => {
    api.outbox.length = 0
    const res = await couple.post(`/v1/builds/${buildId}/changes`, {
      text: 'Please move the sangeet to 7 pm.',
    })
    expect(res.status).toBe(200)
    expect(await status()).toBe('building')
    const { builds } = await json(await builder.get('/v1/admin/builds'))
    expect(builds[0].changes.at(-1).text).toBe('Please move the sangeet to 7 pm.')
    expect(api.outbox).toHaveLength(1)
    expect(api.outbox[0]!.to).toBe('dee@linksmyevent.com')
    expect(api.outbox[0]!.text).not.toContain('sangeet')
    expect(api.outbox[0]!.text).toContain(ADMIN)
  })

  it('keeps both notes when two are sent at the same moment', async () => {
    const both = await Promise.all([
      couple.post(`/v1/builds/${buildId}/changes`, { text: 'Note one' }),
      couple.post(`/v1/builds/${buildId}/changes`, { text: 'Note two' }),
    ])
    expect(both.map((r) => r.status)).toEqual([200, 200])
    const { builds } = await json(await builder.get('/v1/admin/builds'))
    const texts = builds[0].changes.map((c: { text: string }) => c.text)
    expect(texts).toEqual(
      expect.arrayContaining(['Please move the sangeet to 7 pm.', 'Note one', 'Note two']),
    )
  })

  it('after "Done" the builder gets "not found" on the page, and the couple can ask again', async () => {
    expect((await builder.post(`/v1/admin/builds/${buildId}/ready`)).status).toBe(200)
    expect((await builder.post(`/v1/admin/builds/${buildId}/done`)).status).toBe(200)
    expect(await status()).toBe('done')
    expect((await page(builderAccount)).status).toBe(404)
    const content = (await json(await page(couple))).event.content
    expect((await builderAccount.put(`/v1/events/${eventId}/content`, { content })).status).toBe(404)
    expect((await couple.post(`/v1/builds/${buildId}/changes`, { text: 'One more thing' })).status).toBe(409)
    expect((await audit()).map((r) => r.action)).toEqual(
      expect.arrayContaining(['build.start', 'build.open', 'build.change', 'build.ready', 'build.done']),
    )
    expect((await couple.post('/v1/builds', sent)).status).toBe(201)
  })
})
