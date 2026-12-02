import { createDb, listAllTemplates, setTemplateShows, type DB } from '@linksmyevent/db'
import { designShows, sectionsShown } from '@linksmyevent/renderer'
import type { Env } from './env'
import { loadBundle } from './routes/events'

/**
 * What each design shows and its New badge (build roadmap Part 7, board AdminDesigns). "Shows" is worked out from
 * the design's own files the first time it is needed for a version, then remembered on the design.
 */
export async function showsFor(
  env: Env,
  db: DB,
  t: { slug: string; version: string | null; shows: string[] | null; showsVersion: string | null },
): Promise<string[] | null> {
  if (!t.version) return null
  if (t.shows && t.showsVersion === t.version) return t.shows
  const bundle = await loadBundle(env, t.slug, t.version)
  if (!bundle) return null
  const shows = designShows(sectionsShown(bundle))
  await setTemplateShows(db, t.slug, t.version, shows)
  return shows
}

/** Today in India, YYYY-MM-DD: the New badge runs to the end of its day there. */
export const todayIndia = (now = new Date()) =>
  new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10)

export const DESIGNS_KEY = 'site:designs'

/** The website's copy of each published design's New badge and what it shows (KV site:designs). */
export async function writeDesignMeta(env: Env) {
  const db = createDb(env.DB)
  const meta: Record<string, { newUntil: string | null; shows: string[] | null }> = {}
  for (const t of await listAllTemplates(db)) {
    if (t.status !== 'published') continue
    meta[t.slug] = {
      newUntil: t.newUntil,
      shows: await showsFor(env, db, { ...t, version: t.currentVersion }),
    }
  }
  await env.KV.put(DESIGNS_KEY, JSON.stringify(meta))
}
