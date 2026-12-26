import type { EventContent, MediaRef } from '@linksmyevent/content'
import { schema } from '@linksmyevent/db'
import { kvKeys, type TemplateBundle } from '@linksmyevent/renderer'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { testApi } from './helpers'

/** Photos follow the design (plan 2026-12-03-photo-spots-free-built, Task 2; board AppPhotos). */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
let anu: Client

const form = () => {
  const bytes = new Uint8Array(64)
  bytes.set(new TextEncoder().encode('RIFF'), 0)
  bytes.set(new TextEncoder().encode('WEBP'), 8)
  const f = new FormData()
  f.set('width', '1600')
  f.set('height', '1200')
  for (const s of [400, 800, 1600]) f.set(`w${s}`, new File([bytes], 'p.webp', { type: 'image/webp' }))
  return f
}
const upload = (id: string, who: Client = anu) => who.form(`/v1/events/${id}/media`, form())
async function page(primary: string) {
  const res = await anu.addPage({ occasion: 'wedding', primary, mainDate: '2027-02-14' })
  return (await json(res)).event as { id: string; content: EventContent }
}
const save = async (id: string, content: EventContent) => {
  const res = await anu.put(`/v1/events/${id}/content`, { content })
  expect(res.status).toBe(200)
  return (await json(res)).event
}
/** Upload `n` photos and put them on the page: the cover, the story, then the gallery. */
async function fill(event: { id: string; content: EventContent }, n: number) {
  const refs: MediaRef[] = []
  for (let i = 0; i < n; i++) {
    const res = await upload(event.id)
    expect(res.status).toBe(201)
    refs.push((await json(res)).media)
  }
  const content = structuredClone(event.content)
  const [cover, story, ...gallery] = refs
  if (cover) content.cover.photo = cover
  if (story) content.story = { text: 'We met in Kochi.', photo: story }
  content.album.photos = gallery
  await save(event.id, content)
  return { refs, content }
}

beforeAll(async () => {
  api = await testApi()
  // A design with little room: a cover and one gallery photo.
  const starter = (await api.kv.get<TemplateBundle>(kvKeys.template('midnight-lace', '1.0.0'), 'json'))!
  await api.kv.put(
    kvKeys.template('tiny', '1.0.0'),
    JSON.stringify({
      ...starter,
      manifest: {
        ...starter.manifest,
        id: 'tiny',
        name: 'Tiny',
        photoSpots: { cover: true, story: false, gallery: 1 },
        options: ['liveMap', 'dressColours'],
      },
    }),
  )
  await api.db.insert(schema.templates).values({
    id: 'tpl_tiny',
    slug: 'tiny',
    name: 'Tiny',
    occasions: ['wedding'],
    tier: 'free',
    status: 'published',
    currentVersion: '1.0.0',
  })
  anu = await api.signIn('anu@example.com')
})
afterAll(() => api.dispose())

describe('photos follow the design', () => {
  it('tells the account how many photos the design shows', async () => {
    const event = await page('Anu')
    const view = (await json(await anu.get(`/v1/events/${event.id}`))).event
    expect(view.photoSpots).toMatchObject({ cover: true, story: true, gallery: 4 })
    // And the shape of each, for placing and cutting photos.
    expect(view.photoSpots.shapes.gallery.length).toBeGreaterThan(0)
    expect(view.designName).toBe('Midnight Lace')
    // The switches the design offers the couple (owner, 26 Dec 2026): none on Midnight Lace.
    expect(view.designOptions).toEqual([])
    const list = (await json(await anu.get('/v1/templates'))).templates as any[]
    expect(list.find((t) => t.id === 'tiny').photoSpots).toEqual({ cover: true, story: false, gallery: 1 })
  })

  it('refuses the photo after the last spot, in plain words, and lets one in after a removal', async () => {
    const event = await page('Meera')
    const { refs, content } = await fill(event, 6)
    const seventh = await upload(event.id)
    expect(seventh.status).toBe(403)
    expect((await json(seventh)).error).toEqual({
      code: 'limit_reached',
      message: 'Your design, Midnight Lace, has room for 6 photos. Remove one to add another.',
    })
    const last = refs.at(-1)!
    content.album.photos = content.album.photos.filter((p) => p.id !== last.id)
    await save(event.id, content)
    expect((await anu.del(`/v1/events/${event.id}/media/${last.id}`)).status).toBe(200)
    expect((await upload(event.id)).status).toBe(201)
  })

  it('counts photos still on their way to the page, so the spots cannot be overfilled', async () => {
    const event = await page('Devi')
    for (let i = 0; i < 6; i++) expect((await upload(event.id)).status).toBe(201)
    expect((await upload(event.id)).status).toBe(403)
  })

  it('lets one photo in when several arrive at once for the last spot', async () => {
    const event = await page('Gauri')
    await fill(event, 5)
    const results = await Promise.all([
      upload(event.id),
      upload(event.id),
      upload(event.id),
      upload(event.id),
    ])
    expect(results.map((r) => r.status).sort()).toEqual([201, 403, 403, 403])
    const stored = await api.d1
      .prepare('SELECT count(*) AS n FROM media WHERE event_id = ?')
      .bind(event.id)
      .first<{ n: number }>()
    expect(stored!.n).toBe(6)
  })

  it('keeps a photo’s files while the live page still shows it', async () => {
    const event = await page('Hema')
    const { refs, content } = await fill(event, 3)
    content.functions = [
      {
        id: 'fn_wedding0001',
        name: 'Wedding',
        startsAt: '2027-02-14T10:30:00+05:30',
        venueName: 'Bolgatty',
        rsvpEnabled: true,
      },
    ] as EventContent['functions']
    await save(event.id, content)
    expect((await anu.post(`/v1/events/${event.id}/publish`)).status).toBe(200)
    const gone = refs[2]!
    content.album.photos = []
    await save(event.id, content)
    expect((await anu.del(`/v1/events/${event.id}/media/${gone.id}`)).status).toBe(200)
    // Guests still see it until the couple publishes the change.
    expect((await anu.get(`/v1/events/${event.id}/media/${gone.id}/400.webp`)).status).toBe(200)
    expect((await anu.post(`/v1/events/${event.id}/publish`)).status).toBe(200)
    expect((await anu.del(`/v1/events/${event.id}/media/${gone.id}`)).status).toBe(200)
    expect((await anu.get(`/v1/events/${event.id}/media/${gone.id}/400.webp`)).status).toBe(404)
  })

  it('a photo changed on a live page does not hold a place once the change is published', async () => {
    const event = await page('Isha')
    const { content } = await fill(event, 6)
    content.functions = [
      {
        id: 'fn_wedding0001',
        name: 'Wedding',
        startsAt: '2027-02-14T10:30:00+05:30',
        venueName: 'Bolgatty',
        rsvpEnabled: true,
      },
    ] as EventContent['functions']
    await save(event.id, content)
    expect((await anu.post(`/v1/events/${event.id}/publish`)).status).toBe(200)
    const gone = content.album.photos.pop()!
    await save(event.id, content)
    expect((await json(await anu.del(`/v1/events/${event.id}/media/${gone.id}`))).kept).toBe(true)
    expect((await anu.post(`/v1/events/${event.id}/publish`)).status).toBe(200)
    expect((await upload(event.id)).status).toBe(201)
  })

  it('applies on every plan: the old "100 photos on Free" rule is gone', async () => {
    await api.d1.prepare(`UPDATE feature_flags SET enabled = 0 WHERE key = 'beta_unlimited'`).run()
    const event = await page('Latha')
    await fill(event, 6)
    const refused = await upload(event.id)
    expect((await json(refused)).error.message).toContain('room for 6 photos')
    await api.d1.prepare(`UPDATE feature_flags SET enabled = 1 WHERE key = 'beta_unlimited'`).run()
  })

  it('keeps every photo when the design changes to one with less room, and still fills its empty spots', async () => {
    const event = await page('Asha')
    // Four gallery photos and nothing else.
    const refs: MediaRef[] = []
    for (let i = 0; i < 4; i++) refs.push((await json(await upload(event.id))).media)
    const content = structuredClone(event.content)
    content.album.photos = refs
    content.look.templateId = 'tiny'
    const view = await save(event.id, content)
    expect(view.photoSpots).toEqual({ cover: true, story: false, gallery: 1 })
    expect(view.designOptions).toEqual(['liveMap', 'dressColours'])
    expect(view.designName).toBe('Tiny')
    expect(view.content.album.photos).toHaveLength(4)
    // Tiny shows one gallery photo and has an empty cover spot: three photos are kept, one more fits.
    const cover = await upload(event.id)
    expect(cover.status).toBe(201)
    content.cover.photo = (await json(cover)).media
    await save(event.id, content)
    const full = await upload(event.id)
    expect((await json(full)).error.message).toBe(
      'Your design, Tiny, has room for 2 photos. Remove one to add another.',
    )
    // Back to the first design: all four gallery photos and the cover are still there.
    content.look.templateId = 'midnight-lace'
    const back = await save(event.id, content)
    expect(back.content.album.photos.map((p: MediaRef) => p.id)).toEqual(refs.map((r) => r.id))
    expect(back.content.cover.photo.id).toBe(content.cover.photo!.id)
    expect((await upload(event.id)).status).toBe(201)
  })

  it('clears away an upload that never reached the page, so it does not hold a spot for ever', async () => {
    const event = await page('Rekha')
    const { refs } = await fill(event, 5)
    const lost = (await json(await upload(event.id))).media as MediaRef
    expect((await upload(event.id)).status).toBe(403)
    const longAgo = new Date(Date.now() - 11 * 60 * 1000).toISOString()
    await api.d1.prepare('UPDATE media SET created_at = ? WHERE id = ?').bind(longAgo, lost.id).run()
    expect((await upload(event.id)).status).toBe(201)
    const left = await api.d1.prepare('SELECT id FROM media WHERE event_id = ?').bind(event.id).all()
    const ids = left.results.map((r) => r.id)
    expect(ids).not.toContain(lost.id)
    for (const r of refs) expect(ids).toContain(r.id)
    expect(await api.r2.head(`media/${(await wsOf(event.id))!}/${event.id}/${lost.id}/800.webp`)).toBeNull()
  })

  it('never holds more than 40 photos for one page, whatever the page says', async () => {
    const event = await page('Uma')
    const ws = (await wsOf(event.id))!
    const refs: MediaRef[] = []
    for (let i = 0; i < 40; i++) {
      const id = `med_many${String(i).padStart(8, '0')}`
      await api.d1
        .prepare(
          "INSERT INTO media (id, workspace_id, event_id, r2_key, width, height, bytes, mime, created_at) VALUES (?, ?, ?, ?, 1600, 1067, 12, 'image/webp', ?)",
        )
        .bind(id, ws, event.id, `media/${ws}/${event.id}/${id}`, new Date().toISOString())
        .run()
      refs.push({ id, w: 1600, h: 1067 })
    }
    const content = structuredClone(event.content)
    content.look.templateId = 'tiny'
    content.album.photos = refs
    await save(event.id, content)
    // Tiny's cover spot is empty, but the page already holds 40.
    const res = await upload(event.id)
    expect(res.status).toBe(403)
    expect((await json(res)).error.code).toBe('limit_reached')
  })

  it('takes a cut of a photo on a full page, keeps the whole photo, and clears an old cut away', async () => {
    const event = await page('Lekha')
    const { refs, content } = await fill(event, 6)
    const cut = (of: string) => anu.form(`/v1/events/${event.id}/media?cropOf=${of}`, form())
    const first = await cut(refs[2]!.id)
    expect(first.status).toBe(201)
    const cropped = (await json(first)).media as MediaRef
    const at = content.album.photos.findIndex((p) => p.id === refs[2]!.id)
    const crop = { x: 0.1, y: 0, w: 0.5, h: 1 }
    content.album.photos[at] = { ...cropped, full: refs[2]!, crop }
    await save(event.id, content)

    // Only a photo that is on the page can be cut, and a full page still takes no new photo.
    expect((await cut('med_nothere0001')).status).toBe(404)
    expect((await upload(event.id)).status).toBe(403)

    // "Change photo": a new photo may come in the place of one that is there, and again when the save failed.
    const instead = () => anu.form(`/v1/events/${event.id}/media?insteadOf=${refs[0]!.id}`, form())
    const swapped = await instead()
    expect(swapped.status).toBe(201)
    const again = await instead()
    expect(again.status).toBe(201)
    for (const res of [swapped, again])
      await anu.del(`/v1/events/${event.id}/media/${(await json(res)).media.id}`)

    // Saved again from a phone that still has the page as it was: a cut that is gone reads as the whole photo.
    const gone = (await json(await cut(refs[4]!.id))).media as MediaRef
    const stale = structuredClone(content)
    const where = stale.album.photos.findIndex((p) => p.id === refs[4]!.id)
    if (where < 0) throw new Error('no photo to cut')
    stale.album.photos[where] = { ...gone, full: refs[4]!, crop }
    await anu.del(`/v1/events/${event.id}/media/${gone.id}`)
    const saved = await json(await anu.put(`/v1/events/${event.id}/content`, { content: stale }))
    expect(saved.event.content.album.photos[where]).toEqual(refs[4])

    // The preview shows the cut, and an old cut that nothing uses goes; the whole photo stays.
    const old = (await json(await cut(refs[2]!.id))).media as MediaRef
    await api.d1
      .prepare("UPDATE media SET created_at = '2026-01-01T00:00:00.000Z' WHERE event_id = ?")
      .bind(event.id)
      .run()
    expect((await cut(refs[3]!.id)).status).toBe(201)
    const left = await api.d1.prepare('SELECT id FROM media WHERE event_id = ?').bind(event.id).all()
    const ids = left.results.map((r) => r.id)
    expect(ids).not.toContain(old.id)
    expect(ids).toEqual(expect.arrayContaining([cropped.id, ...refs.map((r) => r.id)]))
  })
})

async function wsOf(eventId: string) {
  const row = await api.d1.prepare('SELECT workspace_id FROM events WHERE id = ?').bind(eventId).first()
  return row?.workspace_id as string | undefined
}
