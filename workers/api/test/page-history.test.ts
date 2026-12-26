import { kvKeys, type PublishedSnapshot } from '@linksmyevent/renderer'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { testApi } from './helpers'

/** Page history and going back (plan 2026-12-02-account-tools, Task 5; board PageHistory). */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
let owner: Client
let eventId: string
let workspaceId: string

const snapshot = () => api.kv.get<PublishedSnapshot>(kvKeys.published(eventId), 'json')
const versions = async (who: Client = owner) =>
  (await json(await who.get(`/v1/events/${eventId}/versions`))).versions
const draft = async () => (await json(await owner.get(`/v1/events/${eventId}`))).event.content
const publish = async () => expect((await owner.post(`/v1/events/${eventId}/publish`)).status).toBe(200)
const count = async (table: string) =>
  (await api.d1
    .prepare(`SELECT count(*) AS n FROM ${table} WHERE event_id = ?`)
    .bind(eventId)
    .first<{ n: number }>())!.n

beforeAll(async () => {
  api = await testApi()
  owner = await api.signIn('anu@example.com')
  const created = await json(
    await owner.post('/v1/events', {
      occasion: 'wedding',
      primary: 'Anu',
      secondary: 'Rahul',
      mainDate: '2027-02-14',
    }),
  )
  eventId = created.event.id
  workspaceId = (await api.d1
    .prepare('SELECT workspace_id AS w FROM events WHERE id = ?')
    .bind(eventId)
    .first<{ w: string }>())!.w
  const r2Key = `media/${workspaceId}/${eventId}/med_history001`
  for (const w of [400, 800, 1600]) await api.r2.put(`${r2Key}/${w}.webp`, new Uint8Array([1, 2, 3]))
  await api.d1
    .prepare(
      "INSERT INTO media (id, workspace_id, event_id, r2_key, width, height, bytes, mime, created_at) VALUES ('med_history001', ?, ?, ?, 1600, 1067, 9, 'image/webp', ?)",
    )
    .bind(workspaceId, eventId, r2Key, new Date().toISOString())
    .run()
  const content = created.event.content
  content.functions = [
    {
      id: 'fn_wedding0001',
      name: 'Wedding',
      startsAt: '2027-02-14T10:30:00+05:30',
      venueName: 'Bolgatty',
      rsvpEnabled: true,
    },
  ]
  content.album = { ...content.album, photos: [{ id: 'med_history001', w: 1600, h: 1067 }] }
  await owner.put(`/v1/events/${eventId}/content`, { content })
})
afterAll(() => api.dispose())

describe('page history', () => {
  it('records each publish in plain words, newest first', async () => {
    await publish()
    expect((await versions()).map((v: { summary: string }) => v.summary)).toEqual(['Made the page live'])
    const content = await draft()
    content.functions[0].startsAt = '2027-02-14T19:00:00+05:30'
    await owner.put(`/v1/events/${eventId}/content`, { content })
    await publish()
    const list = await versions()
    expect(list.map((v: { summary: string }) => v.summary)).toEqual([
      'Changed the Wedding time to 7:00 pm',
      'Made the page live',
    ])
    expect(list.map((v: { current: boolean }) => v.current)).toEqual([true, false])
    expect(list[0].id).toMatch(/^pgv_/)
    const one = await json(await owner.get(`/v1/events/${eventId}/versions/${list[1].id}`))
    expect(one.version.content.functions[0].startsAt).toBe('2027-02-14T10:30:00+05:30')
  })

  it('going back changes only the page: settings, guests and replies stay; a deleted photo is left out', async () => {
    expect((await owner.put(`/v1/events/${eventId}/password`, { password: 'marigold' })).status).toBe(200)
    const song = { kind: 'library', id: 'med_song00000001', title: 'Shehnai' }
    expect(
      (await owner.put(`/v1/events/${eventId}/settings`, { wishes: false, music: { on: true, song } }))
        .status,
    ).toBe(200)
    await owner.post(`/v1/events/${eventId}/guests`, { name: 'Lakshmi', phone: '+919900000001' })
    const res = await api.app.request(
      `https://api.internal/v1/public/events/${eventId}/rsvp`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.5' },
        body: JSON.stringify({ name: 'Lakshmi', phone: '+919900000001', attending: 'yes' }),
      },
      api.env,
    )
    expect(res.status).toBe(200)
    // The photo leaves the live page first; only then are its files removed.
    const now = ((await (await owner.get(`/v1/events/${eventId}`)).json()) as any).event.content
    now.album.photos = []
    expect((await owner.put(`/v1/events/${eventId}/content`, { content: now })).status).toBe(200)
    await publish()
    expect((await owner.del(`/v1/events/${eventId}/media/med_history001`)).status).toBe(200)
    const [guests, replies] = [await count('guests'), await count('rsvps')]

    const first = (await versions()).at(-1)
    const back = await owner.post(`/v1/events/${eventId}/versions/${first.id}/restore`)
    expect(back.status).toBe(200)
    const snap = (await snapshot())!
    expect(snap.content.functions[0]!.startsAt).toBe('2027-02-14T10:30:00+05:30')
    expect(snap.content.album.photos).toEqual([])
    expect(snap.content.settings.wishes).toBe(false)
    expect(snap.content.music).toEqual({ on: true, song })
    expect(snap.passwordHash).toBeTruthy()
    expect([await count('guests'), await count('rsvps')]).toEqual([guests, replies])
    expect((await versions())[0].summary).toMatch(/^Went back to \d{1,2} \w{3}, \d{1,2}:\d{2} [ap]m$/)
  })

  it('a version that can’t go live now leaves the draft as it was', async () => {
    const content = await draft()
    content.look = { templateId: 'deluxe', palette: 'light' }
    await owner.put(`/v1/events/${eventId}/content`, { content })
    await publish()
    const deluxe = (await versions())[0]
    content.look = { templateId: 'midnight-lace', palette: 'light' }
    content.story = { ...(content.story ?? {}), text: 'Unpublished words' }
    await owner.put(`/v1/events/${eventId}/content`, { content })
    await api.d1.prepare("UPDATE templates SET status = 'retired' WHERE id = 'tpl_deluxe'").run()
    const res = await owner.post(`/v1/events/${eventId}/versions/${deluxe.id}/restore`)
    expect(res.status).toBe(409)
    const now = await draft()
    expect(now.look.templateId).toBe('midnight-lace')
    expect(now.story.text).toBe('Unpublished words')
    await api.d1.prepare("UPDATE templates SET status = 'published' WHERE id = 'tpl_deluxe'").run()
  })

  it('keeps the newest 30', { timeout: 60_000 }, async () => {
    for (let i = 0; i < 30; i++) await publish()
    expect(await count('page_versions')).toBe(30)
  })

  it('is for the couple and editors only', async () => {
    await owner.post(`/v1/events/${eventId}/helpers`, { email: 'amma@example.com', role: 'viewer' })
    const mail = api.outbox.filter((m) => m.to === 'amma@example.com').at(-1)!
    const token = mail.text.match(/\/account\/join\?t=([A-Za-z0-9_-]+)/)![1]
    const amma = await api.signIn('amma@example.com')
    await amma.post('/v1/invites/accept', { token })
    const id = (await versions())[1].id
    expect((await amma.get(`/v1/events/${eventId}/versions`)).status).toBe(404)
    expect((await amma.post(`/v1/events/${eventId}/versions/${id}/restore`)).status).toBe(404)
    const other = await api.signIn('meera@example.com')
    expect((await other.get(`/v1/events/${eventId}/versions/${id}`)).status).toBe(404)
    expect((await owner.post(`/v1/events/${eventId}/versions/pgv_nosuchversion/restore`)).status).toBe(404)
  })
})
