import {
  addToCentre,
  FACE_MERGE,
  faceDistance,
  FacesSchema,
  nearestGroup,
  newId,
  photoAlbumOf,
} from '@linksmyevent/content'
import {
  addFaceGroup,
  claimFacesLook,
  createDb,
  deleteFaces,
  dropEmptyFaces,
  faceGroups,
  faceList,
  getAlbumPhoto,
  getEventForUser,
  getFace,
  linkFace,
  mergeFaces,
  moveFaceCentre,
  photosWithoutFaces,
  setFaceHidden,
  unclaimFacesLook,
  type DB,
} from '@linksmyevent/db'
import type { Context, Hono } from 'hono'
import { z } from 'zod'
import { albumAllowed, facesPrefix } from '../album/access'
import type { AppEnv } from '../app'
import type { Env } from '../env'
import { apiError } from '../errors'

type C = Context<AppEnv>

/** A face's small picture: a WebP of at most this size. */
const MAX_PICTURE = 40 * 1024
const isWebp = (b: Uint8Array) =>
  b.length > 12 &&
  String.fromCharCode(...b.slice(0, 4)) === 'RIFF' &&
  String.fromCharCode(...b.slice(8, 12)) === 'WEBP'

const faceKey = (workspaceId: string, eventId: string, faceId: string) =>
  `${facesPrefix(workspaceId, eventId)}${faceId}.webp`

async function pageFor(c: C, role: 'viewer' | 'editor') {
  const db = createDb(c.env.DB)
  const row = await getEventForUser(db, c.req.param('id') ?? '', c.get('user').id, role)
  if (!row) return { db, event: null, res: apiError(c, 404, 'not_found', 'We could not find that page.') }
  if (!(await albumAllowed(db, row.event.workspaceId)))
    return { db, event: null, res: apiError(c, 403, 'plan', 'The photo album is part of Pro.') }
  return { db, event: row.event, res: null }
}

/** Photos were deleted: the people left in no photo go too, with their pictures. */
export async function tidyFacesAfterDelete(env: Env, db: DB, eventId: string) {
  const keys = await dropEmptyFaces(db, eventId)
  if (keys.length) await env.MEDIA.delete(keys)
}

/** Face search turned off: every group, link and face picture of the page is deleted. */
export async function removeAllFaces(env: Env, db: DB, event: { id: string; workspaceId: string }) {
  await deleteFaces(db, event.id)
  const prefix = facesPrefix(event.workspaceId, event.id)
  let cursor: string | undefined
  do {
    const page = await env.MEDIA.list({ prefix, cursor })
    if (page.objects.length) await env.MEDIA.delete(page.objects.map((o) => o.key))
    cursor = page.truncated ? page.cursor : undefined
  } while (cursor)
}

/**
 * "Find yourself by face" (build roadmap Part 8d, board AlbumBuilder). The couple's own phone or computer
 * works out each face's numbers while photos upload; here they are grouped into people, per page. The numbers
 * are personal data: no route returns them and nothing here logs them.
 */
export function registerAlbumFaceRoutes(app: Hono<AppEnv>) {
  // The faces found in one photo: `faces` (JSON, [{ d }]) and a small picture of each, `face0`, `face1`…
  app.post('/v1/events/:id/album/photos/:photoId/faces', async (c) => {
    const { db, event, res } = await pageFor(c, 'editor')
    if (!event) return res
    if (!photoAlbumOf(event.draftContent).faces)
      return apiError(c, 409, 'faces_off', 'Finding faces is turned off for this album.')
    const photo = await getAlbumPhoto(db, event.id, c.req.param('photoId'))
    if (!photo) return apiError(c, 404, 'not_found', 'We could not find that photo.')
    let form: FormData
    try {
      form = await c.req.formData()
    } catch {
      return apiError(c, 400, 'bad_request', 'The faces did not arrive. Please try again.')
    }
    let raw: unknown = null
    try {
      raw = JSON.parse(String(form.get('faces') ?? ''))
    } catch {
      // answered below
    }
    const parsed = FacesSchema.safeParse(raw)
    if (!parsed.success)
      return apiError(c, 400, 'invalid', 'The faces did not arrive whole. Please try again.')
    const pictures: Uint8Array[] = []
    for (let i = 0; i < parsed.data.length; i++) {
      const file = form.get(`face${i}`)
      const bytes =
        file instanceof File && file.size <= MAX_PICTURE ? new Uint8Array(await file.arrayBuffer()) : null
      if (!bytes || !isWebp(bytes))
        return apiError(c, 400, 'invalid', 'The faces did not arrive whole. Please try again.')
      pictures.push(bytes)
    }
    // Sent twice (a retry, or two devices at once): the photo is counted once.
    if (!(await claimFacesLook(db, event.id, photo.id))) return c.json({ ok: true, found: 0 })

    try {
      const groups = await faceGroups(db, event.id)
      for (const [i, face] of parsed.data.entries()) {
        const match = nearestGroup(face.d, groups)
        const group = groups.find((g) => g.id === match)
        if (group) {
          group.centre = addToCentre(group.centre, group.n, face.d)
          group.n += 1
          await moveFaceCentre(db, group.id, group.centre, group.n)
          await linkFace(db, group.id, photo.id)
        } else {
          const id = newId('fce')
          const r2Key = faceKey(event.workspaceId, event.id, id)
          await c.env.MEDIA.put(r2Key, pictures[i]!, { httpMetadata: { contentType: 'image/webp' } })
          await addFaceGroup(db, { id, eventId: event.id, centre: face.d, r2Key })
          await linkFace(db, id, photo.id)
          groups.push({ id, centre: face.d, n: 1, r2Key, hidden: false })
        }
      }
    } catch (error) {
      await unclaimFacesLook(db, event.id, photo.id)
      throw error
    }
    // Face search was turned off from another screen while these were being stored: nothing of them is kept.
    const after = await getEventForUser(db, event.id, c.get('user').id, 'editor')
    if (!after || !photoAlbumOf(after.event.draftContent).faces) {
      await removeAllFaces(c.env, db, event)
      return apiError(c, 409, 'faces_off', 'Finding faces is turned off for this album.')
    }
    return c.json({ ok: true, found: parsed.data.length })
  })

  // The people found, for the couple: ids, counts and whether hidden. `waiting`: photos not looked at yet.
  app.get('/v1/events/:id/album/faces', async (c) => {
    const { db, event, res } = await pageFor(c, 'viewer')
    if (!event) return res
    const on = photoAlbumOf(event.draftContent).faces
    const [people, waiting] = on
      ? await Promise.all([faceList(db, event.id), photosWithoutFaces(db, event.id)])
      : [[], []]
    return c.json({
      on,
      faces: people.map((p) => ({ id: p.id, photos: Number(p.photos), hidden: p.hidden })),
      waiting: waiting.length,
      next: waiting.slice(0, 200),
    })
  })

  app.get('/v1/events/:id/album/faces/:file', async (c) => {
    const { db, event, res } = await pageFor(c, 'viewer')
    if (!event) return res
    const id = /^(fce_[A-Za-z0-9_-]+)\.webp$/.exec(c.req.param('file'))?.[1]
    const face = id ? await getFace(db, event.id, id) : null
    const object = face ? await c.env.MEDIA.get(face.r2Key) : null
    if (!object) return apiError(c, 404, 'not_found', 'We could not find that picture.')
    return new Response(object.body, {
      headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  })

  // "Hide a face": the person is left out of what guests can pick.
  app.put('/v1/events/:id/album/faces/:faceId', async (c) => {
    const { db, event, res } = await pageFor(c, 'editor')
    if (!event) return res
    const parsed = z.object({ hidden: z.boolean() }).safeParse(await c.req.json().catch(() => null))
    if (!parsed.success) return apiError(c, 400, 'invalid', 'Please choose to hide or show this person.')
    const face = await getFace(db, event.id, c.req.param('faceId'))
    if (!face) return apiError(c, 404, 'not_found', 'We could not find that person.')
    await setFaceHidden(db, event.id, face.id, parsed.data.hidden)
    return c.json({ ok: true })
  })

  // One person found twice (a different angle, glasses): groups whose middles are close become one.
  app.post('/v1/events/:id/album/faces/tidy', async (c) => {
    const { db, event, res } = await pageFor(c, 'editor')
    if (!event) return res
    const groups = await faceGroups(db, event.id)
    const gone = new Set<string>()
    const files: string[] = []
    for (const a of groups) {
      if (gone.has(a.id)) continue
      for (const b of groups) {
        if (b.id === a.id || gone.has(b.id) || faceDistance(a.centre, b.centre) > FACE_MERGE) continue
        // The middle of both, weighted by how many faces each was made of.
        a.centre = a.centre.map((v, i) => (v * a.n + (b.centre[i] ?? 0) * b.n) / (a.n + b.n))
        a.n += b.n
        files.push(await mergeFaces(db, a, b))
        gone.add(b.id)
      }
    }
    if (files.length) await c.env.MEDIA.delete(files)
    return c.json({ ok: true, merged: gone.size })
  })
}
