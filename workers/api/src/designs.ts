import { DEFAULT_PHOTO_SPOTS, FREE_DESIGN, type PhotoSpots } from '@linksmyevent/content'
import { createDb, getPublishedTemplate, listAllTemplates, setTemplateShows, type DB } from '@linksmyevent/db'
import { designShows, sectionsShown, type DesignOption } from '@linksmyevent/renderer'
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

/**
 * The design a page wears, by name, and how many photos it shows (build roadmap Part 8d). A design that is no
 * longer published reads as the free one (FREE_DESIGN), the same fallback the preview uses.
 */
export async function designOf(
  env: Env,
  db: DB,
  templateId: string,
): Promise<{ name: string; photoSpots: PhotoSpots; options: DesignOption[] }> {
  const template =
    (await getPublishedTemplate(db, templateId)) ?? (await getPublishedTemplate(db, FREE_DESIGN))
  const bundle = template?.version ? await loadBundle(env, template.id, template.version) : null
  return {
    name: template?.name ?? 'Midnight Lace',
    photoSpots: bundle?.manifest.photoSpots ?? DEFAULT_PHOTO_SPOTS,
    // Bundles stored before 26 Dec 2026 have no list: they offer no switches.
    options: bundle?.manifest.options ?? [],
  }
}

export const DESIGNS_KEY = 'site:designs'
/** Set by the Deploy workflow after it published a design on staging: the next tick rewrites DESIGNS_KEY. */
export const DESIGNS_STALE_KEY = 'site:designs:stale'

/** The website's copy of each published design's New badge and what it shows (KV site:designs). */
export async function writeDesignMeta(env: Env) {
  const db = createDb(env.DB)
  const meta: Record<string, { newUntil: string | null; shows: string[] | null; photoSpots: PhotoSpots }> = {}
  for (const t of await listAllTemplates(db)) {
    if (t.status !== 'published') continue
    meta[t.slug] = {
      newUntil: t.newUntil,
      shows: await showsFor(env, db, { ...t, version: t.currentVersion }),
      photoSpots: (await designOf(env, db, t.slug)).photoSpots,
    }
  }
  await env.KV.put(DESIGNS_KEY, JSON.stringify(meta))
}
