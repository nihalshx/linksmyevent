import { PLAN_LIMITS } from '@linksmyevent/content'
import { kvKeys, type PublishedSnapshot } from '@linksmyevent/renderer'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { testApi } from './helpers'

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
type EventView = {
  id: string
  slug: string
  status: string
  url: string
  content: Record<string, any>
  hasUnpublishedChanges: boolean
}

let api: Api
let priya: Client
let stranger: Client
let event: EventView

const json = async <T = any>(res: Response) => (await res.json()) as T

beforeAll(async () => {
  const redirectTo =
    'https://www.google.com/maps/place/Lulu+Mall/@10.0270,76.3080,17z/data=!3d10.0271!4d76.3079'
  api = await testApi({
    mapsFetch: async () => new Response(null, { status: 302, headers: { location: redirectTo } }),
  })
  priya = await api.signIn('priya@example.com')
  stranger = await api.signIn('stranger@example.com')
})
afterAll(() => api.dispose())

describe('creating a page from who and when', () => {
  it('creates a draft with a free link name and a published design', async () => {
    const res = await priya.addPage({
      occasion: 'wedding',
      primary: 'Priya',
      secondary: 'Rahul',
      mainDate: '2027-02-14',
      city: 'Kochi',
    })
    expect(res.status).toBe(201)
    event = (await json(res)).event
    expect(event).toMatchObject({
      slug: 'priya-rahul',
      status: 'draft',
      url: 'http://priya-rahul.localhost:8788/',
    })
    expect(event.content.look.templateId).toBe('midnight-lace')
    expect(event.content.title).toBe('Priya & Rahul’s wedding')
  })

  it('keeps the year an anniversary couple married', async () => {
    const joseph = await api.signIn('joseph@example.com')
    const res = await joseph.addPage({
      occasion: 'anniversary',
      primary: 'Joseph',
      secondary: 'Mary',
      mainDate: '2027-05-01',
      marriedYear: 2002,
    })
    expect(res.status).toBe(201)
    expect((await json(res)).event.content.people.marriedYear).toBe(2002)
  })

  it('explains a year married after the celebration', async () => {
    const joseph = await api.signIn('joseph@example.com')
    const res = await joseph.addPage({
      occasion: 'anniversary',
      primary: 'Joseph',
      secondary: 'Mary',
      mainDate: '2027-05-01',
      marriedYear: 2030,
    })
    expect(res.status).toBe(400)
    expect((await json(res)).error.message).toBe('The year you married can’t be after the celebration.')
  })

  it('gives the next couple with the same names a different link', async () => {
    const res = await priya.addPage({
      occasion: 'wedding',
      primary: 'Priya',
      secondary: 'Rahul',
      mainDate: '2027-03-01',
    })
    expect((await json(res)).event.slug).toBe('priya-weds-rahul')
  })

  it('falls back to a design that exists when the occasion’s default is not published', async () => {
    const status = (s: string) =>
      api.d1.prepare(`UPDATE templates SET status = '${s}' WHERE slug = 'midnight-lace'`).run()
    await status('draft')
    const res = await priya.addPage({
      occasion: 'engagement',
      primary: 'Aarav',
      secondary: 'Diya',
      mainDate: '2027-03-20',
    })
    await status('published')
    expect((await json(res)).event.content.look.templateId).toBe('deluxe')
  })

  // Owner, 26 Dec 2026: hidden until they have designs of their own.
  it.each(['birthday', 'baby_shower', 'other'])('does not start a new %s page', async (occasion) => {
    const res = await priya.addPage({ occasion, primary: 'Aarav', mainDate: '2027-03-20' })
    expect(res.status).toBe(400)
    expect((await json(res)).error.message).toBe('Please choose what you are celebrating.')
  })

  it('explains missing answers in plain words', async () => {
    const res = await priya.addPage({ occasion: 'wedding', primary: '', mainDate: '2027-02-14' })
    expect(await json(res)).toMatchObject({ error: { message: 'Please add a name.' } })
  })

  it('lists the person’s pages', async () => {
    const { events } = await json(await priya.get('/v1/events'))
    expect(events.length).toBe(3)
    expect((await json(await stranger.get('/v1/events'))).events).toEqual([])
  })
})

describe('editing and link names', () => {
  it('saves the draft and keeps it valid', async () => {
    const content = structuredClone(event.content)
    content.functions = [
      {
        id: 'fn_wedding0001',
        name: 'Wedding',
        startsAt: '2027-02-14T10:30:00+05:30',
        venueName: 'Temple Hall',
        rsvpEnabled: true,
      },
    ]
    const res = await priya.put(`/v1/events/${event.id}/content`, { content })
    expect(res.status).toBe(200)
    event = (await json(res)).event
    expect(event.content.functions).toHaveLength(1)
    const bad = await priya.put(`/v1/events/${event.id}/content`, {
      content: { ...content, functions: [{ ...content.functions[0], venueName: '' }] },
    })
    expect(await json(bad)).toMatchObject({
      error: { message: 'Please add the venue name.', field: 'content.functions.0.venueName' },
    })
  })

  it('checks link names live and suggests free ones', async () => {
    expect(await json(await priya.get(`/v1/slugs/priya-rahul?eventId=${event.id}`))).toMatchObject({
      available: true,
    })
    const taken = await json(await stranger.get('/v1/slugs/priya-rahul'))
    expect(taken).toMatchObject({ available: false, message: 'Someone already has that link name.' })
    expect(await json(await priya.get('/v1/slugs/admin'))).toMatchObject({
      available: false,
      message: 'That name is not available. Try another.',
    })
    const own = await json(await priya.get(`/v1/slugs/priya-weds-rahul?eventId=${event.id}`))
    expect(own.available).toBe(false)
    expect(own.suggestions).toContain('priya-rahul')
  })

  it('never shows or changes another person’s page', async () => {
    expect((await stranger.get(`/v1/events/${event.id}`)).status).toBe(404)
    expect((await stranger.put(`/v1/events/${event.id}/content`, { content: event.content })).status).toBe(
      404,
    )
    expect((await stranger.post(`/v1/events/${event.id}/publish`)).status).toBe(404)
    expect((await stranger.get(`/v1/events/${event.id}/guests`)).status).toBe(404)
  })
})

describe('publishing', () => {
  it('refuses a page that is not ready, with the reason', async () => {
    const { event: empty } = await json(
      await priya.addPage({ occasion: 'wedding', primary: 'Nisha', mainDate: '2027-01-01' }),
    )
    const content = { ...empty.content, functions: [] }
    expect((await priya.put(`/v1/events/${empty.id}/content`, { content })).status).toBe(200)
    const res = await priya.post(`/v1/events/${empty.id}/publish`)
    expect(res.status).toBe(400)
    expect(await json(res)).toMatchObject({
      error: { code: 'not_ready', message: 'Add at least one function so guests know when and where.' },
    })
  })

  it('publishes to KV, then changes the link and unpublishes', async () => {
    const res = await priya.post(`/v1/events/${event.id}/publish`)
    expect(res.status).toBe(200)
    event = (await json(res)).event
    expect(event.status).toBe('live')
    expect(event.hasUnpublishedChanges).toBe(false)
    const snap = await api.kv.get<PublishedSnapshot>(kvKeys.published(event.id), 'json')
    expect(snap).toMatchObject({
      slug: 'priya-rahul',
      templateId: 'midnight-lace',
      templateVersion: '1.0.0',
      plan: 'free',
      status: 'live',
    })
    expect(await api.kv.get(kvKeys.slug('priya-rahul'))).toBe(event.id)

    const moved = await json(await priya.put(`/v1/events/${event.id}/slug`, { slug: 'priya-and-rahul' }))
    expect(moved.event.url).toBe('http://priya-and-rahul.localhost:8788/')
    expect(moved.event.hasUnpublishedChanges).toBe(false)
    // The old link keeps working: it still leads to the page, which forwards it (old-links.test.ts).
    expect(await api.kv.get(kvKeys.slug('priya-rahul'))).toBe(event.id)
    expect(await api.kv.get(kvKeys.slug('priya-and-rahul'))).toBe(event.id)

    const off = await json(await priya.post(`/v1/events/${event.id}/unpublish`))
    expect(off.event.status).toBe('unpublished')
    expect(await api.kv.get(kvKeys.published(event.id))).toBeNull()
    await priya.post(`/v1/events/${event.id}/publish`)
  })

  it('an edit that is undone leaves nothing waiting to go live', async () => {
    const { event: live } = await json(await priya.get(`/v1/events/${event.id}`))
    expect(live.status).toBe('live')
    const before = structuredClone(live.content)
    const edited = structuredClone(before)
    edited.people.primary = 'Priyanka'
    const changed = await json(await priya.put(`/v1/events/${event.id}/content`, { content: edited }))
    expect(changed.event.hasUnpublishedChanges).toBe(true)
    const undone = await json(await priya.put(`/v1/events/${event.id}/content`, { content: before }))
    expect(undone.event.hasUnpublishedChanges).toBe(false)
  })

  it('previews unsaved changes with the real renderer', async () => {
    const content = structuredClone(event.content)
    content.people.primary = 'Priyanka'
    const res = await priya.post(`/v1/events/${event.id}/preview`, { content })
    expect(res.headers.get('content-type')).toContain('text/html')
    const html = await res.text()
    expect(html).toContain('Priyanka')
    expect(html).toContain('data-preview="true"')
    expect(html).toContain('src="http://localhost:8788/_lme/page.js"')
  })

  it('previews the badge on Free only, as guests see it', async () => {
    const draw = async () =>
      (await priya.post(`/v1/events/${event.id}/preview`, { content: event.content })).text()
    expect(await draw()).toContain('data-lme-badge="float"')
    await api.d1.prepare("UPDATE workspaces SET plan_id = 'plus'").run()
    const paid = await draw()
    await api.d1.prepare("UPDATE workspaces SET plan_id = 'free'").run()
    expect(paid).not.toContain('lme-badge')
  })

  it('lists the designs couples can pick, with their colours', async () => {
    const { templates } = await json(await priya.get('/v1/templates'))
    expect(templates.map((t: { id: string }) => t.id)).toEqual(['deluxe', 'midnight-lace'])
    expect(templates[0].palettes[0]).toMatchObject({ id: 'light', vars: { '--bg': '#FFFFFF' } })
  })
})

describe('guests and replies', () => {
  let lakshmi: string
  it('adds guests with cleaned phone numbers', async () => {
    const res = await priya.post(`/v1/events/${event.id}/guests`, {
      name: 'Lakshmi Aunty',
      phone: '98765 43210',
      partySize: 4,
    })
    expect(res.status).toBe(201)
    const { guest } = await json(res)
    lakshmi = guest.id
    expect(guest.phone).toBe('+919876543210')
    await priya.post(`/v1/events/${event.id}/guests`, { name: 'Ravi', phone: '99887 76655' })
    const bad = await priya.post(`/v1/events/${event.id}/guests`, { name: 'X', phone: '123' })
    expect(bad.status).toBe(400)
  })

  it('matches replies to guests by phone and lists the rest as new from the page', async () => {
    const reply = (body: object) =>
      api.app.request(
        `http://api/v1/public/events/${event.id}/rsvp`,
        { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) },
        api.env,
      )
    await reply({
      name: 'Lakshmi',
      phone: '+91 98765 43210',
      attending: 'yes',
      functions: ['fn_wedding0001'],
      guestCount: 4,
      food: 'Vegetarian',
    })
    await reply({ name: 'Fatima', attending: 'no' })
    const data = await json(await priya.get(`/v1/events/${event.id}/guests`))
    const byName = Object.fromEntries(
      data.guests.map((g: { name: string; status: string }) => [g.name, g.status]),
    )
    expect(byName).toEqual({ 'Lakshmi Aunty': 'coming', Ravi: 'waiting' })
    expect(data.fromPage.map((r: { name: string }) => r.name)).toEqual(['Fatima'])
    expect(data.summary).toMatchObject({
      coming: 4,
      notComing: 1,
      invited: 2,
      waiting: 1,
      food: { Vegetarian: 4 },
    })

    const linked = await json(await priya.post(`/v1/events/${event.id}/replies/${data.fromPage[0].id}/link`))
    expect(linked.guestId).toMatch(/^gst_/)
    const after = await json(await priya.get(`/v1/events/${event.id}/guests`))
    expect(after.fromPage).toEqual([])
    expect(after.guests.find((g: { name: string }) => g.name === 'Fatima').status).toBe('not_coming')
  })

  it('logs one-tap reminders', async () => {
    const res = await priya.post(`/v1/events/${event.id}/reminders`, { guestId: lakshmi })
    expect(res.status).toBe(200)
    const data = await json(await priya.get(`/v1/events/${event.id}/guests`))
    expect(data.guests.find((g: { id: string }) => g.id === lakshmi).lastRemindedAt).not.toBeNull()
  })

  it('edits and removes guests', async () => {
    expect((await priya.patch(`/v1/events/${event.id}/guests/${lakshmi}`, { partySize: 5 })).status).toBe(200)
    expect((await priya.del(`/v1/events/${event.id}/guests/${lakshmi}`)).status).toBe(200)
    expect((await priya.del(`/v1/events/${event.id}/guests/${lakshmi}`)).status).toBe(404)
  })

  // A guest can ask for their reply to go (privacy page, "For guests"): the couple deletes it for good.
  it('deletes a reply for good, on the list or new from the page', async () => {
    const before = await json(await priya.get(`/v1/events/${event.id}/guests`))
    const fatima = before.guests.find((g: { name: string }) => g.name === 'Fatima')
    expect(before.fromPage.map((r: { name: string }) => r.name)).toEqual(['Lakshmi'])

    expect((await priya.del(`/v1/events/${event.id}/replies/${fatima.reply.id}`)).status).toBe(200)
    expect((await priya.del(`/v1/events/${event.id}/replies/${before.fromPage[0].id}`)).status).toBe(200)
    const after = await json(await priya.get(`/v1/events/${event.id}/guests`))
    expect(after.fromPage).toEqual([])
    expect(after.guests.find((g: { name: string }) => g.name === 'Fatima')).toMatchObject({
      status: 'waiting',
      reply: null,
    })
    expect(after.summary).toMatchObject({ coming: 0, notComing: 0 })
    const left = await api.d1
      .prepare('SELECT count(*) AS n FROM rsvps WHERE event_id = ?')
      .bind(event.id)
      .first()
    expect(left).toEqual({ n: 0 })
    const answers = await api.d1
      .prepare('SELECT count(*) AS n FROM rsvp_function_answers WHERE rsvp_id IN (?, ?)')
      .bind(fatima.reply.id, before.fromPage[0].id)
      .first()
    expect(answers).toEqual({ n: 0 })
    expect((await priya.del(`/v1/events/${event.id}/replies/${fatima.reply.id}`)).status).toBe(404)
  })
})

describe('photos', () => {
  const webp = () => {
    const bytes = new Uint8Array(64)
    bytes.set(new TextEncoder().encode('RIFF'), 0)
    bytes.set(new TextEncoder().encode('WEBP'), 8)
    return new File([bytes], 'photo.webp', { type: 'image/webp' })
  }
  const form = (file: () => File) => {
    const f = new FormData()
    f.set('width', '1600')
    f.set('height', '1200')
    for (const s of [400, 800, 1600]) f.set(`w${s}`, file())
    return f
  }

  it('stores all three sizes in R2 and serves them to the couple only', async () => {
    const res = await priya.form(`/v1/events/${event.id}/media`, form(webp))
    expect(res.status).toBe(201)
    const { media } = await json(res)
    expect(media).toMatchObject({ w: 1600, h: 1200 })
    const own = await priya.get(`/v1/events/${event.id}/media/${media.id}/800.webp`)
    expect(own.status).toBe(200)
    expect(own.headers.get('content-type')).toBe('image/webp')
    expect((await stranger.get(`/v1/events/${event.id}/media/${media.id}/800.webp`)).status).toBe(404)
    expect((await priya.del(`/v1/events/${event.id}/media/${media.id}`)).status).toBe(200)
    expect((await priya.get(`/v1/events/${event.id}/media/${media.id}/800.webp`)).status).toBe(404)
  })

  it('refuses files that are not really photos', async () => {
    const fake = () => new File(['<svg onload=alert(1)>'], 'photo.webp', { type: 'image/webp' })
    const res = await priya.form(`/v1/events/${event.id}/media`, form(fake))
    expect(res.status).toBe(415)
  })

  // The Pro photo album and its face search are gone (owner, Dec 2026): the page's own photos above are all
  // there is, and the old album addresses are no routes at all, for the page's owner too.
  it('the old photo album addresses are gone', async () => {
    // The page is there for its owner; only the album is not.
    expect((await priya.get(`/v1/events/${event.id}`)).status).toBe(200)
    for (const path of ['album', 'album/photos', 'album/faces', 'album/download']) {
      const res = await priya.get(`/v1/events/${event.id}/${path}`)
      expect(res.status, path).toBe(404)
      expect((await json(res)).error.code, path).toBe('not_found')
    }
    expect((await priya.form(`/v1/events/${event.id}/album/photos`, form(webp))).status).toBe(404)
  })
})

describe('Google Maps links (task 1.13)', () => {
  it('follows a short link once and reads the pin', async () => {
    const res = await json(await priya.post('/v1/maps/resolve', { url: 'https://maps.app.goo.gl/AbCdEf123' }))
    expect(res).toEqual({
      mapsUrl: 'https://maps.app.goo.gl/AbCdEf123',
      mapPlace: { lat: 10.0271, lng: 76.3079, label: 'Lulu Mall' },
      message: 'Map and directions added',
    })
  })
  it('reads full links without fetching', async () => {
    const res = await json(
      await priya.post('/v1/maps/resolve', {
        url: 'https://www.google.com/maps/place/Temple/@9.9450,76.3440,17z',
      }),
    )
    expect(res.mapPlace).toEqual({ lat: 9.945, lng: 76.344, label: 'Temple' })
  })
  it('still allows saving a link it cannot read', async () => {
    const res = await json(
      await priya.post('/v1/maps/resolve', { url: 'https://www.google.com/maps/@?api=1' }),
    )
    expect(res).toMatchObject({ mapPlace: null, message: 'We’ll show a Get directions button' })
  })
  it('rejects links that are not Google Maps', async () => {
    expect((await priya.post('/v1/maps/resolve', { url: 'https://example.com/map' })).status).toBe(400)
  })
})

describe('photos in the editor preview', () => {
  it('uses signed links that work without a cookie and expire', async () => {
    const f = new FormData()
    f.set('width', '800')
    f.set('height', '600')
    const bytes = new Uint8Array(64)
    bytes.set(new TextEncoder().encode('RIFF'), 0)
    bytes.set(new TextEncoder().encode('WEBP'), 8)
    for (const s of [400, 800, 1600]) f.set(`w${s}`, new File([bytes], 'p.webp', { type: 'image/webp' }))
    const { media } = await json(await priya.form(`/v1/events/${event.id}/media`, f))
    const content = structuredClone(event.content)
    content.album.photos = [media]
    const html = await (await priya.post(`/v1/events/${event.id}/preview`, { content })).text()
    const src = html
      .match(/src="(http:\/\/localhost:8787\/v1\/public\/media\/[^"]+)"/)?.[1]
      ?.replace(/&amp;/g, '&')
    expect(src).toBeTruthy()
    const ok = await api.app.request(src!, {}, api.env)
    expect(ok.status).toBe(200)
    expect(ok.headers.get('cross-origin-resource-policy')).toBe('cross-origin')
    // Change the first signature character (to something it isn't), or this test would pass 15/16 times.
    const tampered = await api.app.request(
      src!.replace(/sig=(.)/, (_m, ch: string) => `sig=${ch === '0' ? '1' : '0'}`),
      {},
      api.env,
    )
    expect(tampered.status).toBe(404)
    const expired = await api.app.request(src!.replace(/exp=\d+/, 'exp=1000'), {}, api.env)
    expect(expired.status).toBe(404)
  })
})

describe('Premium designs (premium lock)', () => {
  let plus: Api
  let meera: Client
  const LOCKED =
    'Deluxe is a premium design. Pick a free design to go live now, or upgrade to Plus to use it.'
  const betaSwitch = (on: boolean) =>
    plus.d1
      .prepare('UPDATE feature_flags SET enabled = ? WHERE key = ?')
      .bind(on ? 1 : 0, 'beta_unlimited')
      .run()

  /** A page that is ready to go live, on the given design. */
  async function readyPage(templateId: string, primary = 'Meera') {
    const { event } = await json(
      await meera.addPage({
        occasion: 'wedding',
        primary,
        secondary: 'Arjun',
        mainDate: '2027-03-10',
      }),
    )
    return design(event, templateId, {
      functions: [
        {
          id: 'fn_wedding0001',
          name: 'Wedding',
          startsAt: '2027-03-10T10:30:00+05:30',
          venueName: 'Hall',
          rsvpEnabled: true,
        },
      ],
    })
  }
  async function design(event: EventView, templateId: string, extra: Record<string, unknown> = {}) {
    const content = { ...structuredClone(event.content), ...extra }
    content.look = { ...content.look, templateId, palette: 'light' }
    return (await json(await meera.put(`/v1/events/${event.id}/content`, { content }))).event as EventView
  }

  beforeAll(async () => {
    plus = await testApi()
    meera = await plus.signIn('meera@example.com')
  })
  afterAll(() => plus.dispose())
  // Each test starts as the seed leaves things: beta switch on, Free plan, Midnight Lace published.
  afterEach(async () => {
    await betaSwitch(true)
    await plus.d1.prepare("UPDATE workspaces SET plan_id = 'free'").run()
    await plus.d1.prepare("UPDATE templates SET status = 'published' WHERE slug = 'midnight-lace'").run()
  })

  it('refuses a premium design on Free while the beta switch is off', async () => {
    await betaSwitch(false)
    const page = await readyPage('deluxe')
    const res = await meera.post(`/v1/events/${page.id}/publish`)
    expect(res.status).toBe(403)
    expect(await json(res)).toMatchObject({ error: { code: 'premium_design', message: LOCKED } })
    await betaSwitch(true)
  })

  it('lets everyone use Premium designs while the beta switch is on', async () => {
    const page = await readyPage('deluxe', 'Anu')
    expect((await meera.post(`/v1/events/${page.id}/publish`)).status).toBe(200)
  })

  it('lets a paid plan use Premium designs', async () => {
    await betaSwitch(false)
    const page = await readyPage('deluxe', 'Lakshmi')
    // Plus has room for one live page: the page from the test before steps aside.
    await plus.d1.prepare("UPDATE events SET status = 'unpublished' WHERE status = 'live'").run()
    await plus.d1.prepare("UPDATE workspaces SET plan_id = 'plus'").run()
    expect((await meera.post(`/v1/events/${page.id}/publish`)).status).toBe(200)
    await plus.d1.prepare("UPDATE workspaces SET plan_id = 'free'").run()
    await betaSwitch(true)
  })

  it('keeps a live page on its premium design', async () => {
    let page = await readyPage('deluxe', 'Diya')
    expect((await meera.post(`/v1/events/${page.id}/publish`)).status).toBe(200)
    await betaSwitch(false)
    page = await design(page, 'deluxe', { title: 'Diya & Arjun, at last' })
    expect((await meera.post(`/v1/events/${page.id}/publish`)).status).toBe(200)
    page = await design(page, 'midnight-lace')
    expect((await meera.post(`/v1/events/${page.id}/publish`)).status).toBe(200)
    page = await design(page, 'deluxe')
    const res = await meera.post(`/v1/events/${page.id}/publish`)
    expect(res.status).toBe(403)
    expect((await json(res)).error.code).toBe('premium_design')
    await betaSwitch(true)
  })

  it('tells the app whether Plus is open and which design is live', async () => {
    const page = await readyPage('deluxe', 'Kavya')
    let view = (await json(await meera.get(`/v1/events/${page.id}`))).event
    expect(view).toMatchObject({ plusOpen: true, liveTemplateId: null })
    view = (await json(await meera.post(`/v1/events/${page.id}/publish`))).event
    expect(view.liveTemplateId).toBe('deluxe')
    await betaSwitch(false)
    view = (await json(await meera.get(`/v1/events/${page.id}`))).event
    expect(view).toMatchObject({ plusOpen: false, liveTemplateId: 'deluxe' })
    await betaSwitch(true)
  })

  it('starts new pages on a free design while Plus is locked', async () => {
    await betaSwitch(false)
    await plus.d1.prepare("UPDATE templates SET status = 'draft' WHERE slug = 'midnight-lace'").run()
    const { event } = await json(
      await meera.addPage({ occasion: 'engagement', primary: 'Riya', mainDate: '2027-04-01' }),
    )
    expect(event.content.look.templateId).not.toBe('deluxe')
    await plus.d1.prepare("UPDATE templates SET status = 'published' WHERE slug = 'midnight-lace'").run()
    await betaSwitch(true)
  })
})

describe('public design info (for the website’s sample pages)', () => {
  it('describes a published design for the sample page, with no personal data', async () => {
    const ask = (slug: string) =>
      api.app.request(`http://localhost:8787/v1/public/designs/${slug}`, {}, api.env)
    const res = await ask('deluxe')
    expect(res.status).toBe(200)
    expect(await json(res)).toEqual({
      design: {
        id: 'deluxe',
        name: 'Deluxe',
        version: '1.0.0',
        tier: 'premium',
        occasions: ['wedding', 'engagement'],
      },
    })
    expect((await ask('nope')).status).toBe(404)
  })
})

describe('plans', () => {
  it('limits live pages for Free and Plus only (no Business plan, owner 30 Nov 2026; no Pro)', () => {
    expect(Object.keys(PLAN_LIMITS).sort()).toEqual(['free', 'plus'])
  })
})
