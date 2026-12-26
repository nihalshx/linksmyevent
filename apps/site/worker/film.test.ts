import { describe, expect, it } from 'vitest'
import { isFilm, serveFilm } from './film'

const file = new Uint8Array(1000).map((_, i) => i % 256)
const assets = {
  fetch: async (r: Request) =>
    new URL(r.url).pathname.includes('celeste') ? new Response(file) : new Response('', { status: 404 }),
}
const ask = (path: string, range?: string, method = 'GET') =>
  serveFilm(new Request(`https://x.test${path}`, { method, headers: range ? { range } : {} }), assets)

describe('the designs’ films', () => {
  it('knows a film address', () => {
    expect(isFilm(new URL('https://x.test/designs/films/celeste-360.mp4?v=1.0.0'))).toBe(true)
    expect(isFilm(new URL('https://x.test/designs/celeste.webp'))).toBe(false)
    expect(isFilm(new URL('https://x.test/designs/films/a/../b.mp4x'))).toBe(false)
  })
  // Safari asks for the first two bytes and gives up on a server that sends the whole file.
  it('sends the part an iPhone asks for', async () => {
    const res = await ask('/designs/films/celeste.mp4?v=1.3.2', 'bytes=0-1')
    expect(res.status).toBe(206)
    expect(res.headers.get('content-range')).toBe('bytes 0-1/1000')
    expect(res.headers.get('content-length')).toBe('2')
    expect(res.headers.get('content-type')).toBe('video/mp4')
    expect(res.headers.get('cache-control')).toContain('immutable')
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(file.slice(0, 2))
  })
  it('sends the whole film, the headers only, or a clear no', async () => {
    const all = await ask('/designs/films/celeste.mp4')
    expect([all.status, (await all.arrayBuffer()).byteLength]).toEqual([200, 1000])
    expect(all.headers.get('cache-control')).toBe('public, max-age=86400')
    expect((await ask('/designs/films/celeste.mp4', undefined, 'HEAD')).headers.get('content-length')).toBe(
      '1000',
    )
    expect((await ask('/designs/films/celeste.mp4', 'bytes=2000-')).status).toBe(416)
    expect((await ask('/designs/films/nothing.mp4')).status).toBe(404)
    expect((await ask('/designs/films/celeste.mp4', undefined, 'POST')).status).toBe(405)
  })
})
