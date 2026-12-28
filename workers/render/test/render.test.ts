import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createTestD1 } from '@linksmyevent/db/testing'
import { kvKeys, writeSnapshot, type PublishedSnapshot } from '@linksmyevent/renderer'
import { buildBundle } from '@linksmyevent/template-kit'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import type { Env } from '../src/env'

const root = join(import.meta.dirname, '..', '..', '..')
const wedding = JSON.parse(
  readFileSync(join(root, 'packages/content/samples/wedding-5-functions.json'), 'utf8'),
)

let env: Env
let dispose: () => Promise<void>
const app = createApp()

const snapshot = (over: Partial<PublishedSnapshot> = {}): PublishedSnapshot => ({
  eventId: 'evt_priyarahul01',
  workspaceId: 'wsp_test',
  slug: 'priya-rahul',
  status: 'live',
  content: { ...wedding, look: { ...wedding.look, templateId: 'starter', palette: 'light' } },
  templateId: 'starter',
  templateVersion: '1.0.0',
  plan: 'free',
  publishedAt: '2026-11-26T10:00:00.000Z',
  ...over,
})

beforeAll(async () => {
  const t = await createTestD1()
  dispose = t.dispose
  env = { ENVIRONMENT: 'dev', ROOT_DOMAIN: 'localhost', KV: t.kv, MEDIA: {} as R2Bucket }
  const bundle = buildBundle(join(root, 'packages/template-kit/template'))
  await t.kv.put(kvKeys.template('starter', '1.0.0'), JSON.stringify(bundle))
  await writeSnapshot(t.kv, snapshot())
  await writeSnapshot(
    t.kv,
    snapshot({ eventId: 'evt_removed0001', slug: 'removed-page', status: 'taken_down' }),
  )
})
afterAll(() => dispose())

const get = (url: string) => app.request(url, {}, env)

describe('event pages', () => {
  it('renders the seeded event by subdomain and by path', async () => {
    for (const url of ['http://priya-rahul.localhost:8788/', 'http://localhost:8788/priya-rahul']) {
      const res = await get(url)
      expect(res.status).toBe(200)
      const html = await res.text()
      expect(html).toContain('<title>Priya &amp; Rahul’s wedding</title>')
      expect(html).toContain('Sangeet')
      expect(html).toContain('href="/_ics/evt_priyarahul01/fn_sangeet001.ics"')
    }
  })

  // Owner, 28 Dec 2026: the badge stands at the end of every live page; a Plus couple may turn it off.
  it('carries the quiet badge, and none when a Plus couple turned it off', async () => {
    expect(await (await get('http://priya-rahul.localhost:8788/')).text()).toContain('data-lme-badge="quiet"')
    const off = { ...snapshot().content, settings: { ...snapshot().content.settings, badge: false } }
    await writeSnapshot(
      env.KV,
      snapshot({ eventId: 'evt_plusnobadge1', slug: 'plus-off', plan: 'plus', content: off }),
    )
    expect(await (await get('http://plus-off.localhost:8788/')).text()).not.toContain('lme-badge')
    await writeSnapshot(env.KV, snapshot({ eventId: 'evt_plusbadge001', slug: 'plus-on', plan: 'plus' }))
    expect(await (await get('http://plus-on.localhost:8788/')).text()).toContain('data-lme-badge="quiet"')
    // On Free the switch does nothing: the badge stays.
    await writeSnapshot(env.KV, snapshot({ eventId: 'evt_freenobadge1', slug: 'free-off', content: off }))
    expect(await (await get('http://free-off.localhost:8788/')).text()).toContain('lme-badge')
  })

  // Owner, 28 Dec 2026: a shared link shows the design's own picture when the couple gave no cover photo.
  it('offers the design’s link-preview picture only for designs that have one', async () => {
    const plain = await (await get('http://priya-rahul.localhost:8788/')).text()
    expect(plain).not.toContain('/_og/')
    expect(plain).toContain('<meta property="og:description" content="You’re invited. ')
    const content = { ...snapshot().content, cover: { ...snapshot().content.cover, photo: undefined } }
    await env.KV.put(
      kvKeys.template('thirumanam', '1.0.0'),
      (await env.KV.get(kvKeys.template('starter', '1.0.0')))!,
    )
    await writeSnapshot(
      env.KV,
      snapshot({ eventId: 'evt_ogdesign0001', slug: 'og-design', templateId: 'thirumanam', content }),
    )
    expect(await (await get('http://og-design.localhost:8788/')).text()).toContain(
      '<meta property="og:image" content="http://og-design.localhost:8788/_og/thirumanam.jpg">',
    )
  })

  // No own domains (owner, 20 Dec 2026).
  it('answers no page on an address that is not ours', async () => {
    const res = await get('https://priyawedsrahul.com/')
    expect(res.status).toBe(404)
  })

  it('sends the security and privacy headers', async () => {
    const res = await get('http://priya-rahul.localhost:8788/')
    expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(res.headers.get('content-security-policy')).toMatch(
      /script-src 'self' 'sha256-[^']+' https:\/\/challenges\.cloudflare\.com/,
    )
    expect(res.headers.get('cache-control')).toContain('s-maxage=86400')
  })

  it('an indexable live page drops the robots header (Let Google show my page)', async () => {
    const base = snapshot()
    await writeSnapshot(
      env.KV,
      snapshot({
        eventId: 'evt_indexable01',
        slug: 'open-page',
        content: { ...base.content, settings: { ...base.content.settings, indexable: true } },
      }),
    )
    const res = await get('http://open-page.localhost:8788/')
    expect(res.status).toBe(200)
    expect(res.headers.get('x-robots-tag')).toBeNull()
    expect(await res.text()).toContain('<meta name="robots" content="index, follow">')
  })

  it('uses the subdomain link as the page address for sharing', async () => {
    const html = await (await get('http://localhost:8788/priya-rahul')).text()
    expect(html).toContain('<meta property="og:url" content="http://priya-rahul.localhost:8788/">')
  })

  it('shows a friendly 404 for unknown links and a 410 for removed pages', async () => {
    const missing = await get('http://nobody-here.localhost:8788/')
    expect(missing.status).toBe(404)
    expect(await missing.text()).toContain('This link doesn’t go anywhere')
    const removed = await get('http://removed-page.localhost:8788/')
    expect(removed.status).toBe(410)
    expect(await removed.text()).toContain('This page has been removed')
  })

  it('forwards an old link to the page’s current one (easy link change)', async () => {
    await env.KV.put(kvKeys.slug('priya-rahul-old'), 'evt_priyarahul01')
    for (const [url, to] of [
      ['http://priya-rahul-old.localhost:8788/', 'http://priya-rahul.localhost:8788/'],
      ['http://localhost:8788/priya-rahul-old?pw=1', 'http://priya-rahul.localhost:8788/?pw=1'],
    ]) {
      for (const method of ['GET', 'HEAD']) {
        const res = await app.request(url!, { method }, env)
        expect(res.status).toBe(301)
        expect(res.headers.get('location')).toBe(to)
        // Short, so a couple switching back to the old name never traps a phone in a loop.
        expect(res.headers.get('cache-control')).toBe('public, max-age=300')
      }
    }
    // Staging: pages by path on the staging host.
    const staging = {
      ...env,
      ROOT_DOMAIN: 'staging.example.com',
      EVENT_URL: 'https://staging.example.com/{slug}',
    }
    const res = await app.request('https://staging.example.com/priya-rahul-old', {}, staging)
    expect(res.status).toBe(301)
    expect(res.headers.get('location')).toBe('https://staging.example.com/priya-rahul')
    // The current link is served as before.
    expect((await get('http://priya-rahul.localhost:8788/')).status).toBe(200)
  })

  it('an old link of a removed page says removed, not forwarded', async () => {
    await env.KV.put(kvKeys.slug('removed-old'), 'evt_removed0001')
    const res = await get('http://removed-old.localhost:8788/')
    expect(res.status).toBe(410)
  })

  it('serves an Add to calendar file for each function', async () => {
    const res = await get('http://priya-rahul.localhost:8788/_ics/evt_priyarahul01/fn_sangeet001.ics')
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('text/calendar')
    expect(res.headers.get('content-disposition')).toContain('sangeet.ics')
    expect(await res.text()).toContain('SUMMARY:Sangeet')
    expect((await get('http://localhost:8788/_ics/evt_priyarahul01/fn_nope.ics')).status).toBe(404)
  })

  it('answers health checks', async () => {
    expect(await (await get('http://localhost/__health')).json()).toEqual({
      ok: true,
      service: 'render',
      env: 'dev',
    })
  })
})
