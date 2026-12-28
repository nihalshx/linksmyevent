import { schema } from '@linksmyevent/db'
import { kvKeys, type PublishedSnapshot } from '@linksmyevent/renderer'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { testApi } from './helpers'

/** Page settings and the page password (plan 2026-12-02-page-features, Tasks 4 and 5). */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
let couple: Client
beforeAll(async () => {
  api = await testApi()
  couple = await api.signIn('anu@example.com')
})
afterAll(() => api.dispose())

/** A page with one function, so it can go live. */
async function newPage(who: Client = couple, names = ['Anu', 'Rahul']) {
  const created = await json(
    await who.addPage({
      occasion: 'wedding',
      primary: names[0],
      secondary: names[1],
      mainDate: '2027-02-14',
    }),
  )
  const content = created.event.content
  content.functions = [
    {
      id: 'fn_wedding0001',
      name: 'Wedding',
      startsAt: '2027-02-14T10:30:00+05:30',
      venueName: 'Bolgatty Palace',
      rsvpEnabled: true,
    },
  ]
  const saved = await json(await who.put(`/v1/events/${created.event.id}/content`, { content }))
  return saved.event as { id: string; content: any }
}
const snapshotOf = (id: string) => api.kv.get<PublishedSnapshot>(kvKeys.published(id), 'json')

describe('PUT /v1/events/:id/settings', () => {
  it('reaches the draft of a page that is not live', async () => {
    const page = await newPage()
    const res = await couple.put(`/v1/events/${page.id}/settings`, { allowDownload: true })
    expect(res.status).toBe(200)
    expect((await json(res)).event.content.album.allowDownload).toBe(true)
    expect((await json(await couple.get(`/v1/events/${page.id}`))).event.content.album.allowDownload).toBe(
      true,
    )
    expect(await snapshotOf(page.id)).toBeNull()
  })

  it('changes the live page at once, and only the settings', async () => {
    const page = await newPage()
    await couple.post(`/v1/events/${page.id}/publish`)
    const before = (await snapshotOf(page.id))!
    // A story written but not published yet must stay off the live page.
    const draft = structuredClone(page.content)
    draft.story = { text: 'We met at a wedding.' }
    draft.functions = page.content.functions
    await couple.put(`/v1/events/${page.id}/content`, { content: draft })
    await new Promise((r) => setTimeout(r, 5))
    const res = await couple.put(`/v1/events/${page.id}/settings`, { easyMode: true })
    expect(res.status).toBe(200)
    const after = (await snapshotOf(page.id))!
    expect(after.content.settings.easyMode).toBe(true)
    expect(after.content.story).toBeUndefined()
    expect(after.publishedAt).not.toBe(before.publishedAt)
  })

  it('leaves no unpublished changes when the settings were the only change', async () => {
    const page = await newPage()
    await couple.post(`/v1/events/${page.id}/publish`)
    const res = await json(await couple.put(`/v1/events/${page.id}/settings`, { indexable: true }))
    expect(res.event.hasUnpublishedChanges).toBe(false)
    expect((await snapshotOf(page.id))!.content.settings.indexable).toBe(true)
  })

  it('turns the save-the-date on and off on the live page', async () => {
    const page = await newPage()
    await couple.post(`/v1/events/${page.id}/publish`)
    const on = { on: true, scratch: true, photoStrip: false, countdown: true }
    await couple.put(`/v1/events/${page.id}/settings`, { saveTheDate: on })
    expect((await snapshotOf(page.id))!.content.saveTheDate).toEqual(on)
    await couple.put(`/v1/events/${page.id}/settings`, { saveTheDate: { ...on, on: false } })
    expect((await snapshotOf(page.id))!.content.saveTheDate?.on).toBe(false)
  })

  it('lets only a Plus couple turn the badge off (owner, 28 Dec 2026)', async () => {
    const page = await newPage()
    await couple.post(`/v1/events/${page.id}/publish`)
    const refused = await couple.put(`/v1/events/${page.id}/settings`, { badge: false })
    expect(refused.status).toBe(403)
    expect((await json(refused)).error.code).toBe('plan_needed')
    expect((await snapshotOf(page.id))!.content.settings.badge).toBeUndefined()
    await api.d1.prepare("UPDATE workspaces SET plan_id = 'plus'").run()
    const ok = await couple.put(`/v1/events/${page.id}/settings`, { badge: false })
    await api.d1.prepare("UPDATE workspaces SET plan_id = 'free'").run()
    expect(ok.status).toBe(200)
    expect((await snapshotOf(page.id))!.content.settings.badge).toBe(false)
    // Turning it back on is always allowed.
    expect((await couple.put(`/v1/events/${page.id}/settings`, { badge: true })).status).toBe(200)
  })

  it('needs an editor, and refuses unknown fields', async () => {
    const page = await newPage()
    const viewer = await api.signIn('aunt@example.com')
    const users = await api.db.select().from(schema.users).all()
    const aunt = users.find((u) => u.email === 'aunt@example.com')!
    const event = (await api.db.select().from(schema.events).all()).find((e) => e.id === page.id)!
    await api.db
      .insert(schema.workspaceMembers)
      .values({ workspaceId: event.workspaceId, userId: aunt.id, role: 'viewer' })
    expect((await viewer.put(`/v1/events/${page.id}/settings`, { easyMode: true })).status).toBe(404)
    const bad = await couple.put(`/v1/events/${page.id}/settings`, { password: 'x' })
    expect(bad.status).toBe(400)
  })

  // The Pro photo album is gone (owner, Dec 2026): its switch is an unknown field like any other.
  it('refuses the photo album switch, and changes nothing', async () => {
    const page = await newPage()
    const res = await couple.put(`/v1/events/${page.id}/settings`, { photoAlbum: { on: true } })
    expect(res.status).toBe(400)
    expect((await couple.put(`/v1/events/${page.id}/settings`, { photoAlbum: null })).status).toBe(400)
    const after = (await json(await couple.get(`/v1/events/${page.id}`))).event
    expect(after.content.photoAlbum).toBeUndefined()
    expect(after.content).toEqual(page.content)
  })
})

describe('PUT /v1/events/:id/password', () => {
  const hashOf = async (id: string) =>
    (await api.db.select().from(schema.events).all()).find((e) => e.id === id)!.passwordHash

  it('stores the password hashed and never sends it back', async () => {
    const page = await newPage()
    const res = await couple.put(`/v1/events/${page.id}/password`, { password: 'Marigold' })
    expect(res.status).toBe(200)
    const text = await res.text()
    expect(text).not.toContain('pbkdf2')
    expect(text.toLowerCase()).not.toContain('marigold')
    expect(JSON.parse(text).event.hasPassword).toBe(true)
    expect(await hashOf(page.id)).toMatch(/^pbkdf2\$/)
    const view = await (await couple.get(`/v1/events/${page.id}`)).text()
    expect(view).not.toContain('pbkdf2')
  })

  it('a live page asks for it at once, and a new publish keeps it', async () => {
    const page = await newPage()
    await couple.post(`/v1/events/${page.id}/publish`)
    await couple.put(`/v1/events/${page.id}/password`, { password: 'marigold' })
    const hash = await hashOf(page.id)
    expect((await snapshotOf(page.id))!.passwordHash).toBe(hash)
    await couple.post(`/v1/events/${page.id}/publish`)
    expect((await snapshotOf(page.id))!.passwordHash).toBe(hash)
  })

  it('can be removed', async () => {
    const page = await newPage()
    await couple.post(`/v1/events/${page.id}/publish`)
    await couple.put(`/v1/events/${page.id}/password`, { password: 'marigold' })
    const res = await json(await couple.put(`/v1/events/${page.id}/password`, { password: null }))
    expect(res.event.hasPassword).toBe(false)
    expect(await hashOf(page.id)).toBeNull()
    expect((await snapshotOf(page.id))!.passwordHash).toBeUndefined()
  })

  it('refuses a short password', async () => {
    const page = await newPage()
    const res = await couple.put(`/v1/events/${page.id}/password`, { password: 'abc' })
    expect(res.status).toBe(400)
    expect((await json(res)).error.message).toBe('Use at least 6 letters or numbers.')
  })

  it('only the owner sets it', async () => {
    const page = await newPage()
    const helper = await api.signIn('helper@example.com')
    const users = await api.db.select().from(schema.users).all()
    const id = users.find((u) => u.email === 'helper@example.com')!.id
    const event = (await api.db.select().from(schema.events).all()).find((e) => e.id === page.id)!
    await api.db
      .insert(schema.workspaceMembers)
      .values({ workspaceId: event.workspaceId, userId: id, role: 'editor' })
    expect((await helper.put(`/v1/events/${page.id}/password`, { password: 'marigold' })).status).toBe(404)
  })
})

describe('designs stored before font choices existed', () => {
  it('still list, with no font choices', async () => {
    const { kvKeys: keys } = await import('@linksmyevent/renderer')
    const starter = await api.kv.get<{ manifest: Record<string, unknown> }>(
      keys.template('midnight-lace', '1.0.0'),
      'json',
    )
    const { fontChoices: _gone, ...manifest } = starter!.manifest
    await api.kv.put(
      keys.template('oldone', '1.0.0'),
      JSON.stringify({ ...starter, manifest: { ...manifest, id: 'oldone' } }),
    )
    await api.db.insert(schema.templates).values({
      id: 'tpl_oldone',
      slug: 'oldone',
      name: 'Old one',
      occasions: ['wedding'],
      tier: 'free',
      status: 'published',
      currentVersion: '1.0.0',
    })
    const res = await couple.get('/v1/templates')
    expect(res.status).toBe(200)
    const old = (await json(res)).templates.find((t: { id: string }) => t.id === 'oldone')
    expect(old.fontChoices).toEqual([])
    const pub = await couple.get('/v1/public/make/designs')
    expect(pub.status).toBe(200)
  })
})
