import type { EventContent } from '@linksmyevent/content'

/**
 * What the API writes to KV when a couple publishes, and the render worker reads per request
 * (docs/01-architecture.md, Storage keys).
 */
export interface PublishedSnapshot {
  eventId: string
  workspaceId: string
  slug: string
  status: 'live' | 'memory' | 'taken_down'
  content: EventContent
  templateId: string
  templateVersion: string
  plan: 'free' | 'plus' | 'pro'
  /** When what guests see last changed (a publish, or a setting applied to the live page). */
  publishedAt: string
  /** The page password's hash (Part 5). Read by the page server only; never part of content. */
  passwordHash?: string
  /** The wishes the couple chose to show, newest first (Part 8; at most 60). Plain text: the page escapes it. */
  wishes?: { name: string; message: string }[]
  /**
   * Free is open to guests for 30 days (Part 8d): after this moment a Free page is paused for guests. Set at
   * publish and by the daily check; absent on paid plans and while limits are off.
   */
  freeUntil?: string
}

export const kvKeys = {
  slug: (slug: string) => `slug:${slug}`,
  host: (host: string) => `host:${host}`,
  published: (eventId: string) => `pub:${eventId}`,
  template: (id: string, version: string) => `tpl:${id}@${version}`,
}

interface KVLike {
  put(key: string, value: string): Promise<void>
  delete(key: string): Promise<void>
}

export async function writeSnapshot(kv: KVLike, snapshot: PublishedSnapshot) {
  await kv.put(kvKeys.published(snapshot.eventId), JSON.stringify(snapshot))
  await kv.put(kvKeys.slug(snapshot.slug), snapshot.eventId)
}

/** Unpublish: the link shows "not found". Take-downs keep the snapshot with status taken_down. */
export async function removeSnapshot(kv: KVLike, eventId: string, slug: string) {
  await kv.delete(kvKeys.published(eventId))
  await kv.delete(kvKeys.slug(slug))
}
