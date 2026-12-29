import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { createTestD1 } from '@linksmyevent/db/testing'
import { kvKeys } from '@linksmyevent/renderer'
import { buildBundle } from '@linksmyevent/template-kit'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import { EventContentSchema } from '@linksmyevent/content'
import { fewQuestions, sampleFor, sampleNamed, shiftDates, withKitPhotos } from '../src/demo'
import kitPhotos from '../src/demo-photos.json'
import type { Env } from '../src/env'

const root = join(import.meta.dirname, '..', '..', '..')
const app = createApp({ capture: () => {} })
let t: Awaited<ReturnType<typeof createTestD1>>
let env: Env
const asked: string[] = []

beforeAll(async () => {
  t = await createTestD1()
  for (const version of ['1.0.0', '0.2.0'])
    await t.kv.put(
      kvKeys.template('starter', version),
      JSON.stringify(buildBundle(join(root, 'packages/template-kit/template'))),
    )
  env = {
    ENVIRONMENT: 'production',
    ROOT_DOMAIN: 'linksmyevent.com',
    KV: t.kv,
    MEDIA: t.r2,
    // The API knows which designs are published (and at which version).
    API: {
      fetch: async (input: RequestInfo | URL) => {
        const url = new URL(new Request(input).url)
        asked.push(url.pathname)
        if (url.pathname === '/v1/public/designs/starter' && url.searchParams.get('sig') === 'good')
          return Response.json({
            design: {
              id: 'starter',
              name: 'Simple',
              version: '0.2.0',
              tier: 'free',
              occasions: ['birthday'],
            },
          })
        if (url.pathname === '/v1/public/designs/starter' && url.searchParams.has('version'))
          return Response.json({ error: { code: 'not_found' } }, { status: 404 })
        if (url.pathname === '/v1/public/designs/starter')
          return Response.json({
            design: {
              id: 'starter',
              name: 'Simple',
              version: '1.0.0',
              tier: 'free',
              occasions: ['wedding', 'birthday', 'other'],
            },
          })
        return Response.json({ error: { code: 'not_found', message: 'No such design.' } }, { status: 404 })
      },
    } as unknown as Fetcher,
  }
})
afterAll(() => t.dispose())

describe('sample pages for the website (Try it live)', () => {
  it('shows the real design with a sample couple, and never sends replies', async () => {
    const res = await app.request('https://linksmyevent.com/_demo/starter', {}, env)
    expect(res.status).toBe(200)
    const html = await res.text()
    expect(html).toContain('Priya')
    expect(html).toContain('"demo":true')
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow')
    expect(res.headers.get('Content-Security-Policy')).toContain("frame-ancestors 'self'")
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=3600')
    expect(html).toContain('src="/_demo/m/med_sample0001/')
    expect(asked).toContain('/v1/public/designs/starter')
  })

  it('runs the design apart from the website and the account that share its address', async () => {
    const res = await app.request('https://linksmyevent.com/_demo/starter', {}, env)
    const csp = res.headers.get('content-security-policy') ?? ''
    // Scripts run, but as a stranger: no cookies of the account, no reading its pages.
    expect(csp).toMatch(/(^|; )sandbox allow-scripts /)
    expect(csp).not.toContain('allow-same-origin')
  })

  it('shows a version in review through a private link from admin, never cached', async () => {
    const res = await app.request(
      'https://linksmyevent.com/_demo/starter?version=0.2.0&exp=1&sig=good',
      {},
      env,
    )
    expect(res.status).toBe(200)
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    // The link's version is the one described (its occasions pick the birthday sample).
    expect(await res.text()).toContain('Aarav turns 5!')
    expect(
      (await app.request('https://linksmyevent.com/_demo/starter?version=0.2.0&exp=1&sig=bad', {}, env))
        .status,
    ).toBe(404)
  })

  it('shows the sample couple asked for', async () => {
    const res = await app.request('https://linksmyevent.com/_demo/starter?sample=long-names.json', {}, env)
    expect(await res.text()).toContain(sampleNamed('long-names.json')!.people.primary)
    expect(sampleNamed('nope.json')).toBeNull()
  })

  it('refuses a design that is not published', async () => {
    expect((await app.request('https://linksmyevent.com/_demo/nope', {}, env)).status).toBe(404)
    expect((await app.request('https://linksmyevent.com/_demo/..%2Fsecret', {}, env)).status).toBe(404)
  })

  it('offers the sample’s calendar file', async () => {
    const fn = sampleFor(['wedding']).functions[0]!
    const res = await app.request(`https://linksmyevent.com/_demo/starter/ics/${fn.id}.ics`, {}, env)
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toContain('text/calendar')
    expect(await res.text()).toContain('BEGIN:VEVENT')
  })

  it('moves the sample’s dates about two months ahead, keeping their order', () => {
    const sample = sampleFor(['wedding'])
    const moved = shiftDates(sample, new Date('2027-06-01T00:00:00Z'))
    expect(moved.mainDate >= '2027-07-15' && moved.mainDate <= '2027-08-15').toBe(true)
    const starts = moved.functions.map((f) => Date.parse(f.startsAt))
    expect(starts).toEqual([...starts].sort((a, b) => a - b))
    const gap = (c: typeof sample) =>
      Date.parse(c.functions.at(-1)!.startsAt) - Date.parse(c.functions[0]!.startsAt)
    expect(gap(moved)).toBe(gap(sample))
  })

  it('picks a sample for the design’s first occasion', () => {
    expect(sampleFor(['birthday']).occasion).toBe('birthday')
    expect(sampleFor(['wedding', 'engagement']).occasion).toBe('wedding')
    expect(sampleFor(['other']).occasion).toBe('birthday')
    expect(sampleNamed('onam.json')).toBeNull()
    expect(sampleNamed('christmas.json')).toBeNull()
  })
})

describe('Try it live asks little (owner, 28 Dec 2026)', () => {
  it('keeps every function on the page and takes a reply for the main day only, with no extra questions', () => {
    const full = sampleFor(['wedding'])
    const short = fewQuestions(full)
    expect(short.functions.map((f) => f.name)).toEqual(full.functions.map((f) => f.name))
    expect(short.functions.filter((f) => f.rsvpEnabled).map((f) => f.name)).toEqual(['Wedding'])
    expect(short.rsvp).toMatchObject({
      askGuestCount: false,
      askFood: false,
      askMessage: false,
      extraQuestions: [],
    })
    expect(short.faq).toHaveLength(1)
    // The sample file itself is untouched: admin's review still sees all of it.
    expect(full.rsvp.askFood).toBe(true)
  })

  it('shows no badge on a design being tried', async () => {
    const res = await app.request('https://linksmyevent.com/_demo/starter', {}, env)
    expect(await res.text()).not.toContain('lme-badge')
  })
})

describe('a design with its own kit photos', () => {
  it('shows the kit’s couple on its sample page, and leaves other designs and photo-less samples alone', () => {
    const wedding = sampleNamed('wedding-5-functions.json')!
    const own = withKitPhotos(wedding, 'kingfisher-courtyard')
    expect(own.cover.photo?.id).toBe('med_kingfishercourtyard01')
    expect(own.story?.photo?.id).toBe('med_kingfishercourtyard02')
    expect(own.album.photos.map((p) => p.id)).toEqual([
      'med_kingfishercourtyard03',
      'med_kingfishercourtyard04',
      'med_kingfishercourtyard05',
      'med_kingfishercourtyard06',
      'med_kingfishercourtyard02',
    ])
    expect(EventContentSchema.safeParse(own).success).toBe(true)
    // Every photo it names is shipped in all three sizes.
    for (const id of new Set([own.cover.photo!.id, ...own.album.photos.map((p) => p.id)]))
      for (const w of [400, 800, 1600])
        expect(existsSync(new URL(`../public/_demo/m/${id}/${w}.webp`, import.meta.url))).toBe(true)
    // A visitor's sample fills the album from the kit even where the occasion's sample has none.
    const engagement = sampleNamed('engagement.json')!
    expect(engagement.album.photos).toHaveLength(0)
    expect(withKitPhotos(engagement, 'the-ring-box').album.photos).toHaveLength(0)
    expect(withKitPhotos(engagement, 'the-ring-box', true).album.photos.map((p) => p.id)).toEqual([
      'med_theringbox01',
      'med_theringbox02',
    ])
    // The same for every design that has kit photos: all of them shipped, and the page still valid.
    for (const design of Object.keys(kitPhotos)) {
      const page = withKitPhotos(wedding, design)
      expect(EventContentSchema.safeParse(page).success, design).toBe(true)
      const ids = [page.cover.photo!.id, page.story!.photo!.id, ...page.album.photos.map((p) => p.id)]
      expect(
        ids.every((id) => id.startsWith('med_') && !id.startsWith('med_sample')),
        design,
      ).toBe(true)
      for (const id of new Set(ids))
        for (const w of [400, 800, 1600])
          expect(existsSync(new URL(`../public/_demo/m/${id}/${w}.webp`, import.meta.url)), id).toBe(true)
    }
    expect(withKitPhotos(wedding, 'midnight-lace')).toBe(wedding)
    const bare = sampleNamed('no-photos.json')!
    const still = withKitPhotos(bare, 'kingfisher-courtyard')
    expect(still.cover.photo).toBeUndefined()
    expect(still.album.photos).toEqual([])
  })
})
