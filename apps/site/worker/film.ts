import { byteRange } from '@linksmyevent/content'

const FILM = /^\/designs\/films\/[a-z0-9-]+\.mp4$/

export const isFilm = (url: URL) => FILM.test(url.pathname)

/**
 * A design's film, in the parts a phone asks for. iPhones play a video only from a server that answers with parts
 * (206), which plain static files here do not, so these files pass through the Worker (`run_worker_first` in
 * wrangler.toml). An address with the version (?v=) never changes and is kept for a year.
 */
export async function serveFilm(
  request: Request,
  assets: { fetch: (request: Request) => Promise<Response> },
): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD')
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } })
  const url = new URL(request.url)
  const file = await assets.fetch(new Request(`${url.origin}${url.pathname}`))
  if (!file.ok) return new Response('Not found', { status: 404 })
  const bytes = new Uint8Array(await file.arrayBuffer())
  const headers = new Headers({
    'Content-Type': 'video/mp4',
    'Accept-Ranges': 'bytes',
    'Cache-Control': url.searchParams.has('v')
      ? 'public, max-age=31536000, immutable'
      : 'public, max-age=86400',
    'X-Content-Type-Options': 'nosniff',
  })
  const range = byteRange(request.headers.get('range') ?? undefined, bytes.length)
  if (range.kind === 'none') {
    headers.set('Content-Range', `bytes */${bytes.length}`)
    return new Response(null, { status: 416, headers })
  }
  const part = range.kind === 'part' ? bytes.subarray(range.start, range.end + 1) : bytes
  headers.set('Content-Length', String(part.length))
  if (range.kind === 'part') headers.set('Content-Range', `bytes ${range.start}-${range.end}/${bytes.length}`)
  return new Response(request.method === 'HEAD' ? null : part, {
    status: range.kind === 'part' ? 206 : 200,
    headers,
  })
}
