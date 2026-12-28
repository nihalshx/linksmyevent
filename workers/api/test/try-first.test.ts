import { schema } from '@linksmyevent/db'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { makePass } from '../src/signed'
import { APP, testApi } from './helpers'

/** Try first, sign in only to go live (plan 2026-12-02-try-first, Tasks 2 and 3). */

type Api = Awaited<ReturnType<typeof testApi>>
const json = async (res: Response) => (await res.json()) as any

const draft = {
  occasion: 'wedding',
  primary: 'Meera',
  secondary: 'Arjun',
  date: '2027-03-10',
  time: '10:30',
  place: 'Temple Hall',
  functions: ['Haldi', 'Wedding'],
  look: { templateId: 'deluxe', palette: 'light' },
}

let api: Api
let allow = true

beforeAll(async () => {
  api = await testApi({ verifyTurnstile: async (_s, token) => token === 'good-token' })
  api.env.MAKE_LIMITER = { limit: async () => ({ success: allow }) }
})
afterAll(() => api.dispose())
beforeEach(async () => {
  allow = true
  delete api.env.TURNSTILE_SECRET_KEY
  await api.db.update(schema.featureFlags).set({ enabled: true })
})

const call = (method: string, path: string, body?: unknown, origin = APP) =>
  api.app.request(
    `http://localhost:8787${path}`,
    {
      method,
      headers: {
        origin,
        'cf-connecting-ip': '203.0.113.9',
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    },
    api.env,
  )
const getPass = async () => (await json(await call('POST', '/v1/public/make/pass', {}))).pass as string
const preview = (body: unknown) => call('POST', '/v1/public/make/preview', body)

describe('GET /v1/public/make/designs', () => {
  it('lists published designs with tier and colours for a signed-out visitor', async () => {
    const res = await call('GET', '/v1/public/make/designs')
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('public, max-age=300')
    const { designs } = await json(res)
    const ids = designs.map((d: { id: string }) => d.id)
    expect(ids).toEqual(expect.arrayContaining(['midnight-lace', 'deluxe']))
    const deluxe = designs.find((d: { id: string }) => d.id === 'deluxe')
    expect(deluxe.tier).toBe('premium')
    expect(deluxe.palettes.length).toBeGreaterThan(0)
  })
})

describe('POST /v1/public/make/pass', () => {
  it('refuses a bad Turnstile token', async () => {
    api.env.TURNSTILE_SECRET_KEY = 'secret'
    const res = await call('POST', '/v1/public/make/pass', { turnstileToken: 'bad' })
    expect(res.status).toBe(403)
    expect((await json(res)).error.code).toBe('turnstile_failed')
  })

  it('gives a pass for a good token', async () => {
    api.env.TURNSTILE_SECRET_KEY = 'secret'
    const res = await call('POST', '/v1/public/make/pass', { turnstileToken: 'good-token' })
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    const body = await json(res)
    expect(body.pass).toMatch(/^\d+\.[0-9a-f]{64}$/)
    expect(body.expiresAt).toBeGreaterThan(Date.now() / 1000)
  })

  it('without a Turnstile secret (local) gives a pass without a token', async () => {
    const res = await call('POST', '/v1/public/make/pass', {})
    expect(res.status).toBe(200)
    expect((await json(res)).pass).toMatch(/^\d+\.[0-9a-f]{64}$/)
  })
})

describe('POST /v1/public/make/preview', () => {
  it('needs a good pass', async () => {
    const future = Math.floor(Date.now() / 1000) + 600
    const past = Math.floor(Date.now() / 1000) - 10
    for (const pass of [
      undefined,
      `${future}.${'0'.repeat(64)}`,
      await makePass(api.env.BETTER_AUTH_SECRET, past),
    ]) {
      const res = await preview({ pass, draft })
      expect(res.status).toBe(401)
      expect((await json(res)).error.code).toBe('need_pass')
    }
  })

  it('renders the draft with the real design and stores nothing', async () => {
    const pass = await getPass()
    const before = await api.db.select().from(schema.events).all()
    const keysBefore = (await api.kv.list()).keys.map((k) => k.name).sort()
    const res = await preview({ pass, draft })
    expect(res.status).toBe(200)
    expect(await res.text()).toContain('Meera')
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(res.headers.get('x-robots-tag')).toBe('noindex')
    expect(before).toHaveLength(0)
    expect(await api.db.select().from(schema.events).all()).toHaveLength(0)
    expect((await api.kv.list()).keys.map((k) => k.name).sort()).toEqual(keysBefore)
  })

  it('anyone may try a premium design', async () => {
    await api.db.update(schema.featureFlags).set({ enabled: false })
    const res = await preview({ pass: await getPass(), draft })
    expect(res.status).toBe(200)
  })

  it('an unknown design shows Midnight Lace', async () => {
    const res = await preview({
      pass: await getPass(),
      draft: { ...draft, look: { templateId: 'gone', palette: 'light' } },
    })
    expect(res.status).toBe(200)
    expect(await res.text()).toContain('Meera')
  })

  it('refuses a bad draft', async () => {
    const res = await preview({ pass: await getPass(), draft: { ...draft, primary: '' } })
    expect(res.status).toBe(400)
    expect((await json(res)).error.code).toBe('invalid')
  })
})

describe('make routes', () => {
  it('are rate limited', async () => {
    const pass = await getPass()
    allow = false
    for (const res of [await call('POST', '/v1/public/make/pass', {}), await preview({ pass, draft })]) {
      expect(res.status).toBe(429)
      expect((await json(res)).error.code).toBe('too_many')
    }
  })

  it('only the account may call them', async () => {
    const evil = await call('POST', '/v1/public/make/pass', {}, 'https://evil.example')
    expect(evil.status).toBe(403)
    expect((await json(evil)).error.code).toBe('bad_origin')

    const preflight = (origin: string) =>
      api.app.request(
        'http://localhost:8787/v1/public/make/preview',
        {
          method: 'OPTIONS',
          headers: {
            origin,
            'access-control-request-method': 'POST',
            'access-control-request-headers': 'content-type',
          },
        },
        api.env,
      )
    const ok = await preflight(APP)
    expect(ok.headers.get('access-control-allow-origin')).toBe(APP)
    expect(ok.headers.get('access-control-allow-credentials')).toBe('true')
    expect((await preflight('https://evil.example')).headers.get('access-control-allow-origin')).toBeNull()
  })
})

describe('POST /v1/events/from-draft', () => {
  it('a signed-out visitor gets 401', async () => {
    const res = await call('POST', '/v1/events/from-draft', { draft })
    expect(res.status).toBe(401)
  })

  it('makes the page with the same names, date, functions and design', async () => {
    const couple = await api.signIn('meera@example.com')
    const res = await couple.post('/v1/events/from-draft', { draft })
    expect(res.status).toBe(201)
    const { event } = await json(res)
    expect(event.content.people).toEqual({ primary: 'Meera', secondary: 'Arjun' })
    expect(event.content.mainDate).toBe('2027-03-10')
    expect(event.content.functions.map((f: { name: string }) => f.name)).toEqual(['Haldi', 'Wedding'])
    expect(event.content.look.templateId).toBe('deluxe')
    expect(event.slug).toContain('meera')
  })

  it('keeps the line, the library song and the link name they chose', async () => {
    await api.db.insert(schema.siteMedia).values({
      id: 'med_songsong01',
      kind: 'song',
      name: 'Gentle shehnai',
      r2Key: 'site/med_songsong01/song.mp3',
      bytes: 10,
      width: 0,
      height: 0,
      createdBy: 'usr_admin',
    })
    const songs = await json(await call('GET', '/v1/public/make/songs'))
    expect(songs.songs).toEqual([{ id: 'med_songsong01', title: 'Gentle shehnai' }])

    const free = await json(await call('GET', '/v1/public/make/link/Nila-Dev'))
    expect(free).toMatchObject({ slug: 'nila-dev', available: true, message: 'That link is free.' })
    expect((await json(await call('GET', '/v1/public/make/link/a'))).available).toBe(false)

    const couple = await api.signIn('nila.dev@example.com')
    const res = await couple.post('/v1/events/from-draft', {
      draft: {
        ...draft,
        primary: 'Nila',
        secondary: 'Dev',
        tagline: 'Together with our families',
        song: { id: 'med_songsong01', title: 'Gentle shehnai' },
        slug: 'nila-dev',
      },
    })
    expect(res.status).toBe(201)
    const { event } = await json(res)
    expect(event.slug).toBe('nila-dev')
    expect(event.content.cover.tagline).toBe('Together with our families')
    expect(event.content.music).toEqual({
      on: true,
      song: { kind: 'library', id: 'med_songsong01', title: 'Gentle shehnai' },
    })
    expect((await json(await call('GET', '/v1/public/make/link/nila-dev'))).available).toBe(false)
  })

  it('a taken link name or a song that left the library falls back quietly', async () => {
    const couple = await api.signIn('nila2@example.com')
    const res = await couple.post('/v1/events/from-draft', {
      draft: {
        ...draft,
        primary: 'Nila',
        secondary: 'Dev',
        song: { id: 'med_gonegone01', title: 'Gone' },
        slug: 'nila-dev',
      },
    })
    expect(res.status).toBe(201)
    const { event } = await json(res)
    expect(event.slug).not.toBe('nila-dev')
    expect(event.slug).toContain('nila')
    expect(event.content.music).toBeUndefined()
  })

  it('a premium design is kept but follows the plan lock', async () => {
    await api.db.update(schema.featureFlags).set({ enabled: false })
    const couple = await api.signIn('riya@example.com')
    const res = await couple.post('/v1/events/from-draft', {
      draft: { ...draft, primary: 'Riya', secondary: 'Kabir' },
    })
    expect(res.status).toBe(201)
    const { event } = await json(res)
    expect(event.content.look.templateId).toBe('deluxe')
    const publish = await couple.post(`/v1/events/${event.id}/publish`)
    expect(publish.status).toBe(403)
    expect((await json(publish)).error.code).toBe('premium_design')
  })

  it('an unknown design or colour starts on the usual one', async () => {
    const couple = await api.signIn('tara@example.com')
    const gone = await json(
      await couple.post('/v1/events/from-draft', {
        draft: { ...draft, primary: 'Tara', look: { templateId: 'gone', palette: 'light' } },
      }),
    )
    expect(gone.event.content.look.templateId).toBe('midnight-lace')
    const simple = (await json(await api.client(couple.cookie).get('/v1/templates'))).templates.find(
      (t: { id: string }) => t.id === 'midnight-lace',
    )
    const other = await api.signIn('tara2@example.com')
    const nope = await json(
      await other.post('/v1/events/from-draft', {
        draft: { ...draft, primary: 'Tara', look: { templateId: 'midnight-lace', palette: 'nope' } },
      }),
    )
    expect(nope.event.content.look.palette).toBe(simple.palettes[0].id)
  })

  it('an anniversary keeps the year they married, and a year after the celebration is explained', async () => {
    const couple = await api.signIn('joseph@example.com')
    const anniversary = { ...draft, occasion: 'anniversary', primary: 'Joseph', secondary: 'Mary' }
    const after = await couple.post('/v1/events/from-draft', { draft: { ...anniversary, marriedYear: 2030 } })
    expect(after.status).toBe(400)
    expect((await json(after)).error.message).toBe('The year you married can’t be after the celebration.')
    const res = await couple.post('/v1/events/from-draft', { draft: { ...anniversary, marriedYear: 2002 } })
    expect(res.status).toBe(201)
    expect((await json(res)).event.content.people).toEqual({
      primary: 'Joseph',
      secondary: 'Mary',
      marriedYear: 2002,
    })
  })

  // One account, one page, one link (owner, 26 Dec 2026).
  it('an account that has a page gets no second one, not even from two taps at once', async () => {
    const couple = await api.signIn('nila@example.com')
    const twice = await Promise.all([
      couple.post('/v1/events/from-draft', { draft: { ...draft, primary: 'Nila' } }),
      couple.post('/v1/events/from-draft', { draft: { ...draft, primary: 'Nila' } }),
    ])
    expect(twice.map((r) => r.status).sort()).toEqual([201, 409])
    for (const path of ['/v1/events/from-draft', '/v1/events']) {
      const body = path.endsWith('draft')
        ? { draft: { ...draft, primary: 'Nila' } }
        : { occasion: 'wedding', primary: 'Nila', mainDate: '2027-02-14' }
      const again = await couple.post(path, body)
      expect(again.status).toBe(409)
      expect((await json(again)).error).toEqual({
        code: 'one_page',
        message:
          'Your account has one page and one link. You can change its design, names and dates at any time.',
      })
    }
    expect((await json(await couple.get('/v1/events'))).events).toHaveLength(1)
  })

  it('an unfinished draft is refused', async () => {
    const couple = await api.signIn('dev@example.com')
    const res = await couple.post('/v1/events/from-draft', { draft: { ...draft, functions: [] } })
    expect(res.status).toBe(400)
    const body = await json(res)
    expect(body.error.code).toBe('invalid')
    expect(body.error.message).toBe('Pick at least one function.')
  })
})
