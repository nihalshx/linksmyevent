import { describe, expect, it } from 'vitest'
import adminSite from '../../../apps/admin/worker/index'

/**
 * The admin website hands /api/* to this API over a service binding. It must never look like the page
 * server (`api.internal`), which is trusted to have checked a page's password already.
 */
describe('the admin website’s way in to the API', () => {
  const asked: Request[] = []
  const env = {
    ASSETS: { fetch: async () => new Response('file') },
    API: {
      fetch: async (req: Request) => {
        asked.push(req)
        return new Response('api')
      },
    },
  }
  const get = (path: string) =>
    adminSite.fetch(new Request(`https://admin.linksmyevent.com${path}`), env as never)

  it('hands staff routes on under its own name, not the page server’s', async () => {
    expect(await (await get('/api/v1/admin/me?x=1')).text()).toBe('api')
    const url = new URL(asked.at(-1)!.url)
    expect(url.hostname).toBe('admin.internal')
    expect(url.pathname + url.search).toBe('/v1/admin/me?x=1')
  })

  it('never hands on the page server’s own routes or an address that points elsewhere', async () => {
    const before = asked.length
    for (const path of [
      '/api/v1/internal/album/evt_x',
      '/api/v1/internal/album/evt_x/zip?section=all&part=1',
      '/api/v1/admin/../internal/album/evt_x',
      '/api//evil.example/v1/admin/me',
      '/api',
    ]) {
      expect((await get(path)).status, path).toBe(404)
    }
    expect(asked.length).toBe(before)
  })

  it('a reply sent through it is not taken as coming from the page server', async () => {
    await get('/api/v1/public/events/evt_x/rsvp')
    expect(new URL(asked.at(-1)!.url).hostname).toBe('admin.internal')
  })

  it('serves its own files for everything else', async () => {
    expect(await (await get('/designs')).text()).toBe('file')
  })
})
