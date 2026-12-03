import { FACE_DIMS, type EventContent } from '@linksmyevent/content'
import { schema } from '@linksmyevent/db'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { testApi } from './helpers'

/** Find yourself by face (plan 2026-12-03-pro-album-faces, Task 6; boards AlbumBuilder, GuestAlbumPage). */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
let anu: Client
let other: Client

const bytes = (head: string) => {
  const b = new Uint8Array(64)
  b.set(new TextEncoder().encode('RIFF'), 0)
  b.set(new TextEncoder().encode(head), 8)
  return b
}
const webp = () => bytes('WEBP')
const jpeg = () => {
  const b = new Uint8Array(64)
  b.set([0xff, 0xd8, 0xff, 0xdb, 0, 4, 1, 2, 0xff, 0xd9])
  return b
}
/** A person: every face of theirs is within a hair of `at`. */
const person = (at: number, wobble = 0) => [at + wobble, ...Array.from({ length: FACE_DIMS - 1 }, () => at)]
const ANU = 0.1
const RAHUL = -0.3 // far from Anu: 0.4 on each of 128 numbers

async function photo(id: string, who: Client = anu) {
  const f = new FormData()
  f.set('width', '1600')
  f.set('height', '1200')
  f.set('full', new File([jpeg()], 'IMG.jpg', { type: 'image/jpeg' }))
  for (const s of [600, 1600]) f.set(`w${s}`, new File([webp()], 'p.webp', { type: 'image/webp' }))
  const res = await who.form(`/v1/events/${id}/album/photos`, f)
  expect(res.status).toBe(201)
  return (await json(res)).photo.id as string
}
function facesForm(faces: number[][], pictures = faces.length) {
  const f = new FormData()
  f.set('faces', JSON.stringify(faces.map((d) => ({ d }))))
  for (let i = 0; i < pictures; i++) f.set(`face${i}`, new File([webp()], 'f.webp', { type: 'image/webp' }))
  return f
}
const found = (id: string, photoId: string, faces: number[][], who: Client = anu) =>
  who.form(`/v1/events/${id}/album/photos/${photoId}/faces`, facesForm(faces))
const faces = async (id: string, who: Client = anu) => json(await who.get(`/v1/events/${id}/album/faces`))
const settings = (id: string, photoAlbum: unknown, who: Client = anu) =>
  who.put(`/v1/events/${id}/settings`, { photoAlbum })
const internal = (id: string) => api.app.request(`https://api.internal/v1/internal/album/${id}`, {}, api.env)
const files = async (prefix: string) => (await api.env.MEDIA.list({ prefix })).objects.map((o) => o.key)

let n = 0
async function page(facesOn = true) {
  const res = await anu.post('/v1/events', {
    occasion: 'wedding',
    primary: `Anu${++n}`,
    mainDate: '2026-11-20',
  })
  const event = (await json(res)).event as { id: string; content: EventContent }
  // A function, so the page can go live.
  const content = structuredClone(event.content)
  content.functions = [
    {
      id: 'fn_wedding000000001',
      name: 'Wedding',
      startsAt: '2026-11-20T10:00:00+05:30',
      venueName: 'Lakeside Hall',
      rsvpEnabled: true,
    },
  ]
  expect((await anu.put(`/v1/events/${event.id}/content`, { content })).status).toBe(200)
  if (facesOn) expect((await settings(event.id, { on: false, faces: true })).status).toBe(200)
  return event.id
}
const setPlan = async (planId: string, beta: boolean) => {
  await api.db.update(schema.workspaces).set({ planId })
  await api.db.update(schema.featureFlags).set({ enabled: beta })
}

beforeAll(async () => {
  api = await testApi()
  anu = await api.signIn('anu@example.com')
  other = await api.signIn('someone@example.com')
})
beforeEach(() => setPlan('free', true))
afterEach(() => vi.restoreAllMocks())
afterAll(() => api.dispose())

describe('faces in the album', () => {
  it('puts the same person in one group and someone else in another', async () => {
    const id = await page()
    const [a, b, c] = [await photo(id), await photo(id), await photo(id)]
    expect((await found(id, a, [person(ANU)])).status).toBe(200)
    expect((await found(id, b, [person(ANU, 0.05), person(RAHUL)])).status).toBe(200)
    expect((await found(id, c, [person(RAHUL, -0.05)])).status).toBe(200)
    const view = await faces(id)
    expect(view.on).toBe(true)
    expect(view.faces.map((f: any) => [f.photos, f.hidden])).toEqual([
      [2, false],
      [2, false],
    ])
    expect(view.waiting).toBe(0)
    // Never the numbers.
    expect(JSON.stringify(view)).not.toMatch(/centre|"d"|0\.1/)
    const picture = await anu.get(`/v1/events/${id}/album/faces/${view.faces[0].id}.webp`)
    expect(picture.status).toBe(200)
    expect(picture.headers.get('content-type')).toBe('image/webp')
  })

  it('counts a photo once, however often its faces are sent', async () => {
    const id = await page()
    const a = await photo(id)
    await found(id, a, [person(ANU)])
    expect((await found(id, a, [person(ANU), person(RAHUL)])).status).toBe(200)
    const view = await faces(id)
    expect(view.faces).toHaveLength(1)
    expect(view.faces[0].photos).toBe(1)
  })

  it('counts a photo once when two devices send its faces at the same moment', async () => {
    const id = await page()
    const a = await photo(id)
    await Promise.all([found(id, a, [person(ANU)]), found(id, a, [person(ANU)])])
    const rows = await api.d1
      .prepare('SELECT n FROM album_faces WHERE event_id = ?')
      .bind(id)
      .all<{ n: number }>()
    expect(rows.results).toEqual([{ n: 1 }])
  })

  it('says how many photos have not been looked at yet', async () => {
    const id = await page()
    const a = await photo(id)
    await photo(id)
    expect((await faces(id)).waiting).toBe(2)
    await found(id, a, [])
    expect((await faces(id)).waiting).toBe(1)
  })

  it('refuses faces that are not whole, and pictures that are not pictures', async () => {
    const id = await page()
    const a = await photo(id)
    const bad = new FormData()
    bad.set('faces', JSON.stringify([{ d: [0.1, 0.2] }]))
    expect((await anu.form(`/v1/events/${id}/album/photos/${a}/faces`, bad)).status).toBe(400)
    const notWebp = facesForm([person(ANU)], 0)
    notWebp.set('face0', new File([jpeg()], 'f.jpg', { type: 'image/jpeg' }))
    expect((await anu.form(`/v1/events/${id}/album/photos/${a}/faces`, notWebp)).status).toBe(400)
    expect((await found(id, 'aph_nothere00000001', [person(ANU)])).status).toBe(404)
    expect((await faces(id)).faces).toEqual([])
  })

  it('is off until the couple turns it on, and for Pro only', async () => {
    const id = await page(false)
    const a = await photo(id)
    const off = await found(id, a, [person(ANU)])
    expect(off.status).toBe(409)
    expect((await json(off)).error.code).toBe('faces_off')
    expect((await faces(id)).on).toBe(false)
    const mine = await page()
    const b = await photo(mine)
    await setPlan('plus', false)
    expect((await found(mine, b, [person(ANU)])).status).toBe(403)
    expect((await anu.get(`/v1/events/${mine}/album/faces`)).status).toBe(403)
  })

  it('never matches faces of another page, and other people cannot read them', async () => {
    const one = await page()
    const two = await page()
    await found(one, await photo(one), [person(ANU)])
    await found(two, await photo(two), [person(ANU)])
    const [a, b] = [await faces(one), await faces(two)]
    expect(a.faces).toHaveLength(1)
    expect(b.faces).toHaveLength(1)
    expect(a.faces[0].id).not.toBe(b.faces[0].id)
    expect((await other.get(`/v1/events/${one}/album/faces`)).status).toBe(404)
    expect((await other.get(`/v1/events/${one}/album/faces/${a.faces[0].id}.webp`)).status).toBe(404)
    expect((await anu.get(`/v1/events/${two}/album/faces/${a.faces[0].id}.webp`)).status).toBe(404)
  })

  it('removes a person when their last photo is deleted', async () => {
    const id = await page()
    const [a, b] = [await photo(id), await photo(id)]
    await found(id, a, [person(ANU)])
    await found(id, b, [person(RAHUL)])
    const before = await files(`media/`)
    expect(before.filter((k) => k.includes(`${id}/album/faces/`))).toHaveLength(2)
    await anu.post(`/v1/events/${id}/album/photos/delete`, { ids: [b] })
    const view = await faces(id)
    expect(view.faces).toHaveLength(1)
    expect((await files(`media/`)).filter((k) => k.includes(`${id}/album/faces/`))).toHaveLength(1)
  })

  it('hides a person the couple chooses, and merges one person found twice', async () => {
    const id = await page()
    const [a, b, c, d] = [await photo(id), await photo(id), await photo(id), await photo(id)]
    // The same person, far enough apart at first to make two groups, close enough to merge.
    await found(id, a, [person(ANU)])
    await found(id, b, [person(ANU, 0.51)])
    await found(id, c, [person(ANU, 0.2)])
    await found(id, d, [person(ANU, 0.3)])
    expect((await faces(id)).faces).toHaveLength(2)
    const tidy = await anu.post(`/v1/events/${id}/album/faces/tidy`)
    expect((await json(tidy)).merged).toBe(1)
    const view = await faces(id)
    expect(view.faces).toHaveLength(1)
    expect(view.faces[0].photos).toBe(4)
    expect((await files('media/')).filter((k) => k.includes(`${id}/album/faces/`))).toHaveLength(1)

    const face = view.faces[0].id
    expect((await anu.put(`/v1/events/${id}/album/faces/${face}`, { hidden: true })).status).toBe(200)
    expect((await faces(id)).faces[0].hidden).toBe(true)
    expect((await other.put(`/v1/events/${id}/album/faces/${face}`, { hidden: false })).status).toBe(404)
  })

  it('keeps a hidden person hidden when two groups of them become one', async () => {
    const id = await page()
    const [a, b, c, d] = [await photo(id), await photo(id), await photo(id), await photo(id)]
    await found(id, a, [person(ANU)])
    await found(id, b, [person(ANU, 0.51)])
    await found(id, c, [person(ANU, 0.2)])
    await found(id, d, [person(ANU, 0.3)])
    const two = (await faces(id)).faces
    expect(two).toHaveLength(2)
    // Hide the second group: whichever of the two survives, the person stays hidden.
    await anu.put(`/v1/events/${id}/album/faces/${two[1].id}`, { hidden: true })
    await anu.post(`/v1/events/${id}/album/faces/tidy`)
    const one = (await faces(id)).faces
    expect(one).toHaveLength(1)
    expect(one[0].hidden).toBe(true)
  })

  it('changes one switch at a time: choosing a cover from an old screen deletes no faces', async () => {
    const id = await page()
    const a = await photo(id)
    await found(id, a, [person(ANU), person(RAHUL)])
    // A screen opened before face search was turned on sends only what it changes.
    expect((await settings(id, { cover: a })).status).toBe(200)
    const view = await faces(id)
    expect(view.on).toBe(true)
    expect(view.faces).toHaveLength(2)
    const event = (await json(await anu.get(`/v1/events/${id}`))).event
    expect(event.content.photoAlbum).toEqual({ on: false, faces: true, cover: a })
    // Turning it off by name still deletes them.
    expect((await settings(id, { faces: false })).status).toBe(200)
    expect((await files('media/')).filter((k) => k.includes(`${id}/album/faces/`))).toEqual([])
  })

  it('keeps nothing of faces that arrive while face search is being turned off', async () => {
    const id = await page()
    const a = await photo(id)
    const media = api.env.MEDIA
    let off: Promise<Response> | null = null
    // Face search is turned off from another screen while this photo's faces are being stored.
    api.env.MEDIA = new Proxy(media, {
      get(target, key) {
        const value = Reflect.get(target, key)
        if (key !== 'put') return typeof value === 'function' ? value.bind(target) : value
        return async (...args: Parameters<R2Bucket['put']>) => {
          if (!off && String(args[0]).includes('/album/faces/')) {
            off = Promise.resolve(settings(id, { faces: false }))
            await off
          }
          return target.put(...args)
        }
      },
    })
    const res = await Promise.resolve(found(id, a, [person(ANU)])).finally(() => (api.env.MEDIA = media))
    expect(off).not.toBeNull()
    expect((await off!).status).toBe(200)
    expect(res.status).toBe(409)
    const rows = await api.d1
      .prepare('SELECT count(*) AS f FROM album_faces WHERE event_id = ?')
      .bind(id)
      .first<{ f: number }>()
    expect(rows!.f).toBe(0)
    expect((await files('media/')).filter((k) => k.includes(`${id}/album/faces/`))).toEqual([])
  })

  it('deletes every face when the couple turns it off', async () => {
    const id = await page()
    const a = await photo(id)
    await found(id, a, [person(ANU), person(RAHUL)])
    expect((await settings(id, { on: false, faces: false })).status).toBe(200)
    const rows = await api.d1
      .prepare(
        'SELECT (SELECT count(*) FROM album_faces WHERE event_id = ?1) AS f, (SELECT count(*) FROM album_face_photos fp JOIN album_photos p ON p.id = fp.photo_id WHERE p.event_id = ?1) AS l',
      )
      .bind(id)
      .first<{ f: number; l: number }>()
    expect(rows).toEqual({ f: 0, l: 0 })
    expect((await files('media/')).filter((k) => k.includes(`${id}/album/faces/`))).toEqual([])
    // Turned on again, the photos are looked at afresh.
    await settings(id, { on: false, faces: true })
    expect((await faces(id)).waiting).toBe(1)
  })

  it('writes nothing of a face to the log', async () => {
    const log = vi.spyOn(console, 'log')
    const error = vi.spyOn(console, 'error')
    const id = await page()
    await found(id, await photo(id), [person(0.123456)])
    await anu.post(`/v1/events/${id}/album/faces/tidy`)
    const written = JSON.stringify([...log.mock.calls, ...error.mock.calls])
    expect(written).not.toContain('0.123456')
  })
})

describe('what guests are given', () => {
  it('lists people in two or more photos who are not hidden: ids, counts and photos only', async () => {
    const id = await page()
    const [a, b, c] = [await photo(id), await photo(id), await photo(id)]
    await found(id, a, [person(ANU), person(RAHUL)])
    await found(id, b, [person(ANU, 0.02), person(RAHUL, 0.02)])
    await found(id, c, [person(0.9)]) // in one photo only
    await anu.post(`/v1/events/${id}/publish`)
    expect((await settings(id, { on: true, faces: true })).status).toBe(200)
    const view = await faces(id)
    const data = await json(await internal(id))
    expect(data.faces).toHaveLength(2)
    expect(data.faces[0]).toEqual({ id: expect.stringMatching(/^fce_/), n: 2, photos: [a, b] })
    expect(JSON.stringify(data)).not.toMatch(/centre|r2Key|hidden/)

    const rahul = view.faces.find((f: any) => f.photos === 2)!.id
    await anu.put(`/v1/events/${id}/album/faces/${rahul}`, { hidden: true })
    const after = await json(await internal(id))
    expect(after.faces.map((f: any) => f.id)).not.toContain(rahul)
    expect(after.faces).toHaveLength(1)

    // Faces off: guests get none.
    await settings(id, { on: true, faces: false })
    expect((await json(await internal(id))).faces).toEqual([])
  })
})
