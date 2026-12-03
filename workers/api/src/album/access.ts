import { photoAlbumOf, type EventContent, type PhotoAlbum } from '@linksmyevent/content'
import { getEventById, getWorkspace, isFlagOn, saveDraft, setEventStatus, type DB } from '@linksmyevent/db'
import { kvKeys, writeSnapshot, type PublishedSnapshot } from '@linksmyevent/renderer'
import type { Env } from '../env'

/**
 * The photo album is part of Pro (spec 2026-12-03 section 3): open on the Pro plan, or to everyone while the
 * beta switch keeps plan limits off (until Part 9). Checked on every album route.
 */
export async function albumAllowed(db: DB, workspaceId: string) {
  const workspace = await getWorkspace(db, workspaceId)
  return workspace?.planId === 'pro' || (await isFlagOn(db, 'beta_unlimited'))
}

/** Where an album photo's files are kept. Under the page's own folder, so deleting the account clears them. */
export const albumKey = (workspaceId: string, eventId: string, photoId: string) =>
  `media/${workspaceId}/${eventId}/album/${photoId}`
export const ALBUM_FILES = ['600.webp', '1600.webp', 'full'] as const
/** Where the small face pictures of an album are kept. */
export const facesPrefix = (workspaceId: string, eventId: string) =>
  `media/${workspaceId}/${eventId}/album/faces/`

/**
 * Change the album's switches on the draft and, when the page is live, on what guests see, at once (like a
 * page setting). The caller has already checked that the change is allowed.
 */
export async function setAlbumSwitches(
  env: Env,
  db: DB,
  event: {
    id: string
    status: string
    publishedAt: Date | null
    updatedAt: Date
    draftContent: EventContent
  },
  change: (now: PhotoAlbum) => PhotoAlbum,
) {
  // Read the page again: the caller's copy can be old by now (removing many photos takes a while), and a
  // page edit saved in between must not be written over.
  const fresh = (await getEventById(db, event.id)) ?? event
  const next = change(photoAlbumOf(fresh.draftContent))
  const hadOtherChanges =
    fresh.status === 'live' && fresh.publishedAt !== null && fresh.updatedAt > fresh.publishedAt
  await saveDraft(db, event.id, { ...fresh.draftContent, photoAlbum: next })
  const snap = await env.KV.get<PublishedSnapshot>(kvKeys.published(event.id), 'json')
  if (snap?.status === 'live') {
    const now = new Date()
    await writeSnapshot(env.KV, {
      ...snap,
      // Set whole, so a cover that was taken away goes.
      content: { ...snap.content, photoAlbum: change(photoAlbumOf(snap.content)) },
      publishedAt: now.toISOString(),
    })
    // Nothing else was waiting, so the page still matches the draft.
    if (!hadOtherChanges) await setEventStatus(db, event.id, 'live', now)
  }
  return next
}
