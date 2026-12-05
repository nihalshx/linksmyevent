import type { Env } from './env'

/**
 * IndexNow (roadmap Part 10, the SEO launch list): when a website page changes, Bing (and the engines and
 * assistants it feeds) is told at once instead of finding out on its next visit. The key is public: the
 * website serves it at /<key>.txt so the engines can check the request came from us. Only production sets
 * INDEXNOW_KEY, so staging and local builds tell no one.
 */

export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow'
/** IndexNow's rule for a key: 8 to 128 letters, digits or dashes. */
const KEY_PATTERN = /^[A-Za-z0-9-]{8,128}$/

/** Tells search engines these website paths changed (or are gone). Never throws; a failure logs its status only. */
export async function tellSearchEngines(env: Env, paths: string[], fetcher: typeof fetch = fetch) {
  const key = env.INDEXNOW_KEY
  const origin = env.SITE_ORIGIN?.replace(/\/$/, '')
  if (!key || !KEY_PATTERN.test(key) || !origin || !paths.length) return
  const urlList = [...new Set(paths.map((p) => origin + p))]
  try {
    const res = await fetcher(INDEXNOW_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: new URL(origin).host, key, keyLocation: `${origin}/${key}.txt`, urlList }),
    })
    if (!res.ok) console.warn('indexnow_refused', res.status)
  } catch {
    console.warn('indexnow_failed')
  }
}

/** What a route hands over: Hono's context (its execution context throws in tests, where there is none). */
export interface SearchContext {
  env: Env
  readonly executionCtx: { waitUntil(promise: Promise<unknown>): void }
}
export type TellSearchEngines = (c: SearchContext, paths: string[]) => Promise<void>

/** The same, after the response is sent (tests have no execution context, so there it is awaited). */
export async function tellSearchEnginesLater(c: SearchContext, paths: string[], fetcher?: typeof fetch) {
  const work = tellSearchEngines(c.env, paths, fetcher)
  try {
    c.executionCtx.waitUntil(work)
  } catch {
    await work
  }
}
